import * as vscode from 'vscode';
import * as crypto from 'crypto';

export interface SecureTokenConfig {
    token: string;
    expiresAt?: Date;
    refreshToken?: string;
    lastRotated: Date;
    rotationInterval: number; // days
    encryptionVersion: string;
}

export interface CredentialMetadata {
    service: string;
    userId: string;
    createdAt: Date;
    lastAccessed: Date;
    accessCount: number;
    isEncrypted: boolean;
}

export class SecureCredentialManager {
    private static readonly ENCRYPTION_ALGORITHM = 'aes-256-gcm';
    private static readonly KEY_DERIVATION_ITERATIONS = 100000;
    private static readonly ENCRYPTION_VERSION = '1.0.0';
    
    private static _secretStorage: vscode.SecretStorage | undefined;
    
    static initialize(secretStorage: vscode.SecretStorage): void {
        this._secretStorage = secretStorage;
    }
    
    private static get secretStorage(): vscode.SecretStorage {
        if (!this._secretStorage) {
            throw new Error('SecureCredentialManager not initialized. Call initialize() first.');
        }
        return this._secretStorage;
    }
    
    /**
     * Store encrypted credentials with metadata
     */
    static async storeCredentials(
        service: string, 
        credentials: any, 
        userId: string = 'default'
    ): Promise<void> {
        try {
            const encryptedCredentials = await this.encryptCredentials(credentials);
            const metadata: CredentialMetadata = {
                service,
                userId,
                createdAt: new Date(),
                lastAccessed: new Date(),
                accessCount: 0,
                isEncrypted: true
            };
            
            const credentialPackage = {
                data: encryptedCredentials,
                metadata
            };
            
            const key = this.getCredentialKey(service, userId);
            await this.secretStorage.store(key, JSON.stringify(credentialPackage));
            
            // Log credential storage (without sensitive data)
            console.log(`[Security] Credentials stored for ${service}:${userId}`);
            
        } catch (error) {
            console.error(`[Security] Failed to store credentials for ${service}:`, error);
            throw new Error(`Failed to store secure credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Retrieve and decrypt credentials
     */
    static async retrieveCredentials(
        service: string, 
        userId: string = 'default'
    ): Promise<any | null> {
        try {
            const key = this.getCredentialKey(service, userId);
            const storedData = await this.secretStorage.get(key);
            
            if (!storedData) {
                return null;
            }
            
            const credentialPackage = JSON.parse(storedData);
            const { data, metadata } = credentialPackage;
            
            // Update access metadata
            metadata.lastAccessed = new Date();
            metadata.accessCount = (metadata.accessCount || 0) + 1;
            
            // Re-store with updated metadata
            await this.secretStorage.store(key, JSON.stringify({
                data,
                metadata
            }));
            
            // Decrypt and return credentials
            const decryptedCredentials = await this.decryptCredentials(data);
            
            console.log(`[Security] Credentials accessed for ${service}:${userId} (count: ${metadata.accessCount})`);
            
            return decryptedCredentials;
            
        } catch (error) {
            console.error(`[Security] Failed to retrieve credentials for ${service}:`, error);
            return null;
        }
    }
    
    /**
     * Remove credentials
     */
    static async removeCredentials(
        service: string, 
        userId: string = 'default'
    ): Promise<void> {
        try {
            const key = this.getCredentialKey(service, userId);
            await this.secretStorage.delete(key);
            console.log(`[Security] Credentials removed for ${service}:${userId}`);
        } catch (error) {
            console.error(`[Security] Failed to remove credentials for ${service}:`, error);
            throw new Error(`Failed to remove secure credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * List all stored credential services
     */
    static async listCredentialServices(): Promise<string[]> {
        // VS Code SecretStorage doesn't provide enumeration
        // We'll maintain a separate index
        const indexKey = 'nexadev-credential-index';
        const indexData = await this.secretStorage.get(indexKey);
        
        if (!indexData) {
            return [];
        }
        
        try {
            const index = JSON.parse(indexData);
            return index.services || [];
        } catch {
            return [];
        }
    }
    
    /**
     * Get credential metadata without accessing the actual credentials
     */
    static async getCredentialMetadata(
        service: string, 
        userId: string = 'default'
    ): Promise<CredentialMetadata | null> {
        try {
            const key = this.getCredentialKey(service, userId);
            const storedData = await this.secretStorage.get(key);
            
            if (!storedData) {
                return null;
            }
            
            const credentialPackage = JSON.parse(storedData);
            return credentialPackage.metadata;
            
        } catch (error) {
            console.error(`[Security] Failed to get metadata for ${service}:`, error);
            return null;
        }
    }
    
    /**
     * Check if credentials need rotation
     */
    static async needsRotation(
        service: string, 
        userId: string = 'default'
    ): Promise<boolean> {
        const metadata = await this.getCredentialMetadata(service, userId);
        if (!metadata) {
            return false;
        }
        
        const rotationDate = new Date(metadata.createdAt);
        rotationDate.setDate(rotationDate.getDate() + 90); // 90 days default
        
        return new Date() > rotationDate;
    }
    
    /**
     * Encrypt credentials using AES-256-GCM
     */
    private static async encryptCredentials(credentials: any): Promise<any> {
        const plaintext = JSON.stringify(credentials);
        const key = await this.deriveEncryptionKey();
        
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipher(this.ENCRYPTION_ALGORITHM, key);
        cipher.setAAD(Buffer.from(this.ENCRYPTION_VERSION));
        
        let encrypted = cipher.update(plaintext, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        
        const authTag = cipher.getAuthTag();
        
        return {
            encrypted,
            iv: iv.toString('hex'),
            authTag: authTag.toString('hex'),
            version: this.ENCRYPTION_VERSION
        };
    }
    
    /**
     * Decrypt credentials
     */
    private static async decryptCredentials(encryptedData: any): Promise<any> {
        const key = await this.deriveEncryptionKey();
        
        const decipher = crypto.createDecipher(this.ENCRYPTION_ALGORITHM, key);
        decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
        decipher.setAAD(Buffer.from(encryptedData.version));
        
        let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return JSON.parse(decrypted);
    }
    
    /**
     * Derive encryption key from VS Code context
     */
    private static async deriveEncryptionKey(): Promise<Buffer> {
        // Use VS Code workspace state and machine ID for key derivation
        const machineId = vscode.env.machineId;
        const sessionId = vscode.env.sessionId;
        const workspaceId = vscode.workspace.name || 'default';
        
        const keyMaterial = `${machineId}-${sessionId}-${workspaceId}-nexadev-security`;
        
        return crypto.pbkdf2Sync(
            keyMaterial,
            'nexadev-salt-2024',
            this.KEY_DERIVATION_ITERATIONS,
            32,
            'sha512'
        );
    }
    
    /**
     * Generate consistent key for credential storage
     */
    private static getCredentialKey(service: string, userId: string): string {
        return `nexadev-secure-${service}-${userId}`;
    }
    
    /**
     * Update credential index
     */
    private static async updateCredentialIndex(service: string): Promise<void> {
        const indexKey = 'nexadev-credential-index';
        const indexData = await this.secretStorage.get(indexKey);
        
        let index = { services: [] as string[] };
        if (indexData) {
            try {
                index = JSON.parse(indexData);
            } catch {
                // Reset index if corrupted
            }
        }
        
        if (!index.services.includes(service)) {
            index.services.push(service);
            await this.secretStorage.store(indexKey, JSON.stringify(index));
        }
    }
}