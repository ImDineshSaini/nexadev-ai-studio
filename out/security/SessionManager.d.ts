import * as vscode from 'vscode';
import { RiskLevel } from './AuditLogger';
export interface SessionConfig {
    maxSessionDuration: number;
    idleTimeout: number;
    maxConcurrentSessions: number;
    enableSessionTracking: boolean;
    sessionValidationInterval: number;
    requireReauth: boolean;
    sessionEncryption: boolean;
}
export interface SessionInfo {
    sessionId: string;
    userId: string;
    createdAt: Date;
    lastActivity: Date;
    expiresAt: Date;
    isActive: boolean;
    ipAddress?: string;
    userAgent?: string;
    activityCount: number;
    services: Set<string>;
    permissions: string[];
    riskScore: number;
    metadata: Record<string, any>;
}
export interface SessionValidationResult {
    isValid: boolean;
    reason?: string;
    requiresReauth: boolean;
    riskLevel: RiskLevel;
    recommendations: string[];
}
export declare class SessionManager {
    private static readonly DEFAULT_CONFIG;
    private static _config;
    private static _context;
    private static _activeSessions;
    private static _currentSessionId;
    private static _validationInterval;
    private static _activityTimer;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Create a new session
     */
    static createSession(userId?: string): Promise<string>;
    /**
     * Validate session
     */
    static validateSession(sessionId?: string): Promise<SessionValidationResult>;
    /**
     * Update session activity
     */
    static updateSessionActivity(service?: string, operation?: string, sessionId?: string): Promise<void>;
    /**
     * Terminate session
     */
    static terminateSession(sessionId: string, reason?: string): Promise<boolean>;
    /**
     * Get current session
     */
    static getCurrentSession(): SessionInfo | undefined;
    /**
     * Get all active sessions
     */
    static getActiveSessions(): SessionInfo[];
    /**
     * Get session statistics
     */
    static getSessionStatistics(): {
        totalActiveSessions: number;
        averageSessionDuration: number;
        totalActivityCount: number;
        highRiskSessions: number;
        expiringSoon: number;
    };
    /**
     * Calculate session risk score
     */
    private static calculateSessionRiskScore;
    /**
     * Start session validation loop
     */
    private static startSessionValidation;
    /**
     * Track user activity
     */
    private static trackUserActivity;
    /**
     * Clean up old sessions
     */
    private static cleanupOldSessions;
    /**
     * Get current user ID
     */
    private static getCurrentUserId;
    /**
     * Get user permissions
     */
    private static getUserPermissions;
    /**
     * Load configuration
     */
    private static loadConfiguration;
    /**
     * Save active sessions to storage
     */
    private static saveActiveSessions;
    /**
     * Load active sessions from storage
     */
    private static loadActiveSessions;
    /**
     * Update configuration
     */
    static updateConfiguration(newConfig: Partial<SessionConfig>): Promise<void>;
    /**
     * Get current configuration
     */
    static getConfiguration(): SessionConfig;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=SessionManager.d.ts.map