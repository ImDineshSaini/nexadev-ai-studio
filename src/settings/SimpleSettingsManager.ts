import * as vscode from 'vscode';
import { JiraConfig, ConfluenceConfig, GitLabConfig, GitHubConfig, MongoDBConfig, PostgreSQLConfig, RedisConfig } from '../types/ConfigTypes';

export interface SimpleCredentialData {
    [key: string]: any;
}

export class SimpleSettingsManager {
    private static secretStorage: vscode.SecretStorage | undefined;
    private static readonly KEY_PREFIX = 'nexadev-ai-studio.credentials';
    
    /**
     * Initialize with VS Code secret storage
     */
    static initialize(secretStorage: vscode.SecretStorage): void {
        this.secretStorage = secretStorage;
        console.log('[SimpleSettings] Initialized with VS Code SecretStorage');
        console.log('[SimpleSettings] Key prefix:', this.KEY_PREFIX);
        console.log('[SimpleSettings] SecretStorage object:', !!secretStorage);
        console.log('[SimpleSettings] SecretStorage methods:', {
            store: typeof secretStorage.store,
            get: typeof secretStorage.get,
            delete: typeof secretStorage.delete
        });
    }
    
    /**
     * Generate storage key for a service
     */
    private static getStorageKey(service: string): string {
        return `${this.KEY_PREFIX}.${service}`;
    }
    
    /**
     * Store credentials for a service
     */
    static async storeCredentials(service: string, credentials: SimpleCredentialData): Promise<void> {
        if (!this.secretStorage) {
            throw new Error('SimpleSettingsManager not initialized');
        }
        
        try {
            const key = this.getStorageKey(service);
            const data = JSON.stringify(credentials);
            
            console.log(`[SimpleSettings] Storing credentials for ${service}`);
            console.log(`[SimpleSettings] Key: ${key}`);
            console.log(`[SimpleSettings] Data keys:`, Object.keys(credentials));
            
            await this.secretStorage.store(key, data);
            
            console.log(`[SimpleSettings] Successfully stored credentials for ${service}`);
            
            // Immediately verify storage worked
            setTimeout(async () => {
                try {
                    const verifyData = await this.secretStorage?.get(key);
                    console.log(`[SimpleSettings] Verification - ${service} stored successfully:`, !!verifyData);
                } catch (verifyError) {
                    console.error(`[SimpleSettings] Verification failed for ${service}:`, verifyError);
                }
            }, 100);
        } catch (error) {
            console.error(`[SimpleSettings] Failed to store credentials for ${service}:`, error);
            throw error;
        }
    }
    
    /**
     * Retrieve credentials for a service
     */
    static async retrieveCredentials(service: string): Promise<SimpleCredentialData | null> {
        if (!this.secretStorage) {
            throw new Error('SimpleSettingsManager not initialized');
        }
        
        try {
            const key = this.getStorageKey(service);
            
            console.log(`[SimpleSettings] Retrieving credentials for ${service}`);
            console.log(`[SimpleSettings] Key: ${key}`);
            
            const data = await this.secretStorage.get(key);
            
            if (!data) {
                console.log(`[SimpleSettings] No credentials found for ${service}`);
                return null;
            }
            
            const credentials = JSON.parse(data);
            
            console.log(`[SimpleSettings] Successfully retrieved credentials for ${service}`);
            console.log(`[SimpleSettings] Data keys:`, Object.keys(credentials));
            
            return credentials;
        } catch (error) {
            console.error(`[SimpleSettings] Failed to retrieve credentials for ${service}:`, error);
            return null;
        }
    }
    
    /**
     * Remove credentials for a service
     */
    static async removeCredentials(service: string): Promise<void> {
        if (!this.secretStorage) {
            throw new Error('SimpleSettingsManager not initialized');
        }
        
        try {
            const key = this.getStorageKey(service);
            await this.secretStorage.delete(key);
            console.log(`[SimpleSettings] Removed credentials for ${service}`);
        } catch (error) {
            console.error(`[SimpleSettings] Failed to remove credentials for ${service}:`, error);
            throw error;
        }
    }
    
    /**
     * Check if credentials exist for a service
     */
    static async hasCredentials(service: string): Promise<boolean> {
        if (!this.secretStorage) {
            return false;
        }
        
        try {
            const key = this.getStorageKey(service);
            const data = await this.secretStorage.get(key);
            return data !== undefined;
        } catch (error) {
            console.error(`[SimpleSettings] Failed to check credentials for ${service}:`, error);
            return false;
        }
    }
    
    /**
     * List all services with stored credentials
     */
    static async listServices(): Promise<string[]> {
        const services = ['jira', 'confluence', 'gitlab', 'github', 'mongodb', 'postgresql', 'redis'];
        const result: string[] = [];
        
        for (const service of services) {
            if (await this.hasCredentials(service)) {
                result.push(service);
            }
        }
        
        return result;
    }
    
    // === Specific service methods ===
    
    /**
     * Store Jira configuration
     */
    static async storeJiraConfig(config: JiraConfig): Promise<void> {
        await this.storeCredentials('jira', config);
    }
    
    /**
     * Get Jira configuration
     */
    static async getJiraConfig(): Promise<JiraConfig | null> {
        return await this.retrieveCredentials('jira') as JiraConfig | null;
    }
    
    /**
     * Store Confluence configuration
     */
    static async storeConfluenceConfig(config: ConfluenceConfig): Promise<void> {
        await this.storeCredentials('confluence', config);
    }
    
    /**
     * Get Confluence configuration
     */
    static async getConfluenceConfig(): Promise<ConfluenceConfig | null> {
        return await this.retrieveCredentials('confluence') as ConfluenceConfig | null;
    }
    
    /**
     * Store GitLab configuration
     */
    static async storeGitLabConfig(config: GitLabConfig): Promise<void> {
        await this.storeCredentials('gitlab', config);
    }
    
    /**
     * Get GitLab configuration
     */
    static async getGitLabConfig(): Promise<GitLabConfig | null> {
        return await this.retrieveCredentials('gitlab') as GitLabConfig | null;
    }
    
    /**
     * Store GitHub configuration
     */
    static async storeGitHubConfig(config: GitHubConfig): Promise<void> {
        await this.storeCredentials('github', config);
    }
    
    /**
     * Get GitHub configuration
     */
    static async getGitHubConfig(): Promise<GitHubConfig | null> {
        return await this.retrieveCredentials('github') as GitHubConfig | null;
    }
    
    /**
     * Store MongoDB configuration
     */
    static async storeMongoDBConfig(config: MongoDBConfig): Promise<void> {
        await this.storeCredentials('mongodb', config);
    }
    
    /**
     * Get MongoDB configuration
     */
    static async getMongoDBConfig(): Promise<MongoDBConfig | null> {
        return await this.retrieveCredentials('mongodb') as MongoDBConfig | null;
    }
    
    /**
     * Store PostgreSQL configuration
     */
    static async storePostgreSQLConfig(config: PostgreSQLConfig): Promise<void> {
        await this.storeCredentials('postgresql', config);
    }
    
    /**
     * Get PostgreSQL configuration
     */
    static async getPostgreSQLConfig(): Promise<PostgreSQLConfig | null> {
        return await this.retrieveCredentials('postgresql') as PostgreSQLConfig | null;
    }
    
    /**
     * Store Redis configuration
     */
    static async storeRedisConfig(config: RedisConfig): Promise<void> {
        await this.storeCredentials('redis', config);
    }
    
    /**
     * Get Redis configuration
     */
    static async getRedisConfig(): Promise<RedisConfig | null> {
        return await this.retrieveCredentials('redis') as RedisConfig | null;
    }
    
    /**
     * Debug method to show all stored credentials
     */
    static async debugShowAll(): Promise<void> {
        console.log('[SimpleSettings] === DEBUG: All stored credentials ===');
        const services = await this.listServices();
        
        if (services.length === 0) {
            console.log('[SimpleSettings] No credentials stored');
            
            // Also check if any keys exist at all
            const allServices = ['jira', 'confluence', 'gitlab', 'github', 'mongodb', 'postgresql', 'redis'];
            console.log('[SimpleSettings] Checking raw storage for all services:');
            for (const service of allServices) {
                const key = this.getStorageKey(service);
                try {
                    const rawData = await this.secretStorage?.get(key);
                    console.log(`[SimpleSettings] Raw check ${service} (${key}):`, rawData ? 'HAS DATA' : 'NO DATA');
                } catch (error) {
                    console.log(`[SimpleSettings] Raw check ${service} ERROR:`, error);
                }
            }
            return;
        }
        
        for (const service of services) {
            const config = await this.retrieveCredentials(service);
            console.log(`[SimpleSettings] ${service}:`, config ? Object.keys(config) : 'null');
        }
        console.log('[SimpleSettings] === END DEBUG ===');
    }

    /**
     * Startup check - call this after initialization to see what's stored
     */
    static async startupCheck(): Promise<void> {
        console.log('[SimpleSettings] === STARTUP CHECK ===');
        console.log('[SimpleSettings] SecretStorage initialized:', !!this.secretStorage);
        
        if (!this.secretStorage) {
            console.log('[SimpleSettings] ERROR: SecretStorage not initialized!');
            return;
        }
        
        await this.debugShowAll();
        console.log('[SimpleSettings] === END STARTUP CHECK ===');
    }
}