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
exports.SessionManager = void 0;
const vscode = __importStar(require("vscode"));
const crypto = __importStar(require("crypto"));
const AuditLogger_1 = require("./AuditLogger");
class SessionManager {
    static DEFAULT_CONFIG = {
        maxSessionDuration: 8 * 60, // 8 hours
        idleTimeout: 30, // 30 minutes
        maxConcurrentSessions: 3,
        enableSessionTracking: true,
        sessionValidationInterval: 5, // 5 minutes
        requireReauth: false,
        sessionEncryption: true
    };
    static _config = this.DEFAULT_CONFIG;
    static _context;
    static _activeSessions = new Map();
    static _currentSessionId;
    static _validationInterval;
    static _activityTimer;
    static initialize(context) {
        this._context = context;
        this.loadConfiguration();
        this.loadActiveSessions();
        this.startSessionValidation();
        this.trackUserActivity();
        // Create new session for current user
        this.createSession().catch(error => {
            console.error('[Security] Failed to create initial session:', error);
        });
    }
    static get context() {
        if (!this._context) {
            throw new Error('SessionManager not initialized. Call initialize() first.');
        }
        return this._context;
    }
    /**
     * Create a new session
     */
    static async createSession(userId) {
        try {
            const sessionId = crypto.randomUUID();
            const now = new Date();
            const user = userId || await this.getCurrentUserId();
            // Check session limits
            const userSessions = Array.from(this._activeSessions.values())
                .filter(session => session.userId === user && session.isActive);
            if (userSessions.length >= this._config.maxConcurrentSessions) {
                // Remove oldest session
                const oldestSession = userSessions.sort((a, b) => a.lastActivity.getTime() - b.lastActivity.getTime())[0];
                await this.terminateSession(oldestSession.sessionId, 'session_limit_exceeded');
            }
            const sessionInfo = {
                sessionId,
                userId: user,
                createdAt: now,
                lastActivity: now,
                expiresAt: new Date(now.getTime() + this._config.maxSessionDuration * 60 * 1000),
                isActive: true,
                activityCount: 0,
                services: new Set(),
                permissions: await this.getUserPermissions(user),
                riskScore: 0,
                metadata: {
                    vscodeVersion: vscode.version,
                    workspaceName: vscode.workspace.name,
                    creationSource: 'session_manager'
                }
            };
            this._activeSessions.set(sessionId, sessionInfo);
            this._currentSessionId = sessionId;
            // Save to persistent storage
            await this.saveActiveSessions();
            // Log session creation
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.AUTH_LOGIN,
                action: 'session_created',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
                details: {
                    sessionId,
                    userId: user,
                    maxDuration: this._config.maxSessionDuration,
                    metadata: {
                        component: 'SessionManager',
                        sessionCreated: true
                    }
                }
            });
            return sessionId;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                action: 'session_creation',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId: userId || 'unknown',
                    metadata: { phase: 'session_creation' }
                }
            });
            throw new Error(`Failed to create session: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Validate session
     */
    static async validateSession(sessionId) {
        const targetSessionId = sessionId || this._currentSessionId;
        if (!targetSessionId) {
            return {
                isValid: false,
                reason: 'No active session',
                requiresReauth: true,
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                recommendations: ['Create a new session to continue']
            };
        }
        const session = this._activeSessions.get(targetSessionId);
        if (!session) {
            return {
                isValid: false,
                reason: 'Session not found',
                requiresReauth: true,
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                recommendations: ['Session may have been terminated or expired']
            };
        }
        const now = new Date();
        const recommendations = [];
        let requiresReauth = false;
        let riskLevel = AuditLogger_1.RiskLevel.LOW;
        // Check if session is active
        if (!session.isActive) {
            return {
                isValid: false,
                reason: 'Session is inactive',
                requiresReauth: true,
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                recommendations: ['Session has been terminated']
            };
        }
        // Check expiration
        if (now > session.expiresAt) {
            await this.terminateSession(targetSessionId, 'session_expired');
            return {
                isValid: false,
                reason: 'Session expired',
                requiresReauth: true,
                riskLevel: AuditLogger_1.RiskLevel.LOW,
                recommendations: ['Create a new session to continue']
            };
        }
        // Check idle timeout
        const idleTime = (now.getTime() - session.lastActivity.getTime()) / (1000 * 60);
        if (idleTime > this._config.idleTimeout) {
            await this.terminateSession(targetSessionId, 'idle_timeout');
            return {
                isValid: false,
                reason: 'Session idle timeout',
                requiresReauth: true,
                riskLevel: AuditLogger_1.RiskLevel.LOW,
                recommendations: ['Session was idle for too long']
            };
        }
        // Calculate risk score
        const riskScore = await this.calculateSessionRiskScore(session);
        session.riskScore = riskScore;
        if (riskScore > 70) {
            riskLevel = AuditLogger_1.RiskLevel.HIGH;
            requiresReauth = true;
            recommendations.push('High-risk session detected - reauthentication required');
        }
        else if (riskScore > 40) {
            riskLevel = AuditLogger_1.RiskLevel.MEDIUM;
            recommendations.push('Moderate session risk detected - monitor activity');
        }
        // Check session duration warnings
        const sessionAge = (now.getTime() - session.createdAt.getTime()) / (1000 * 60);
        const maxDuration = this._config.maxSessionDuration;
        if (sessionAge > maxDuration * 0.8) {
            recommendations.push('Session approaching expiration - consider refreshing');
        }
        // Update last activity
        session.lastActivity = now;
        await this.saveActiveSessions();
        return {
            isValid: !requiresReauth,
            requiresReauth,
            riskLevel,
            recommendations
        };
    }
    /**
     * Update session activity
     */
    static async updateSessionActivity(service, operation, sessionId) {
        const targetSessionId = sessionId || this._currentSessionId;
        if (!targetSessionId) {
            return;
        }
        const session = this._activeSessions.get(targetSessionId);
        if (!session || !session.isActive) {
            return;
        }
        // Update activity
        session.lastActivity = new Date();
        session.activityCount++;
        if (service) {
            session.services.add(service);
        }
        if (operation) {
            session.metadata.lastOperation = operation;
        }
        // Extend session if needed (but not beyond max duration)
        const now = new Date();
        const timeUntilExpiry = session.expiresAt.getTime() - now.getTime();
        const idleTimeoutMs = this._config.idleTimeout * 60 * 1000;
        if (timeUntilExpiry < idleTimeoutMs) {
            const maxExpiry = new Date(session.createdAt.getTime() + this._config.maxSessionDuration * 60 * 1000);
            const newExpiry = new Date(now.getTime() + idleTimeoutMs);
            session.expiresAt = newExpiry > maxExpiry ? maxExpiry : newExpiry;
        }
        await this.saveActiveSessions();
    }
    /**
     * Terminate session
     */
    static async terminateSession(sessionId, reason = 'manual_termination') {
        const session = this._activeSessions.get(sessionId);
        if (!session) {
            return false;
        }
        session.isActive = false;
        session.metadata.terminationReason = reason;
        session.metadata.terminatedAt = new Date().toISOString();
        // Clear current session if it's the one being terminated
        if (this._currentSessionId === sessionId) {
            this._currentSessionId = undefined;
        }
        await this.saveActiveSessions();
        // Log termination
        await AuditLogger_1.AuditLogger.logEvent({
            eventType: AuditLogger_1.AuditEventType.AUTH_LOGOUT,
            action: 'session_terminated',
            result: 'success',
            riskLevel: AuditLogger_1.RiskLevel.LOW,
            details: {
                sessionId,
                userId: session.userId,
                reason,
                sessionDuration: Date.now() - session.createdAt.getTime(),
                activityCount: session.activityCount,
                metadata: {
                    component: 'SessionManager',
                    sessionTerminated: true
                }
            }
        });
        return true;
    }
    /**
     * Get current session
     */
    static getCurrentSession() {
        if (!this._currentSessionId) {
            return undefined;
        }
        return this._activeSessions.get(this._currentSessionId);
    }
    /**
     * Get all active sessions
     */
    static getActiveSessions() {
        return Array.from(this._activeSessions.values())
            .filter(session => session.isActive)
            .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
    }
    /**
     * Get session statistics
     */
    static getSessionStatistics() {
        const activeSessions = this.getActiveSessions();
        const now = new Date();
        const totalActivityCount = activeSessions.reduce((sum, session) => sum + session.activityCount, 0);
        const averageSessionDuration = activeSessions.length > 0 ?
            activeSessions.reduce((sum, session) => sum + (now.getTime() - session.createdAt.getTime()), 0) / activeSessions.length / (1000 * 60) : 0; // in minutes
        const highRiskSessions = activeSessions.filter(session => session.riskScore > 70).length;
        const expiringSoon = activeSessions.filter(session => (session.expiresAt.getTime() - now.getTime()) < 30 * 60 * 1000 // 30 minutes
        ).length;
        return {
            totalActiveSessions: activeSessions.length,
            averageSessionDuration: Math.round(averageSessionDuration),
            totalActivityCount,
            highRiskSessions,
            expiringSoon
        };
    }
    /**
     * Calculate session risk score
     */
    static async calculateSessionRiskScore(session) {
        let riskScore = 0;
        const now = new Date();
        // Age-based risk (older sessions are riskier)
        const sessionAge = (now.getTime() - session.createdAt.getTime()) / (1000 * 60 * 60); // hours
        const maxAge = this._config.maxSessionDuration / 60; // convert to hours
        riskScore += (sessionAge / maxAge) * 30;
        // Activity-based risk (too much or too little activity)
        const sessionDuration = (now.getTime() - session.createdAt.getTime()) / (1000 * 60); // minutes
        const activityRate = session.activityCount / Math.max(1, sessionDuration);
        if (activityRate > 2) { // More than 2 activities per minute
            riskScore += 20;
        }
        else if (activityRate < 0.1) { // Less than 1 activity per 10 minutes
            riskScore += 10;
        }
        // Service diversity risk (accessing too many services)
        if (session.services.size > 5) {
            riskScore += session.services.size * 2;
        }
        // Time-based risk (unusual hours)
        const hour = now.getHours();
        if (hour < 6 || hour > 22) { // Outside normal business hours
            riskScore += 15;
        }
        // Idle time risk
        const idleTime = (now.getTime() - session.lastActivity.getTime()) / (1000 * 60); // minutes
        const idleRiskThreshold = this._config.idleTimeout * 0.7;
        if (idleTime > idleRiskThreshold) {
            riskScore += (idleTime / idleRiskThreshold) * 10;
        }
        return Math.min(100, Math.max(0, Math.round(riskScore)));
    }
    /**
     * Start session validation loop
     */
    static startSessionValidation() {
        if (!this._config.enableSessionTracking) {
            return;
        }
        this._validationInterval = setInterval(async () => {
            try {
                // Validate all active sessions
                const sessions = Array.from(this._activeSessions.values());
                for (const session of sessions) {
                    if (session.isActive) {
                        const validation = await this.validateSession(session.sessionId);
                        if (!validation.isValid && session.sessionId !== this._currentSessionId) {
                            // Auto-terminate invalid sessions (except current one)
                            await this.terminateSession(session.sessionId, 'validation_failed');
                        }
                    }
                }
                // Clean up old inactive sessions
                this.cleanupOldSessions();
            }
            catch (error) {
                console.error('[Security] Session validation error:', error);
            }
        }, this._config.sessionValidationInterval * 60 * 1000);
    }
    /**
     * Track user activity
     */
    static trackUserActivity() {
        // Track general VS Code activity
        this._activityTimer = setInterval(async () => {
            if (this._currentSessionId) {
                await this.updateSessionActivity('vscode', 'periodic_activity_check');
            }
        }, 5 * 60 * 1000); // Every 5 minutes
        // Track specific VS Code events
        const disposables = [];
        // Document events
        disposables.push(vscode.workspace.onDidOpenTextDocument(async () => {
            await this.updateSessionActivity('vscode', 'document_opened');
        }));
        disposables.push(vscode.workspace.onDidSaveTextDocument(async () => {
            await this.updateSessionActivity('vscode', 'document_saved');
        }));
        // Window events
        disposables.push(vscode.window.onDidChangeActiveTextEditor(async () => {
            await this.updateSessionActivity('vscode', 'editor_changed');
        }));
        // Store disposables for cleanup
        this.context.subscriptions.push(...disposables);
    }
    /**
     * Clean up old sessions
     */
    static cleanupOldSessions() {
        const cutoffTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
        for (const [sessionId, session] of this._activeSessions.entries()) {
            if (!session.isActive && session.lastActivity < cutoffTime) {
                this._activeSessions.delete(sessionId);
            }
        }
        this.saveActiveSessions();
    }
    /**
     * Get current user ID
     */
    static async getCurrentUserId() {
        // Use VS Code's machine ID as user identifier
        return vscode.env.machineId.substring(0, 8);
    }
    /**
     * Get user permissions
     */
    static async getUserPermissions(userId) {
        // Default permissions - could be extended with actual permission system
        return ['read', 'write', 'execute'];
    }
    /**
     * Load configuration
     */
    static loadConfiguration() {
        const config = vscode.workspace.getConfiguration('nexadev-ai-studio.security.session');
        this._config = {
            ...this.DEFAULT_CONFIG,
            maxSessionDuration: config.get('maxSessionDuration', this.DEFAULT_CONFIG.maxSessionDuration),
            idleTimeout: config.get('idleTimeout', this.DEFAULT_CONFIG.idleTimeout),
            maxConcurrentSessions: config.get('maxConcurrentSessions', this.DEFAULT_CONFIG.maxConcurrentSessions),
            enableSessionTracking: config.get('enableSessionTracking', this.DEFAULT_CONFIG.enableSessionTracking),
            sessionValidationInterval: config.get('sessionValidationInterval', this.DEFAULT_CONFIG.sessionValidationInterval),
            requireReauth: config.get('requireReauth', this.DEFAULT_CONFIG.requireReauth),
            sessionEncryption: config.get('sessionEncryption', this.DEFAULT_CONFIG.sessionEncryption)
        };
    }
    /**
     * Save active sessions to storage
     */
    static async saveActiveSessions() {
        try {
            const sessionsData = Array.from(this._activeSessions.entries()).map(([id, session]) => [
                id,
                {
                    ...session,
                    services: Array.from(session.services),
                    createdAt: session.createdAt.toISOString(),
                    lastActivity: session.lastActivity.toISOString(),
                    expiresAt: session.expiresAt.toISOString()
                }
            ]);
            await this.context.globalState.update('active_sessions', sessionsData);
            await this.context.globalState.update('current_session_id', this._currentSessionId);
        }
        catch (error) {
            console.error('[Security] Failed to save active sessions:', error);
        }
    }
    /**
     * Load active sessions from storage
     */
    static async loadActiveSessions() {
        try {
            const sessionsData = this.context.globalState.get('active_sessions');
            const currentSessionId = this.context.globalState.get('current_session_id');
            if (sessionsData) {
                this._activeSessions.clear();
                for (const [id, sessionData] of sessionsData) {
                    const session = {
                        ...sessionData,
                        services: new Set(sessionData.services || []),
                        createdAt: new Date(sessionData.createdAt),
                        lastActivity: new Date(sessionData.lastActivity),
                        expiresAt: new Date(sessionData.expiresAt)
                    };
                    this._activeSessions.set(id, session);
                }
            }
            this._currentSessionId = currentSessionId;
        }
        catch (error) {
            console.error('[Security] Failed to load active sessions:', error);
            this._activeSessions.clear();
            this._currentSessionId = undefined;
        }
    }
    /**
     * Update configuration
     */
    static async updateConfiguration(newConfig) {
        const config = vscode.workspace.getConfiguration('nexadev-ai-studio.security.session');
        for (const [key, value] of Object.entries(newConfig)) {
            if (value !== undefined) {
                await config.update(key, value, vscode.ConfigurationTarget.Global);
            }
        }
        this.loadConfiguration();
        await AuditLogger_1.AuditLogger.logEvent({
            eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
            action: 'session_config_update',
            result: 'success',
            riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
            details: {
                updatedFields: Object.keys(newConfig),
                metadata: {
                    component: 'SessionManager',
                    configUpdate: true
                }
            }
        });
    }
    /**
     * Get current configuration
     */
    static getConfiguration() {
        return { ...this._config };
    }
    /**
     * Cleanup resources
     */
    static dispose() {
        if (this._validationInterval) {
            clearInterval(this._validationInterval);
            this._validationInterval = undefined;
        }
        if (this._activityTimer) {
            clearInterval(this._activityTimer);
            this._activityTimer = undefined;
        }
        // Terminate current session
        if (this._currentSessionId) {
            this.terminateSession(this._currentSessionId, 'extension_shutdown');
        }
        this.saveActiveSessions();
    }
}
exports.SessionManager = SessionManager;
//# sourceMappingURL=SessionManager.js.map