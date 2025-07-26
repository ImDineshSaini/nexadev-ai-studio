import * as vscode from 'vscode';
export interface SecureTokenConfig {
    token: string;
    expiresAt?: Date;
    refreshToken?: string;
    lastRotated: Date;
    rotationInterval: number;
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
export declare class SecureCredentialManager {
    private static readonly ENCRYPTION_ALGORITHM;
    private static readonly KEY_DERIVATION_ITERATIONS;
    private static readonly ENCRYPTION_VERSION;
    private static _secretStorage;
    static initialize(secretStorage: vscode.SecretStorage): void;
    private static get secretStorage();
    /**
     * Store encrypted credentials with metadata
     */
    static storeCredentials(service: string, credentials: any, userId?: string): Promise<void>;
    /**
     * Retrieve and decrypt credentials
     */
    static retrieveCredentials(service: string, userId?: string): Promise<any | null>;
    /**
     * Remove credentials
     */
    static removeCredentials(service: string, userId?: string): Promise<void>;
    /**
     * List all stored credential services
     */
    static listCredentialServices(): Promise<string[]>;
    /**
     * Get credential metadata without accessing the actual credentials
     */
    static getCredentialMetadata(service: string, userId?: string): Promise<CredentialMetadata | null>;
    /**
     * Check if credentials need rotation
     */
    static needsRotation(service: string, userId?: string): Promise<boolean>;
    /**
     * Encrypt credentials using AES-256-GCM
     */
    private static encryptCredentials;
    /**
     * Decrypt credentials
     */
    private static decryptCredentials;
    /**
     * Derive encryption key from VS Code context
     */
    private static deriveEncryptionKey;
    /**
     * Generate consistent key for credential storage
     */
    private static getCredentialKey;
    /**
     * Update credential index
     */
    private static updateCredentialIndex;
}
//# sourceMappingURL=SecureCredentialManager.d.ts.map