import * as vscode from 'vscode';
import { JiraConfig, ConfluenceConfig, GitLabConfig, GitHubConfig, MongoDBConfig, PostgreSQLConfig, RedisConfig } from '../types/ConfigTypes';
export interface SimpleCredentialData {
    [key: string]: any;
}
export declare class SimpleSettingsManager {
    private static secretStorage;
    private static readonly KEY_PREFIX;
    /**
     * Initialize with VS Code secret storage
     */
    static initialize(secretStorage: vscode.SecretStorage): void;
    /**
     * Generate storage key for a service
     */
    private static getStorageKey;
    /**
     * Store credentials for a service
     */
    static storeCredentials(service: string, credentials: SimpleCredentialData): Promise<void>;
    /**
     * Retrieve credentials for a service
     */
    static retrieveCredentials(service: string): Promise<SimpleCredentialData | null>;
    /**
     * Remove credentials for a service
     */
    static removeCredentials(service: string): Promise<void>;
    /**
     * Check if credentials exist for a service
     */
    static hasCredentials(service: string): Promise<boolean>;
    /**
     * List all services with stored credentials
     */
    static listServices(): Promise<string[]>;
    /**
     * Store Jira configuration
     */
    static storeJiraConfig(config: JiraConfig): Promise<void>;
    /**
     * Get Jira configuration
     */
    static getJiraConfig(): Promise<JiraConfig | null>;
    /**
     * Store Confluence configuration
     */
    static storeConfluenceConfig(config: ConfluenceConfig): Promise<void>;
    /**
     * Get Confluence configuration
     */
    static getConfluenceConfig(): Promise<ConfluenceConfig | null>;
    /**
     * Store GitLab configuration
     */
    static storeGitLabConfig(config: GitLabConfig): Promise<void>;
    /**
     * Get GitLab configuration
     */
    static getGitLabConfig(): Promise<GitLabConfig | null>;
    /**
     * Store GitHub configuration
     */
    static storeGitHubConfig(config: GitHubConfig): Promise<void>;
    /**
     * Get GitHub configuration
     */
    static getGitHubConfig(): Promise<GitHubConfig | null>;
    /**
     * Store MongoDB configuration
     */
    static storeMongoDBConfig(config: MongoDBConfig): Promise<void>;
    /**
     * Get MongoDB configuration
     */
    static getMongoDBConfig(): Promise<MongoDBConfig | null>;
    /**
     * Store PostgreSQL configuration
     */
    static storePostgreSQLConfig(config: PostgreSQLConfig): Promise<void>;
    /**
     * Get PostgreSQL configuration
     */
    static getPostgreSQLConfig(): Promise<PostgreSQLConfig | null>;
    /**
     * Store Redis configuration
     */
    static storeRedisConfig(config: RedisConfig): Promise<void>;
    /**
     * Get Redis configuration
     */
    static getRedisConfig(): Promise<RedisConfig | null>;
    /**
     * Debug method to show all stored credentials
     */
    static debugShowAll(): Promise<void>;
    /**
     * Startup check - call this after initialization to see what's stored
     */
    static startupCheck(): Promise<void>;
}
//# sourceMappingURL=SimpleSettingsManager.d.ts.map