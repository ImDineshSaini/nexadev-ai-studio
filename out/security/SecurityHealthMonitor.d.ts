import * as vscode from 'vscode';
export interface HealthCheck {
    id: string;
    name: string;
    description: string;
    category: 'critical' | 'important' | 'optional';
    enabled: boolean;
    interval: number;
    timeout: number;
    lastRun?: Date;
    lastResult?: HealthCheckResult;
    consecutiveFailures: number;
    maxFailures: number;
}
export interface HealthCheckResult {
    checkId: string;
    timestamp: Date;
    status: 'healthy' | 'warning' | 'critical' | 'error';
    score: number;
    message: string;
    details: Record<string, any>;
    metrics?: Record<string, number>;
    recommendations: string[];
    duration: number;
}
export interface SystemHealthStatus {
    overallStatus: 'healthy' | 'warning' | 'critical';
    overallScore: number;
    lastUpdated: Date;
    categories: {
        authentication: HealthCheckResult[];
        network: HealthCheckResult[];
        session: HealthCheckResult[];
        audit: HealthCheckResult[];
        threat: HealthCheckResult[];
        configuration: HealthCheckResult[];
    };
    criticalIssues: string[];
    recommendations: string[];
    trends: {
        scoreHistory: Array<{
            timestamp: Date;
            score: number;
        }>;
        issueCount: number;
        improvementSuggestions: string[];
    };
}
export declare class SecurityHealthMonitor {
    private static readonly HEALTH_CHECKS;
    private static _context;
    private static _healthChecks;
    private static _monitoringInterval;
    private static _currentStatus;
    private static _scoreHistory;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Get current system health status
     */
    static getSystemHealthStatus(): Promise<SystemHealthStatus>;
    /**
     * Run specific health check
     */
    static runHealthCheck(checkId: string): Promise<HealthCheckResult>;
    /**
     * Check credential rotation status
     */
    private static checkCredentialRotation;
    /**
     * Check authentication failures
     */
    private static checkAuthFailures;
    /**
     * Check TLS validation
     */
    private static checkTLSValidation;
    /**
     * Check network connectivity
     */
    private static checkNetworkConnectivity;
    /**
     * Check session health
     */
    private static checkSessionHealth;
    /**
     * Check session limits
     */
    private static checkSessionLimits;
    /**
     * Check audit log health
     */
    private static checkAuditLogHealth;
    /**
     * Check log rotation
     */
    private static checkLogRotation;
    /**
     * Check threat detection engine
     */
    private static checkThreatDetectionEngine;
    /**
     * Check active threats
     */
    private static checkActiveThreats;
    /**
     * Check security configuration
     */
    private static checkSecurityConfiguration;
    /**
     * Check permission model
     */
    private static checkPermissionModel;
    /**
     * Run all health checks
     */
    private static runAllHealthChecks;
    /**
     * Calculate system health from check results
     */
    private static calculateSystemHealth;
    /**
     * Generate improvement suggestions
     */
    private static generateImprovementSuggestions;
    /**
     * Initialize health checks
     */
    private static initializeHealthChecks;
    /**
     * Start health monitoring
     */
    private static startHealthMonitoring;
    /**
     * Save health history
     */
    private static saveHealthHistory;
    /**
     * Load health history
     */
    private static loadHealthHistory;
    /**
     * Get current status (cached)
     */
    static getCurrentStatus(): SystemHealthStatus | undefined;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=SecurityHealthMonitor.d.ts.map