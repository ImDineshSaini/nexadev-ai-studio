"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecureCredentialManager = void 0;
const vscode = __importStar(require("vscode"));
const crypto = __importStar(require("crypto"));
class SecureCredentialManager {
    static ENCRYPTION_ALGORITHM = 'aes-256-gcm';
    static KEY_DERIVATION_ITERATIONS = 100000;
    static ENCRYPTION_VERSION = '1.0.0';
    static _secretStorage;
    static initialize(secretStorage) {
        this._secretStorage = secretStorage;
    }
    static get secretStorage() {
        if (!this._secretStorage) {
            throw new Error('SecureCredentialManager not initialized. Call initialize() first.');
        }
        return this._secretStorage;
    }
    /**
     * Store encrypted credentials with metadata
     */
    static async storeCredentials(service, credentials, userId = 'default') {
        try {
            const encryptedCredentials = await this.encryptCredentials(credentials);
            const metadata = {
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
        }
        catch (error) {
            console.error(`[Security] Failed to store credentials for ${service}:`, error);
            throw new Error(`Failed to store secure credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Retrieve and decrypt credentials
     */
    static async retrieveCredentials(service, userId = 'default') {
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
        }
        catch (error) {
            console.error(`[Security] Failed to retrieve credentials for ${service}:`, error);
            return null;
        }
    }
    /**
     * Remove credentials
     */
    static async removeCredentials(service, userId = 'default') {
        try {
            const key = this.getCredentialKey(service, userId);
            await this.secretStorage.delete(key);
            console.log(`[Security] Credentials removed for ${service}:${userId}`);
        }
        catch (error) {
            console.error(`[Security] Failed to remove credentials for ${service}:`, error);
            throw new Error(`Failed to remove secure credentials: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * List all stored credential services
     */
    static async listCredentialServices() {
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
        }
        catch {
            return [];
        }
    }
    /**
     * Get credential metadata without accessing the actual credentials
     */
    static async getCredentialMetadata(service, userId = 'default') {
        try {
            const key = this.getCredentialKey(service, userId);
            const storedData = await this.secretStorage.get(key);
            if (!storedData) {
                return null;
            }
            const credentialPackage = JSON.parse(storedData);
            return credentialPackage.metadata;
        }
        catch (error) {
            console.error(`[Security] Failed to get metadata for ${service}:`, error);
            return null;
        }
    }
    /**
     * Check if credentials need rotation
     */
    static async needsRotation(service, userId = 'default') {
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
    static async encryptCredentials(credentials) {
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
    static async decryptCredentials(encryptedData) {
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
    static async deriveEncryptionKey() {
        // Use VS Code workspace state and machine ID for key derivation
        const machineId = vscode.env.machineId;
        const sessionId = vscode.env.sessionId;
        const workspaceId = vscode.workspace.name || 'default';
        const keyMaterial = `${machineId}-${sessionId}-${workspaceId}-nexadev-security`;
        return crypto.pbkdf2Sync(keyMaterial, 'nexadev-salt-2024', this.KEY_DERIVATION_ITERATIONS, 32, 'sha512');
    }
    /**
     * Generate consistent key for credential storage
     */
    static getCredentialKey(service, userId) {
        return `nexadev-secure-${service}-${userId}`;
    }
    /**
     * Update credential index
     */
    static async updateCredentialIndex(service) {
        const indexKey = 'nexadev-credential-index';
        const indexData = await this.secretStorage.get(indexKey);
        let index = { services: [] };
        if (indexData) {
            try {
                index = JSON.parse(indexData);
            }
            catch {
                // Reset index if corrupted
            }
        }
        if (!index.services.includes(service)) {
            index.services.push(service);
            await this.secretStorage.store(indexKey, JSON.stringify(index));
        }
    }
}
exports.SecureCredentialManager = SecureCredentialManager;
//# sourceMappingURL=SecureCredentialManager.js.map