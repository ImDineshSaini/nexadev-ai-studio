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
exports.SettingsManager = void 0;
/**
 * Get MongoDB configuration
 */
const vscode = __importStar(require("vscode"));
const SecureCredentialManager_1 = require("../security/SecureCredentialManager");
const AuditLogger_1 = require("../security/AuditLogger");
const SecureConfigValidator_1 = require("../security/SecureConfigValidator");
const AccessControlManager_1 = require("../security/AccessControlManager");
class SettingsManager {
    /**
     * Get MongoDB configuration
     */
    static getMongoDBConfig() {
        const config = this.getConfig();
        const uri = config.get('mongodb.uri', '').trim();
        const dbName = config.get('mongodb.dbName', '').trim();
        const user = config.get('mongodb.user', '').trim();
        const password = config.get('mongodb.password', '').trim();
        if (!uri || !dbName) {
            return null;
        }
        return { uri, dbName, user: user || undefined, password: password || undefined };
    }
    /**
     * Set MongoDB configuration (legacy - for backward compatibility)
     */
    static async setMongoDBConfig(config, global = false) {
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
    static async setSecureMongoDBConfig(config, userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('mongodb', 'write', undefined, userId);
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('mongodb', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'mongodb',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                return validationResult;
            }
            // Store in secure storage  
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('mongodb', config);
            // Clear legacy configuration if migrating
            const legacyConfig = this.getMongoDBConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyMongoDBConfig();
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'mongodb',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'mongodb',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'mongodb',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecureMongoDBConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('mongodb', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('mongodb');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'mongodb',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getMongoDBConfig();
            if (legacyConfig) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'mongodb',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                return legacyConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'mongodb',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async clearLegacyMongoDBConfig() {
        const vsConfig = this.getConfig();
        await vsConfig.update('mongodb.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('mongodb.user', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('mongodb.password', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('mongodb.user', undefined, vscode.ConfigurationTarget.Workspace);
    }
    static EXTENSION_ID = 'nexadev-ai-studio';
    static _initialized = false;
    /**
     * Initialize security framework integration
     */
    static async initialize(context) {
        if (this._initialized) {
            return;
        }
        // Initialize security components
        SecureCredentialManager_1.SecureCredentialManager.initialize(context.secrets);
        AuditLogger_1.AuditLogger.initialize(context);
        AccessControlManager_1.AccessControlManager.initialize(context);
        this._initialized = true;
        // Log system initialization
        await AuditLogger_1.AuditLogger.logEvent({
            eventType: AuditLogger_1.AuditEventType.SYSTEM_STARTUP,
            action: 'settings_manager_initialized',
            result: 'success',
            riskLevel: AuditLogger_1.RiskLevel.LOW,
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
    static getConfig() {
        return vscode.workspace.getConfiguration(this.EXTENSION_ID);
    }
    /**
     * Get Jira configuration (legacy - for backward compatibility)
     */
    static getJiraConfig() {
        const config = this.getConfig();
        const url = config.get('jira.url', '').trim();
        const email = config.get('jira.email', '').trim();
        const token = config.get('jira.token', '').trim();
        if (!url || !email || !token) {
            return null;
        }
        return { url, email, token };
    }
    /**
     * Get secure Jira configuration with audit logging
     */
    static async getSecureJiraConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('jira', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('jira');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'jira',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            // Fallback to legacy configuration
            const legacyConfig = this.getJiraConfig();
            if (legacyConfig) {
                // Log legacy credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'jira',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service: 'jira',
                action: 'get_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecureConfluenceConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('confluence', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('confluence');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'confluence',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'confluence',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecureGitLabConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('gitlab', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('gitlab');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'gitlab',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'gitlab',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecureGitHubConfig(userId) {
        try {
            // GitHub config access without permission check (not stored securely)
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('github');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'github',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'github',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static getPostgreSQLConfig() {
        const config = this.getConfig();
        const host = config.get('postgresql.host', '').trim();
        const port = config.get('postgresql.port', 5432);
        const database = config.get('postgresql.database', '').trim();
        const username = config.get('postgresql.username', '').trim();
        const password = config.get('postgresql.password', '').trim();
        if (!host || !database || !username || !password) {
            return null;
        }
        const ssl = config.get('postgresql.ssl');
        const schema = config.get('postgresql.schema', '').trim();
        const connectionTimeout = config.get('postgresql.connectionTimeout', 30000);
        const queryTimeout = config.get('postgresql.queryTimeout', 60000);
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
    static getRedisConfig() {
        const config = this.getConfig();
        const host = config.get('redis.host', '').trim();
        const port = config.get('redis.port', 6379);
        const password = config.get('redis.password', '').trim();
        const database = config.get('redis.database', 0);
        if (!host) {
            return null;
        }
        const ssl = config.get('redis.ssl');
        const connectionTimeout = config.get('redis.connectionTimeout', 30000);
        const keyPrefix = config.get('redis.keyPrefix', '').trim();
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
    static getCopilotConfig() {
        const config = this.getConfig();
        const apiKey = config.get('copilot.apiKey', '').trim();
        const enabled = config.get('copilot.enabled', false);
        if (!apiKey || !enabled) {
            return null;
        }
        const model = config.get('copilot.model', '').trim();
        const maxTokens = config.get('copilot.maxTokens', 1000);
        const temperature = config.get('copilot.temperature', 0.7);
        const features = config.get('copilot.features');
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
    static getKubernetesConfig() {
        const config = this.getConfig();
        const defaultNamespace = config.get('kubernetes.defaultNamespace', '').trim();
        const kubectlPath = config.get('kubernetes.kubectlPath', '').trim();
        const context = config.get('kubernetes.context', '').trim();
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
    static getGeneralConfig() {
        const config = this.getConfig();
        return {
            enableLogging: config.get('general.enableLogging', true),
            cacheTimeout: config.get('general.cacheTimeout', 300)
        };
    }
    /**
     * Get complete Nexadev configuration (secure storage only)
     */
    static async getAllSecureConfig(userId) {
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
        }
        catch (error) {
            console.error('Failed to retrieve secure configuration:', error);
            return {
                general: this.getGeneralConfig()
            };
        }
    }
    /**
     * Set Jira configuration (legacy - for backward compatibility)
     */
    static async setJiraConfig(config, global = false) {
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
    static async setSecureJiraConfig(config, userId, migrateFromLegacy = false) {
        try {
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('jira', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'jira',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('jira', config);
            // Clear legacy configuration if migrating
            if (migrateFromLegacy) {
                await this.clearLegacyJiraConfig();
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'jira',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'jira',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service: 'jira',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async clearLegacyJiraConfig() {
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
    static async setConfluenceConfig(config, global = false) {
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
    static async setSecureConfluenceConfig(config, userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('confluence', 'write', undefined, userId);
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('confluence', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'confluence',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('confluence', config);
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'confluence',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service: 'confluence',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async setGitLabConfig(config, global = false) {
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
    static async setSecureGitLabConfig(config, userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('gitlab', 'write', undefined, userId);
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('gitlab', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'gitlab',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('gitlab', config);
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'gitlab',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service: 'gitlab',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async setGitHubConfig(config, global = false) {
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
    static async setSecureGitHubConfig(config, userId) {
        try {
            // GitHub config save without permission check (not stored securely)
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('github', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'github',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('github', config);
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'github',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: validationResult.riskAssessment?.overallRisk || AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service: 'github',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async setPostgreSQLConfig(config, global = false) {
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
    static async setSecurePostgreSQLConfig(config, userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('postgresql', 'write', undefined, userId);
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('postgresql', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'postgresql',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                return validationResult;
            }
            // Store in secure storage  
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('postgresql', config);
            // Clear legacy configuration if migrating
            const legacyConfig = this.getPostgreSQLConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyPostgreSQLConfig();
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'postgresql',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'postgresql',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'postgresql',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecurePostgreSQLConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('postgresql', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('postgresql');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'postgresql',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getPostgreSQLConfig();
            if (legacyConfig) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'postgresql',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                return legacyConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'postgresql',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async clearLegacyPostgreSQLConfig() {
        const vsConfig = this.getConfig();
        await vsConfig.update('postgresql.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('postgresql.username', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('postgresql.password', undefined, vscode.ConfigurationTarget.Workspace);
        await vsConfig.update('postgresql.username', undefined, vscode.ConfigurationTarget.Workspace);
    }
    /**
     * Set Redis configuration (legacy - for backward compatibility)
     */
    static async setRedisConfig(config, global = false) {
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
    static async setSecureRedisConfig(config, userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('redis', 'write', undefined, userId);
            // Validate configuration with security checks
            const validationResult = await SecureConfigValidator_1.SecureConfigValidator.validateConfiguration('redis', config);
            if (!validationResult.isValid) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'redis',
                    action: 'set_secure_config',
                    result: 'failure',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        errors: validationResult.errors.map(e => e.message),
                        metadata: { validation: 'failed' }
                    }
                });
                return validationResult;
            }
            // Store in secure storage  
            await SecureCredentialManager_1.SecureCredentialManager.storeCredentials('redis', config);
            // Clear legacy configuration if migrating
            const legacyConfig = this.getRedisConfig();
            if (legacyConfig && legacyConfig.password) {
                await this.clearLegacyRedisConfig();
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                    service: 'redis',
                    action: 'migrate_to_secure_storage',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        metadata: { migration: true, legacyCleared: true }
                    }
                });
            }
            // Log successful configuration
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'redis',
                action: 'set_secure_config',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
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
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                service: 'redis',
                action: 'set_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async getSecureRedisConfig(userId) {
        try {
            // Check access permissions
            await AccessControlManager_1.AccessControlManager.enforcePermission('redis', 'read', undefined, userId);
            // Try to get from secure storage first
            const secureConfig = await SecureCredentialManager_1.SecureCredentialManager.retrieveCredentials('redis');
            if (secureConfig) {
                // Log secure credential access
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'redis',
                    action: 'retrieve_secure_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.LOW,
                    details: {
                        userId: userId || 'default',
                        source: 'secure_storage',
                        metadata: { configAccess: true }
                    }
                });
                return secureConfig;
            }
            // Fallback to legacy configuration (for migration)
            const legacyConfig = this.getRedisConfig();
            if (legacyConfig) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                    service: 'redis',
                    action: 'retrieve_legacy_config',
                    result: 'success',
                    riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                    details: {
                        userId: userId || 'default',
                        source: 'legacy_storage',
                        metadata: { migrationCandidate: true }
                    }
                });
                return legacyConfig;
            }
            return null;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
                service: 'redis',
                action: 'retrieve_secure_config',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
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
    static async clearLegacyRedisConfig() {
        const vsConfig = this.getConfig();
        await vsConfig.update('redis.password', undefined, vscode.ConfigurationTarget.Global);
        await vsConfig.update('redis.password', undefined, vscode.ConfigurationTarget.Workspace);
    }
    /**
     * Set Kubernetes configuration
     */
    static async setKubernetesConfig(config, global = false) {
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
    static async setGeneralConfig(config, global = false) {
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
    static async clearAllConfig(global = false) {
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
    static async validateSecureConfig(userId) {
        const errors = [];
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
        }
        catch (error) {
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
    static async isSecureConfigurationReady(userId) {
        try {
            const [jiraConfig, confluenceConfig, gitlabConfig, githubConfig] = await Promise.all([
                this.getSecureJiraConfig(userId),
                this.getSecureConfluenceConfig(userId),
                this.getSecureGitLabConfig(userId),
                this.getSecureGitHubConfig(userId)
            ]);
            return !!(jiraConfig || confluenceConfig || gitlabConfig || githubConfig);
        }
        catch (error) {
            console.error('Failed to check secure configuration readiness:', error);
            return false;
        }
    }
    /**
     * Get missing secure configuration items
     */
    static async getMissingSecureConfig(userId) {
        const missing = [];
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
        }
        catch (error) {
            console.error('Failed to check missing secure configuration:', error);
            return ['Failed to check configuration'];
        }
    }
    /**
     * Validate URL format
     */
    static isValidUrl(url) {
        try {
            new URL(url);
            return url.startsWith('http://') || url.startsWith('https://');
        }
        catch {
            return false;
        }
    }
    /**
     * Validate email format
     */
    static isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
}
exports.SettingsManager = SettingsManager;
//# sourceMappingURL=SettingsManager.js.map