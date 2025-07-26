import * as vscode from 'vscode';
export declare enum AuditEventType {
    AUTH_LOGIN = "auth.login",
    AUTH_LOGOUT = "auth.logout",
    AUTH_TOKEN_REFRESH = "auth.token_refresh",
    AUTH_FAILURE = "auth.failure",
    DATA_READ = "data.read",
    DATA_SEARCH = "data.search",
    DATA_EXPORT = "data.export",
    CONFIG_UPDATE = "config.update",
    CONFIG_VIEW = "config.view",
    CONFIG_TEST = "config.test",
    SECURITY_VIOLATION = "security.violation",
    PERMISSION_DENIED = "security.permission_denied",
    SUSPICIOUS_ACTIVITY = "security.suspicious_activity",
    CREDENTIAL_ACCESS = "security.credential_access",
    TOOL_INVOCATION = "tool.invocation",
    TOOL_ERROR = "tool.error",
    SYSTEM_ERROR = "system.error",
    SYSTEM_STARTUP = "system.startup",
    SYSTEM_SHUTDOWN = "system.shutdown"
}
export declare enum RiskLevel {
    LOW = "low",
    MEDIUM = "medium",
    HIGH = "high",
    CRITICAL = "critical"
}
export interface AuditEvent {
    id: string;
    timestamp: Date;
    eventType: AuditEventType;
    userId: string;
    sessionId: string;
    service?: string;
    resource?: string;
    action: string;
    result: 'success' | 'failure' | 'denied';
    details: {
        ipAddress?: string;
        userAgent?: string;
        query?: string;
        error?: string;
        errors?: string[];
        requestId?: string;
        responseTime?: number;
        dataSize?: number;
        userId?: string;
        targetUserId?: string;
        updatedBy?: string;
        operation?: string;
        rule?: string;
        field?: string;
        severity?: string;
        configFields?: string[];
        source?: string;
        queriesInLastHour?: number;
        limit?: number;
        hasWarnings?: boolean;
        riskLevel?: string;
        metadata?: Record<string, any>;
        [key: string]: any;
    };
    riskLevel: RiskLevel;
}
export interface AuditFilters {
    eventTypes?: AuditEventType[];
    services?: string[];
    riskLevels?: RiskLevel[];
    results?: ('success' | 'failure' | 'denied')[];
    userId?: string;
}
export interface AuditSummary {
    totalEvents: number;
    eventsByType: Record<string, number>;
    eventsByService: Record<string, number>;
    eventsByRisk: Record<string, number>;
    successRate: number;
    topUsers: Array<{
        userId: string;
        count: number;
    }>;
    timeRange: {
        start: Date;
        end: Date;
    };
}
export declare class AuditLogger {
    private static readonly MAX_LOG_SIZE;
    private static readonly LOG_RETENTION_DAYS;
    private static readonly LOG_ROTATION_SIZE;
    private static _context;
    private static _currentSessionId;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Log an audit event
     */
    static logEvent(event: Partial<AuditEvent>): Promise<void>;
    /**
     * Get recent audit events
     */
    static getRecentEvents(minutes?: number, filters?: AuditFilters): Promise<AuditEvent[]>;
    /**
     * Generate audit summary for a time period
     */
    static generateSummary(startDate: Date, endDate: Date, filters?: AuditFilters): Promise<AuditSummary>;
    /**
     * Clear old log files based on retention policy
     */
    static cleanupOldLogs(): Promise<void>;
    private static writeToLog;
    private static rotateLogsIfNeeded;
    private static handleHighRiskEvent;
    private static sanitizeEvent;
    private static matchesFilters;
    private static getEventsInRange;
    private static getCurrentUserId;
    private static getLogPath;
    private static getHighRiskLogPath;
    private static getLogDirectory;
    private static ensureLogDirectory;
    private static fileExists;
}
//# sourceMappingURL=AuditLogger.d.ts.map