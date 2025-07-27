/**
 * Get MongoDB configuration
 */
import * as vscode from 'vscode';
import { JiraConfig, ConfluenceConfig, GitLabConfig, GitHubConfig, GeneralConfig, NexadevConfig, ValidationResult, PostgreSQLConfig, RedisConfig, CopilotConfig, KubernetesConfig } from '../types/ConfigTypes';
export declare class SettingsManager {
    /**
     * Get MongoDB configuration
     */
    static getMongoDBConfig(): import('../types/ConfigTypes').MongoDBConfig | null;
    /**
     * Set MongoDB configuration
     */
    static setMongoDBConfig(config: Partial<import('../types/ConfigTypes').MongoDBConfig>, global?: boolean): Promise<void>;
    private static readonly EXTENSION_ID;
    private static _initialized;
    /**
     * Initialize security framework integration
     */
    static initialize(context: vscode.ExtensionContext): Promise<void>;
    /**
     * Get the VS Code configuration for NexaDev AI Studio
     */
    private static getConfig;
    /**
     * Get Jira configuration (legacy - for backward compatibility)
     */
    static getJiraConfig(): JiraConfig | null;
    /**
     * Get secure Jira configuration with audit logging
     */
    static getSecureJiraConfig(userId?: string): Promise<JiraConfig | null>;
    /**
     * Get Confluence configuration
     */
    static getConfluenceConfig(): ConfluenceConfig | null;
    /**
     * Get GitLab configuration
     */
    static getGitLabConfig(): GitLabConfig | null;
    /**
     * Get GitHub configuration
     */
    static getGitHubConfig(): GitHubConfig | null;
    /**
     * Get PostgreSQL configuration
     */
    static getPostgreSQLConfig(): PostgreSQLConfig | null;
    /**
     * Get Redis configuration
     */
    static getRedisConfig(): RedisConfig | null;
    /**
     * Get Copilot configuration
     */
    static getCopilotConfig(): CopilotConfig | null;
    /**
     * Get Kubernetes configuration
     */
    static getKubernetesConfig(): KubernetesConfig | null;
    /**
     * Get general configuration
     */
    static getGeneralConfig(): GeneralConfig;
    /**
     * Get complete Nexadev configuration
     */
    static getAllConfig(): Partial<NexadevConfig>;
    /**
     * Set Jira configuration (legacy - for backward compatibility)
     */
    static setJiraConfig(config: Partial<JiraConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure Jira configuration with validation and audit logging
     */
    static setSecureJiraConfig(config: JiraConfig, userId?: string, migrateFromLegacy?: boolean): Promise<ValidationResult>;
    /**
     * Clear legacy Jira configuration
     */
    private static clearLegacyJiraConfig;
    /**
     * Set Confluence configuration
     */
    static setConfluenceConfig(config: Partial<ConfluenceConfig>, global?: boolean): Promise<void>;
    /**
     * Set GitLab configuration
     */
    static setGitLabConfig(config: Partial<GitLabConfig>, global?: boolean): Promise<void>;
    /**
     * Set GitHub configuration
     */
    static setGitHubConfig(config: Partial<GitHubConfig>, global?: boolean): Promise<void>;
    /**
     * Set PostgreSQL configuration
     */
    static setPostgreSQLConfig(config: Partial<PostgreSQLConfig>, global?: boolean): Promise<void>;
    /**
     * Set Redis configuration
     */
    static setRedisConfig(config: Partial<RedisConfig>, global?: boolean): Promise<void>;
    /**
     * Set Kubernetes configuration
     */
    static setKubernetesConfig(config: Partial<KubernetesConfig>, global?: boolean): Promise<void>;
    /**
     * Set general configuration
     */
    static setGeneralConfig(config: Partial<GeneralConfig>, global?: boolean): Promise<void>;
    /**
     * Clear all configuration
     */
    static clearAllConfig(global?: boolean): Promise<void>;
    /**
     * Validate configuration completeness
     */
    static validateConfig(): ValidationResult;
    /**
     * Check if configuration is complete enough to use the extension
     */
    static isConfigurationReady(): boolean;
    /**
     * Get missing configuration items
     */
    static getMissingConfig(): string[];
    /**
     * Validate URL format
     */
    private static isValidUrl;
    /**
     * Validate email format
     */
    private static isValidEmail;
}
//# sourceMappingURL=SettingsManager.d.ts.map