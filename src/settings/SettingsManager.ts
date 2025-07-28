    /**
     * Get MongoDB configuration
     */
import * as vscode from 'vscode';
import { JiraConfig, ConfluenceConfig, GitLabConfig, GitHubConfig, GeneralConfig, NexadevConfig, ValidationResult, ValidationError, PostgreSQLConfig, RedisConfig, CopilotConfig, KubernetesConfig } from '../types/ConfigTypes';
import { SecureCredentialManager } from '../security/SecureCredentialManager';
import { AuditLogger, AuditEventType, RiskLevel } from '../security/AuditLogger';
import { SecureConfigValidator } from '../security/SecureConfigValidator';
import { AccessControlManager } from '../security/AccessControlManager';

export class SettingsManager {
    /**
     * Get MongoDB configuration
     */
    static getMongoDBConfig(): import('../types/ConfigTypes').MongoDBConfig | null {
        const config = this.getConfig();
        const uri = config.get<string>('mongodb.uri', '').trim();
        const dbName = config.get<string>('mongodb.dbName', '').trim();
        const user = config.get<string>('mongodb.user', '').trim();
        const password = config.get<string>('mongodb.password', '').trim();
        if (!uri || !dbName) {
            return null;
        }
        return { uri, dbName, user: user || undefined, password: password || undefined };
    }

    /**
     * Set MongoDB configuration (legacy - for backward compatibility)
     */
    static async setMongoDBConfig(config: Partial<import('../types/ConfigTypes').MongoDBConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;
        if (config.uri !== undefined) {
            await vsConfig.update('mongodb.uri', config.uri, configTarget);
        }
        if (config.dbName !== undefined) {
            await vsConfig.update('mongodb.dbName', config.dbName, configTarget);
        }
        if (config.user !== undefined) {
            await vsConfig.update('mongodb.user', config.user, configTarget);
        }
        if (config.password !== undefined) {
            await vsConfig.update('mongodb.password', config.password, configTarget);
        }
    }

    /**
     * Set secure MongoDB configuration with audit logging
     */
    static async setSecureMongoDBConfig(config: import('../types/ConfigTypes').MongoDBConfig, userId?: string): Promise<ValidationResult> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('mongodb', 'write', undefined, userId);
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('mongodb', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'mongodb',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('mongodb', config);
            
            // Clear legacy configuration if migrating
            const legacyConfig = this.getMongoDBConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyMongoDBConfig();
                
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'mongodb',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'mongodb',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    metadata: { 
                        configUpdate: true,
                        hasUri: !!config.uri,
                        hasDatabase: !!config.dbName,
                        hasCredentials: !!(config.user && config.password)
                    }
                }
            });
            
            return { isValid: true, errors: [] };
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'mongodb',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            throw error;
        }
    }

    /**
     * Get secure MongoDB configuration with audit logging
     */
    static async getSecureMongoDBConfig(userId?: string): Promise<import('../types/ConfigTypes').MongoDBConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('mongodb', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('mongodb');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'mongodb',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as import('../types/ConfigTypes').MongoDBConfig;
            }
            
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getMongoDBConfig();
            if (legacyConfig) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'mongodb',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                
                return legacyConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'mongodb',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Clear legacy MongoDB configuration
     */
    private static async clearLegacyMongoDBConfig(): Promise<void> {
        const vsConfig = this.getConfig();
        await vsConfig.update('mongodb.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('mongodb.user', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('mongodb.password', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('mongodb.user', undefined, vscode.ConfigurationTarget.Workspace);
    }
    private static readonly EXTENSION_ID = 'nexadev-ai-studio';
    private static _initialized = false;
    
    /**
     * Initialize security framework integration
     */
    static async initialize(context: vscode.ExtensionContext): Promise<void> {
        if (this._initialized) {
            return;
        }
        
        // Initialize security components
        SecureCredentialManager.initialize(context.secrets);
        AuditLogger.initialize(context);
        AccessControlManager.initialize(context);
        
        this._initialized = true;
        
        // Log system initialization
        await AuditLogger.logEvent({
            eventType: AuditEventType.SYSTEM_STARTUP,
            action: 'settings_manager_initialized',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                metadata: {
                    version: context.extension.packageJSON.version,
                    component: 'SettingsManager'
                }
            }
        });
    }

    /**
     * Get the VS Code configuration for NexaDev AI Studio
     */
    private static getConfig(): vscode.WorkspaceConfiguration {
        return vscode.workspace.getConfiguration(this.EXTENSION_ID);
    }

    /**
     * Get Jira configuration (legacy - for backward compatibility)
     */
    static getJiraConfig(): JiraConfig | null {
        const config = this.getConfig();
        const url = config.get<string>('jira.url', '').trim();
        const email = config.get<string>('jira.email', '').trim();
        const token = config.get<string>('jira.token', '').trim();

        if (!url || !email || !token) {
            return null;
        }

        return { url, email, token };
    }
    
    /**
     * Get secure Jira configuration with audit logging
     */
    static async getSecureJiraConfig(userId?: string): Promise<JiraConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('jira', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('jira');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'jira',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as JiraConfig;
            }
            
            // Fallback to legacy configuration
            const legacyConfig = this.getJiraConfig();
            
            if (legacyConfig) {
                // Log legacy credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'jira',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { 
                            configAccess: true,
                            recommendation: 'Migrate to secure storage'
                        }
                    }
                });
            }
            
            return legacyConfig;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service: 'jira',
                action: 'get_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'default',
                    metadata: { phase: 'config_retrieval' }
                }
            });
            
            return null;
        }
    }

    /**
     * Get secure Confluence configuration with audit logging
     */
    static async getSecureConfluenceConfig(userId?: string): Promise<ConfluenceConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('confluence', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('confluence');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'confluence',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as ConfluenceConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'confluence',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Get secure GitLab configuration with audit logging
     */
    static async getSecureGitLabConfig(userId?: string): Promise<GitLabConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('gitlab', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('gitlab');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'gitlab',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as GitLabConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'gitlab',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Get secure GitHub configuration with audit logging
     */
    static async getSecureGitHubConfig(userId?: string): Promise<GitHubConfig | null> {
        try {
            // GitHub config access without permission check (not stored securely)
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('github');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'github',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as GitHubConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'github',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Get PostgreSQL configuration
     */
    static getPostgreSQLConfig(): PostgreSQLConfig | null {
        const config = this.getConfig();
        const host = config.get<string>('postgresql.host', '').trim();
        const port = config.get<number>('postgresql.port', 5432);
        const database = config.get<string>('postgresql.database', '').trim();
        const username = config.get<string>('postgresql.username', '').trim();
        const password = config.get<string>('postgresql.password', '').trim();
        
        if (!host || !database || !username || !password) {
            return null;
        }

        const ssl = config.get<any>('postgresql.ssl');
        const schema = config.get<string>('postgresql.schema', '').trim();
        const connectionTimeout = config.get<number>('postgresql.connectionTimeout', 30000);
        const queryTimeout = config.get<number>('postgresql.queryTimeout', 60000);

        return {
            host,
            port,
            database,
            username,
            password,
            ssl: ssl ? {
                enabled: ssl.enabled || false,
                rejectUnauthorized: ssl.rejectUnauthorized,
                ca: ssl.ca,
                cert: ssl.cert,
                key: ssl.key
            } : undefined,
            schema: schema || undefined,
            connectionTimeout,
            queryTimeout
        };
    }

    /**
     * Get Redis configuration
     */
    static getRedisConfig(): RedisConfig | null {
        const config = this.getConfig();
        const host = config.get<string>('redis.host', '').trim();
        const port = config.get<number>('redis.port', 6379);
        const password = config.get<string>('redis.password', '').trim();
        const database = config.get<number>('redis.database', 0);
        
        if (!host) {
            return null;
        }

        const ssl = config.get<any>('redis.ssl');
        const connectionTimeout = config.get<number>('redis.connectionTimeout', 30000);
        const keyPrefix = config.get<string>('redis.keyPrefix', '').trim();

        return {
            host,
            port,
            password: password || undefined,
            database,
            ssl: ssl ? {
                enabled: ssl.enabled || false,
                rejectUnauthorized: ssl.rejectUnauthorized,
                ca: ssl.ca,
                cert: ssl.cert,
                key: ssl.key
            } : undefined,
            connectionTimeout,
            keyPrefix: keyPrefix || undefined
        };
    }

    /**
     * Get Copilot configuration
     */
    static getCopilotConfig(): CopilotConfig | null {
        const config = this.getConfig();
        const apiKey = config.get<string>('copilot.apiKey', '').trim();
        const enabled = config.get<boolean>('copilot.enabled', false);
        
        if (!apiKey || !enabled) {
            return null;
        }

        const model = config.get<string>('copilot.model', '').trim();
        const maxTokens = config.get<number>('copilot.maxTokens', 1000);
        const temperature = config.get<number>('copilot.temperature', 0.7);
        const features = config.get<any>('copilot.features');

        return {
            apiKey,
            enabled,
            model: model || undefined,
            maxTokens,
            temperature,
            features: features ? {
                codeCompletion: features.codeCompletion !== false,
                codeExplanation: features.codeExplanation !== false,
                codeReview: features.codeReview !== false,
                chatAssistance: features.chatAssistance !== false
            } : {
                codeCompletion: true,
                codeExplanation: true,
                codeReview: true,
                chatAssistance: true
            }
        };
    }

    /**
     * Get Kubernetes configuration
     */
    static getKubernetesConfig(): KubernetesConfig | null {
        const config = this.getConfig();
        const defaultNamespace = config.get<string>('kubernetes.defaultNamespace', '').trim();
        const kubectlPath = config.get<string>('kubernetes.kubectlPath', '').trim();
        const context = config.get<string>('kubernetes.context', '').trim();

        // Return empty config if nothing is set - the service will use defaults
        return {
            defaultNamespace: defaultNamespace || undefined,
            kubectlPath: kubectlPath || undefined,
            context: context || undefined
        };
    }

    /**
     * Get general configuration
     */
    static getGeneralConfig(): GeneralConfig {
        const config = this.getConfig();
        return {
            enableLogging: config.get<boolean>('general.enableLogging', true),
            cacheTimeout: config.get<number>('general.cacheTimeout', 300)
        };
    }

    /**
     * Get complete Nexadev configuration (secure storage only)
     */
    static async getAllSecureConfig(userId?: string): Promise<Partial<NexadevConfig>> {
        try {
            const [jira, confluence, gitlab, github] = await Promise.all([
                this.getSecureJiraConfig(userId),
                this.getSecureConfluenceConfig(userId),
                this.getSecureGitLabConfig(userId),
                this.getSecureGitHubConfig(userId)
            ]);

            return {
                jira: jira || undefined,
                confluence: confluence || undefined,
                gitlab: gitlab || undefined,
                github: github || undefined,
                general: this.getGeneralConfig()
            };
        } catch (error) {
            console.error('Failed to retrieve secure configuration:', error);
            return {
                general: this.getGeneralConfig()
            };
        }
    }

    /**
     * Set Jira configuration (legacy - for backward compatibility)
     */
    static async setJiraConfig(config: Partial<JiraConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.url !== undefined) {
            await vsConfig.update('jira.url', config.url, configTarget);
        }
        if (config.email !== undefined) {
            await vsConfig.update('jira.email', config.email, configTarget);
        }
        if (config.token !== undefined) {
            await vsConfig.update('jira.token', config.token, configTarget);
        }
    }
    
    /**
     * Set secure Jira configuration with validation and audit logging
     */
    static async setSecureJiraConfig(
        config: JiraConfig, 
        userId?: string,
        migrateFromLegacy: boolean = false
    ): Promise<ValidationResult> {
        try {
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('jira', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'jira',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.HIGH,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { 
                            phase: 'validation_failed',
                            riskLevel: validationResult.riskAssessment?.overallRisk
                        }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('jira', config);
            
            // Clear legacy configuration if migrating
            if (migrateFromLegacy) {
                await this.clearLegacyJiraConfig();
                
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'jira',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'jira',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    hasWarnings: validationResult.securityWarnings?.length > 0,
                    riskLevel: validationResult.riskAssessment?.overallRisk,
                    metadata: { 
                        secureStorage: true,
                        configurationUpdated: true
                    }
                }
            });
            
            return validationResult;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service: 'jira',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'default',
                    metadata: { phase: 'config_storage' }
                }
            });
            
            throw error;
        }
    }
    
    /**
     * Clear legacy Jira configuration
     */
    private static async clearLegacyJiraConfig(): Promise<void> {
        const vsConfig = this.getConfig();
        await vsConfig.update('jira.url', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('jira.email', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('jira.token', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('jira.url', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('jira.email', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('jira.token', undefined, vscode.ConfigurationTarget.Workspace);
    }

    /**
     * Set Confluence configuration
     */
    static async setConfluenceConfig(config: Partial<ConfluenceConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.url !== undefined) {
            await vsConfig.update('confluence.url', config.url, configTarget);
        }
        if (config.email !== undefined) {
            await vsConfig.update('confluence.email', config.email, configTarget);
        }
        if (config.token !== undefined) {
            await vsConfig.update('confluence.token', config.token, configTarget);
        }
        if (config.defaultSpace !== undefined) {
            await vsConfig.update('confluence.defaultSpace', config.defaultSpace, configTarget);
        }
    }

    /**
     * Set secure Confluence configuration with validation and audit logging
     */
    static async setSecureConfluenceConfig(
        config: ConfluenceConfig, 
        userId?: string
    ): Promise<ValidationResult> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('confluence', 'write', undefined, userId);
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('confluence', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'confluence',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.HIGH,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { 
                            phase: 'validation_failed',
                            riskLevel: validationResult.riskAssessment?.overallRisk
                        }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('confluence', config);
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'confluence',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    hasWarnings: validationResult.securityWarnings?.length > 0,
                    riskLevel: validationResult.riskAssessment?.overallRisk,
                    metadata: { 
                        secureStorage: true,
                        configurationUpdated: true
                    }
                }
            });
            
            return validationResult;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service: 'confluence',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'default',
                    metadata: { phase: 'config_storage' }
                }
            });
            
            throw error;
        }
    }

    /**
     * Set GitLab configuration
     */
    static async setGitLabConfig(config: Partial<GitLabConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.url !== undefined) {
            await vsConfig.update('gitlab.url', config.url, configTarget);
        }
        if (config.token !== undefined) {
            await vsConfig.update('gitlab.token', config.token, configTarget);
        }
    }

    /**
     * Set secure GitLab configuration with validation and audit logging
     */
    static async setSecureGitLabConfig(
        config: GitLabConfig, 
        userId?: string
    ): Promise<ValidationResult> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('gitlab', 'write', undefined, userId);
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('gitlab', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'gitlab',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.HIGH,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { 
                            phase: 'validation_failed',
                            riskLevel: validationResult.riskAssessment?.overallRisk
                        }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('gitlab', config);
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'gitlab',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    hasWarnings: validationResult.securityWarnings?.length > 0,
                    riskLevel: validationResult.riskAssessment?.overallRisk,
                    metadata: { 
                        secureStorage: true,
                        configurationUpdated: true
                    }
                }
            });
            
            return validationResult;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service: 'gitlab',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'default',
                    metadata: { phase: 'config_storage' }
                }
            });
            
            throw error;
        }
    }

    /**
     * Set GitHub configuration
     */
    static async setGitHubConfig(config: Partial<GitHubConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.url !== undefined) {
            await vsConfig.update('github.url', config.url, configTarget);
        }
        if (config.token !== undefined) {
            await vsConfig.update('github.token', config.token, configTarget);
        }
    }

    /**
     * Set secure GitHub configuration with validation and audit logging
     */
    static async setSecureGitHubConfig(
        config: GitHubConfig, 
        userId?: string
    ): Promise<ValidationResult> {
        try {
            // GitHub config save without permission check (not stored securely)
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('github', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'github',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.HIGH,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { 
                            phase: 'validation_failed',
                            riskLevel: validationResult.riskAssessment?.overallRisk
                        }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('github', config);
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'github',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    hasWarnings: validationResult.securityWarnings?.length > 0,
                    riskLevel: validationResult.riskAssessment?.overallRisk,
                    metadata: { 
                        secureStorage: true,
                        configurationUpdated: true
                    }
                }
            });
            
            return validationResult;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service: 'github',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'default',
                    metadata: { phase: 'config_storage' }
                }
            });
            
            throw error;
        }
    }

    /**
     * Set PostgreSQL configuration (legacy - for backward compatibility)
     */
    static async setPostgreSQLConfig(config: Partial<PostgreSQLConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.host !== undefined) {
            await vsConfig.update('postgresql.host', config.host, configTarget);
        }
        if (config.port !== undefined) {
            await vsConfig.update('postgresql.port', config.port, configTarget);
        }
        if (config.database !== undefined) {
            await vsConfig.update('postgresql.database', config.database, configTarget);
        }
        if (config.schema !== undefined) {
            await vsConfig.update('postgresql.schema', config.schema, configTarget);
        }
        if (config.username !== undefined) {
            await vsConfig.update('postgresql.username', config.username, configTarget);
        }
        if (config.password !== undefined) {
            await vsConfig.update('postgresql.password', config.password, configTarget);
        }
        if (config.ssl !== undefined) {
            await vsConfig.update('postgresql.ssl.enabled', config.ssl.enabled, configTarget);
            if (config.ssl.rejectUnauthorized !== undefined) {
                await vsConfig.update('postgresql.ssl.rejectUnauthorized', config.ssl.rejectUnauthorized, configTarget);
            }
            if (config.ssl.ca !== undefined) {
                await vsConfig.update('postgresql.ssl.ca', config.ssl.ca, configTarget);
            }
            if (config.ssl.cert !== undefined) {
                await vsConfig.update('postgresql.ssl.cert', config.ssl.cert, configTarget);
            }
            if (config.ssl.key !== undefined) {
                await vsConfig.update('postgresql.ssl.key', config.ssl.key, configTarget);
            }
        }
        if (config.connectionTimeout !== undefined) {
            await vsConfig.update('postgresql.connectionTimeout', config.connectionTimeout, configTarget);
        }
        if (config.queryTimeout !== undefined) {
            await vsConfig.update('postgresql.queryTimeout', config.queryTimeout, configTarget);
        }
    }

    /**
     * Set secure PostgreSQL configuration with audit logging
     */
    static async setSecurePostgreSQLConfig(config: PostgreSQLConfig, userId?: string): Promise<ValidationResult> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('postgresql', 'write', undefined, userId);
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('postgresql', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'postgresql',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('postgresql', config);
            
            // Clear legacy configuration if migrating
            const legacyConfig = this.getPostgreSQLConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyPostgreSQLConfig();
                
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'postgresql',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'postgresql',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    metadata: { 
                        configUpdate: true,
                        hasHost: !!config.host,
                        hasDatabase: !!config.database,
                        hasCredentials: !!(config.username && config.password),
                        sslEnabled: !!config.ssl?.enabled
                    }
                }
            });
            
            return { isValid: true, errors: [] };
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'postgresql',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            throw error;
        }
    }

    /**
     * Get secure PostgreSQL configuration with audit logging
     */
    static async getSecurePostgreSQLConfig(userId?: string): Promise<PostgreSQLConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('postgresql', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('postgresql');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'postgresql',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as PostgreSQLConfig;
            }
            
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getPostgreSQLConfig();
            if (legacyConfig) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'postgresql',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                
                return legacyConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'postgresql',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Clear legacy PostgreSQL configuration
     */
    private static async clearLegacyPostgreSQLConfig(): Promise<void> {
        const vsConfig = this.getConfig();
        await vsConfig.update('postgresql.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('postgresql.username', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('postgresql.password', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('postgresql.username', undefined, vscode.ConfigurationTarget.Workspace);
    }

    /**
     * Set Redis configuration (legacy - for backward compatibility)
     */
    static async setRedisConfig(config: Partial<RedisConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.host !== undefined) {
            await vsConfig.update('redis.host', config.host, configTarget);
        }
        if (config.port !== undefined) {
            await vsConfig.update('redis.port', config.port, configTarget);
        }
        if (config.database !== undefined) {
            await vsConfig.update('redis.database', config.database, configTarget);
        }
        if (config.password !== undefined) {
            await vsConfig.update('redis.password', config.password, configTarget);
        }
        if (config.keyPrefix !== undefined) {
            await vsConfig.update('redis.keyPrefix', config.keyPrefix, configTarget);
        }
        if (config.connectionTimeout !== undefined) {
            await vsConfig.update('redis.connectionTimeout', config.connectionTimeout, configTarget);
        }
        if (config.ssl !== undefined) {
            await vsConfig.update('redis.ssl.enabled', config.ssl.enabled, configTarget);
            if (config.ssl.rejectUnauthorized !== undefined) {
                await vsConfig.update('redis.ssl.rejectUnauthorized', config.ssl.rejectUnauthorized, configTarget);
            }
            if (config.ssl.ca !== undefined) {
                await vsConfig.update('redis.ssl.ca', config.ssl.ca, configTarget);
            }
            if (config.ssl.cert !== undefined) {
                await vsConfig.update('redis.ssl.cert', config.ssl.cert, configTarget);
            }
            if (config.ssl.key !== undefined) {
                await vsConfig.update('redis.ssl.key', config.ssl.key, configTarget);
            }
        }
    }

    /**
     * Set secure Redis configuration with audit logging
     */
    static async setSecureRedisConfig(config: RedisConfig, userId?: string): Promise<ValidationResult> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('redis', 'write', undefined, userId);
            
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator.validateConfiguration('redis', config);
            
            if (!validationResult.isValid) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'redis',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                
                return validationResult;
            }
            
            // Store in secure storage  
            await SecureCredentialManager.storeCredentials('redis', config);
            
            // Clear legacy configuration if migrating
            const legacyConfig = this.getRedisConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyRedisConfig();
                
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CONFIG_UPDATE,
                    service: 'redis',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            
            // Log successful configuration
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'redis',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {
                    userId: userId || 'default',
                    metadata: { 
                        configUpdate: true,
                        hasHost: !!config.host,
                        hasPassword: !!config.password,
                        sslEnabled: !!config.ssl?.enabled
                    }
                }
            });
            
            return { isValid: true, errors: [] };
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                service: 'redis',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            throw error;
        }
    }

    /**
     * Get secure Redis configuration with audit logging
     */
    static async getSecureRedisConfig(userId?: string): Promise<RedisConfig | null> {
        try {
            // Check access permissions
            await AccessControlManager.enforcePermission('redis', 'read', undefined, userId);
            
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager.retrieveCredentials('redis');
            
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'redis',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                
                return secureConfig as RedisConfig;
            }
            
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getRedisConfig();
            if (legacyConfig) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.CREDENTIAL_ACCESS,
                    service: 'redis',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                
                return legacyConfig;
            }
            
            return null;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.CREDENTIAL_ACCESS,
                service: 'redis',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    userId: userId || 'default',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    metadata: { exception: true }
                }
            });
            
            return null;
        }
    }

    /**
     * Clear legacy Redis configuration
     */
    private static async clearLegacyRedisConfig(): Promise<void> {
        const vsConfig = this.getConfig();
        await vsConfig.update('redis.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('redis.password', undefined, vscode.ConfigurationTarget.Workspace);
    }

    /**
     * Set Kubernetes configuration
     */
    static async setKubernetesConfig(config: Partial<KubernetesConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.defaultNamespace !== undefined) {
            await vsConfig.update('kubernetes.defaultNamespace', config.defaultNamespace, configTarget);
        }
        if (config.kubectlPath !== undefined) {
            await vsConfig.update('kubernetes.kubectlPath', config.kubectlPath, configTarget);
        }
        if (config.context !== undefined) {
            await vsConfig.update('kubernetes.context', config.context, configTarget);
        }
    }

    /**
     * Set general configuration
     */
    static async setGeneralConfig(config: Partial<GeneralConfig>, global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        if (config.enableLogging !== undefined) {
            await vsConfig.update('general.enableLogging', config.enableLogging, configTarget);
        }
        if (config.cacheTimeout !== undefined) {
            await vsConfig.update('general.cacheTimeout', config.cacheTimeout, configTarget);
        }
    }

    /**
     * Clear all configuration
     */
    static async clearAllConfig(global: boolean = false): Promise<void> {
        const vsConfig = this.getConfig();
        const configTarget = global ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;

        // Clear Jira config
        await vsConfig.update('jira.url', undefined, configTarget);
        await vsConfig.update('jira.email', undefined, configTarget);
        await vsConfig.update('jira.token', undefined, configTarget);

        // Clear Confluence config
        await vsConfig.update('confluence.url', undefined, configTarget);
        await vsConfig.update('confluence.email', undefined, configTarget);
        await vsConfig.update('confluence.token', undefined, configTarget);
        await vsConfig.update('confluence.defaultSpace', undefined, configTarget);

        // Clear GitLab config
        await vsConfig.update('gitlab.url', undefined, configTarget);
        await vsConfig.update('gitlab.token', undefined, configTarget);

        // Clear GitHub config
        await vsConfig.update('github.url', undefined, configTarget);
        await vsConfig.update('github.token', undefined, configTarget);
    }

    /**
     * Validate secure configuration completeness
     */
    static async validateSecureConfig(userId?: string): Promise<ValidationResult> {
        const errors: ValidationError[] = [];
        
        try {
            const [jiraConfig, confluenceConfig, gitlabConfig, githubConfig] = await Promise.all([
                this.getSecureJiraConfig(userId),
                this.getSecureConfluenceConfig(userId),
                this.getSecureGitLabConfig(userId),
                this.getSecureGitHubConfig(userId)
            ]);

        // Check if at least one service is configured
        if (!jiraConfig && !confluenceConfig && !gitlabConfig && !githubConfig) {
            errors.push({
                field: 'services',
                message: 'At least one service (Jira, Confluence, GitLab, or GitHub) must be configured',
                code: 'NO_SERVICES_CONFIGURED',
                severity: 'error'
            });
        }

        // Validate Jira config if provided
        if (jiraConfig) {
            if (!this.isValidUrl(jiraConfig.url)) {
                errors.push({
                    field: 'jira.url',
                    message: 'Jira URL is invalid',
                    code: 'INVALID_URL',
                    severity: 'error'
                });
            }
            if (!this.isValidEmail(jiraConfig.email)) {
                errors.push({
                    field: 'jira.email',
                    message: 'Jira email is invalid',
                    code: 'INVALID_EMAIL',
                    severity: 'error'
                });
            }
            if (!jiraConfig.token || jiraConfig.token.length < 10) {
                errors.push({
                    field: 'jira.token',
                    message: 'Jira token appears to be invalid',
                    code: 'INVALID_TOKEN',
                    severity: 'error'
                });
            }
        }

        // Validate Confluence config if provided
        if (confluenceConfig) {
            if (!this.isValidUrl(confluenceConfig.url)) {
                errors.push({
                    field: 'confluence.url',
                    message: 'Confluence URL is invalid',
                    code: 'INVALID_URL',
                    severity: 'error'
                });
            }
            if (!this.isValidEmail(confluenceConfig.email)) {
                errors.push({
                    field: 'confluence.email',
                    message: 'Confluence email is invalid',
                    code: 'INVALID_EMAIL',
                    severity: 'error'
                });
            }
            if (!confluenceConfig.token || confluenceConfig.token.length < 10) {
                errors.push({
                    field: 'confluence.token',
                    message: 'Confluence token appears to be invalid',
                    code: 'INVALID_TOKEN',
                    severity: 'error'
                });
            }
        }

        // Validate GitLab config if provided
        if (gitlabConfig) {
            if (!this.isValidUrl(gitlabConfig.url)) {
                errors.push({
                    field: 'gitlab.url',
                    message: 'GitLab URL is invalid',
                    code: 'INVALID_URL',
                    severity: 'error'
                });
            }
            if (!gitlabConfig.token || gitlabConfig.token.length < 10) {
                errors.push({
                    field: 'gitlab.token',
                    message: 'GitLab token appears to be invalid',
                    code: 'INVALID_TOKEN', 
                    severity: 'error'
                });
            }
        }

        // Validate GitHub config if provided
        if (githubConfig) {
            if (!this.isValidUrl(githubConfig.url)) {
                errors.push({
                    field: 'github.url',
                    message: 'GitHub URL is invalid',
                    code: 'INVALID_URL',
                    severity: 'error'
                });
            }
            if (!githubConfig.token || githubConfig.token.length < 10) {
                errors.push({
                    field: 'github.token',
                    message: 'GitHub token appears to be invalid',
                    code: 'INVALID_TOKEN', 
                    severity: 'error'
                });
            }
        }

            return {
                isValid: errors.length === 0,
                errors
            };
        } catch (error) {
            console.error('Failed to validate secure configuration:', error);
            return {
                isValid: false,
                errors: [{
                    field: 'system',
                    message: 'Failed to validate secure configuration',
                    code: 'VALIDATION_ERROR',
                    severity: 'error'
                }]
            };
        }
    }

    /**
     * Check if secure configuration is complete enough to use the extension
     */
    static async isSecureConfigurationReady(userId?: string): Promise<boolean> {
        try {
            const [jiraConfig, confluenceConfig, gitlabConfig, githubConfig] = await Promise.all([
                this.getSecureJiraConfig(userId),
                this.getSecureConfluenceConfig(userId),
                this.getSecureGitLabConfig(userId),
                this.getSecureGitHubConfig(userId)
            ]);
            return !!(jiraConfig || confluenceConfig || gitlabConfig || githubConfig);
        } catch (error) {
            console.error('Failed to check secure configuration readiness:', error);
            return false;
        }
    }

    /**
     * Get missing secure configuration items
     */
    static async getMissingSecureConfig(userId?: string): Promise<string[]> {
        const missing: string[] = [];
        
        try {
            const [jiraConfig, confluenceConfig, gitlabConfig, githubConfig] = await Promise.all([
                this.getSecureJiraConfig(userId),
                this.getSecureConfluenceConfig(userId),
                this.getSecureGitLabConfig(userId),
                this.getSecureGitHubConfig(userId)
            ]);

            if (!jiraConfig && !confluenceConfig && !gitlabConfig && !githubConfig) {
                missing.push('All service configurations (Jira, Confluence, GitLab, and GitHub) are missing');
            }

            return missing;
        } catch (error) {
            console.error('Failed to check missing secure configuration:', error);
            return ['Failed to check configuration'];
        }
    }

    /**
     * Validate URL format
     */
    private static isValidUrl(url: string): boolean {
        try {
            new URL(url);
            return url.startsWith('http://') || url.startsWith('https://');
        } catch {
            return false;
        }
    }

    /**
     * Validate email format
     */
    private static isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
}