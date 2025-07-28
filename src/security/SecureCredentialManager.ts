import * as vscode from 'vscode';

export interface CredentialData {
    [key: string]: any;
}

export interface StoredCredential {
    service: string;
    data: CredentialData;
    createdAt: string;
    lastAccessed: string;
}

export class SecureCredentialManager {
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
     * Store credentials in plain text
     */
    static async storeCredentials(
        service: string, 
        credentials: CredentialData
    ): Promise<void> {
        try {
            const storedCredential: StoredCredential = {
                service,
                data: credentials,
                createdAt: new Date().toISOString(),
                lastAccessed: new Date().toISOString()
            };
            
            const key = `nexadev-${service}`;
            const serializedData = JSON.stringify(storedCredential);
            
            console.log(`[Config] Storing credentials for ${service} with key: ${key}`);
            console.log(`[Config] Data to store:`, JSON.stringify(credentials, null, 2));
            
            await this.secretStorage.store(key, serializedData);
            
            console.log(`[Config] Successfully stored credentials for ${service}`);
            
        } catch (error) {
            console.error(`[Config] Failed to store credentials for ${service}:`, error);
            throw new Error(`Failed to store credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Retrieve credentials in plain text
     */
    static async retrieveCredentials(
        service: string
    ): Promise<CredentialData | null> {
        try {
            const key = `nexadev-${service}`;
            console.log(`[Config] Attempting to retrieve credentials for ${service} with key: ${key}`);
            
            const storedData = await this.secretStorage.get(key);
            
            if (!storedData) {
                console.log(`[Config] No stored data found for ${service}`);
                return null;
            }
            
            console.log(`[Config] Found stored data for ${service}, parsing...`);
            const storedCredential: StoredCredential = JSON.parse(storedData);
            
            console.log(`[Config] Retrieved credentials for ${service}:`, JSON.stringify(storedCredential.data, null, 2));
            
            // Update last accessed time
            storedCredential.lastAccessed = new Date().toISOString();
            await this.secretStorage.store(key, JSON.stringify(storedCredential));
            
            console.log(`[Config] Successfully retrieved credentials for ${service}`);
            
            return storedCredential.data;
            
        } catch (error) {
            console.error(`[Config] Failed to retrieve credentials for ${service}:`, error);
            console.error(`[Config] Error details:`, error);
            return null;
        }
    }
    
    /**
     * Remove credentials
     */
    static async removeCredentials(
        service: string
    ): Promise<void> {
        try {
            const key = `nexadev-${service}`;
            await this.secretStorage.delete(key);
            console.log(`[Config] Credentials removed for ${service}`);
        } catch (error) {
            console.error(`[Config] Failed to remove credentials for ${service}:`, error);
            throw new Error(`Failed to remove credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Check if credentials exist
     */
    static async hasCredentials(
        service: string
    ): Promise<boolean> {
        try {
            const key = `nexadev-${service}`;
            const storedData = await this.secretStorage.get(key);
            return storedData !== undefined;
        } catch (error) {
            console.error(`[Config] Failed to check credentials for ${service}:`, error);
            return false;
        }
    }

    /**
     * Get credential metadata (simplified)
     */
    static async getCredentialMetadata(service: string): Promise<any | null> {
        try {
            const key = `nexadev-${service}`;
            const storedData = await this.secretStorage.get(key);
            
            if (!storedData) {
                return null;
            }
            
            const storedCredential: StoredCredential = JSON.parse(storedData);
            return {
                service: storedCredential.service,
                createdAt: storedCredential.createdAt,
                lastAccessed: storedCredential.lastAccessed
            };
            
        } catch (error) {
            console.error(`[Config] Failed to get metadata for ${service}:`, error);
            return null;
        }
    }

    /**
     * Check if credentials need rotation (always false for now)
     */
    static async needsRotation(service: string): Promise<boolean> {
        return false;
    }

    /**
     * Debug method to list all stored credential keys
     */
    static async debugListAllCredentials(): Promise<void> {
        const services = ['jira', 'github', 'gitlab', 'confluence', 'mongodb', 'postgresql', 'redis'];
        
        console.log(`[Config] DEBUG: Checking all stored credentials:`);
        
        for (const service of services) {
            const key = `nexadev-${service}`;
            try {
                const storedData = await this.secretStorage.get(key);
                if (storedData) {
                    const parsed = JSON.parse(storedData);
                    console.log(`[Config] DEBUG: ${service} - FOUND, created: ${parsed.createdAt}`);
                } else {
                    console.log(`[Config] DEBUG: ${service} - NOT FOUND`);
                }
            } catch (error) {
                console.log(`[Config] DEBUG: ${service} - ERROR:`, error);
            }
        }
    }
}