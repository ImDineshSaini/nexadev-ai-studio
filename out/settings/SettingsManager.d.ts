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
     * Set MongoDB configuration (legacy - for backward compatibility)
     */
    static setMongoDBConfig(config: Partial<import('../types/ConfigTypes').MongoDBConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure MongoDB configuration with audit logging
     */
    static setSecureMongoDBConfig(config: import('../types/ConfigTypes').MongoDBConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Get secure MongoDB configuration with audit logging
     */
    static getSecureMongoDBConfig(userId?: string): Promise<import('../types/ConfigTypes').MongoDBConfig | null>;
    /**
     * Clear legacy MongoDB configuration
     */
    private static clearLegacyMongoDBConfig;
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
     * Get secure Confluence configuration with audit logging
     */
    static getSecureConfluenceConfig(userId?: string): Promise<ConfluenceConfig | null>;
    /**
     * Get secure GitLab configuration with audit logging
     */
    static getSecureGitLabConfig(userId?: string): Promise<GitLabConfig | null>;
    /**
     * Get secure GitHub configuration with audit logging
     */
    static getSecureGitHubConfig(userId?: string): Promise<GitHubConfig | null>;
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
     * Get complete Nexadev configuration (secure storage only)
     */
    static getAllSecureConfig(userId?: string): Promise<Partial<NexadevConfig>>;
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
     * Set secure Confluence configuration with validation and audit logging
     */
    static setSecureConfluenceConfig(config: ConfluenceConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Set GitLab configuration
     */
    static setGitLabConfig(config: Partial<GitLabConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure GitLab configuration with validation and audit logging
     */
    static setSecureGitLabConfig(config: GitLabConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Set GitHub configuration
     */
    static setGitHubConfig(config: Partial<GitHubConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure GitHub configuration with validation and audit logging
     */
    static setSecureGitHubConfig(config: GitHubConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Set PostgreSQL configuration (legacy - for backward compatibility)
     */
    static setPostgreSQLConfig(config: Partial<PostgreSQLConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure PostgreSQL configuration with audit logging
     */
    static setSecurePostgreSQLConfig(config: PostgreSQLConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Get secure PostgreSQL configuration with audit logging
     */
    static getSecurePostgreSQLConfig(userId?: string): Promise<PostgreSQLConfig | null>;
    /**
     * Clear legacy PostgreSQL configuration
     */
    private static clearLegacyPostgreSQLConfig;
    /**
     * Set Redis configuration (legacy - for backward compatibility)
     */
    static setRedisConfig(config: Partial<RedisConfig>, global?: boolean): Promise<void>;
    /**
     * Set secure Redis configuration with audit logging
     */
    static setSecureRedisConfig(config: RedisConfig, userId?: string): Promise<ValidationResult>;
    /**
     * Get secure Redis configuration with audit logging
     */
    static getSecureRedisConfig(userId?: string): Promise<RedisConfig | null>;
    /**
     * Clear legacy Redis configuration
     */
    private static clearLegacyRedisConfig;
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
     * Validate secure configuration completeness
     */
    static validateSecureConfig(userId?: string): Promise<ValidationResult>;
    /**
     * Check if secure configuration is complete enough to use the extension
     */
    static isSecureConfigurationReady(userId?: string): Promise<boolean>;
    /**
     * Get missing secure configuration items
     */
    static getMissingSecureConfig(userId?: string): Promise<string[]>;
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