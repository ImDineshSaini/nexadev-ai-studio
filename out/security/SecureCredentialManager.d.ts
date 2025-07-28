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
export declare class SecureCredentialManager {
    private static _secretStorage;
    static initialize(secretStorage: vscode.SecretStorage): void;
    private static get secretStorage();
    /**
     * Store credentials in plain text
     */
    static storeCredentials(service: string, credentials: CredentialData): Promise<void>;
    /**
     * Retrieve credentials in plain text
     */
    static retrieveCredentials(service: string): Promise<CredentialData | null>;
    /**
     * Remove credentials
     */
    static removeCredentials(service: string): Promise<void>;
    /**
     * Check if credentials exist
     */
    static hasCredentials(service: string): Promise<boolean>;
    /**
     * Get credential metadata (simplified)
     */
    static getCredentialMetadata(service: string): Promise<any | null>;
    /**
     * Check if credentials need rotation (always false for now)
     */
    static needsRotation(service: string): Promise<boolean>;
    /**
     * Debug method to list all stored credential keys
     */
    static debugListAllCredentials(): Promise<void>;
}
//# sourceMappingURL=SecureCredentialManager.d.ts.map