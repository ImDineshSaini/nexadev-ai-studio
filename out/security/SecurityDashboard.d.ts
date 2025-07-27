import * as vscode from 'vscode';
export interface SecurityMetrics {
    totalEvents: number;
    criticalAlerts: number;
    activeThreats: number;
    anomalousUsers: number;
    networkSecurityScore: number;
    overallSecurityScore: number;
    lastUpdateTime: Date;
    trends: {
        eventsChange: number;
        alertsChange: number;
        threatsChange: number;
    };
}
export interface SecurityStatus {
    status: 'healthy' | 'warning' | 'critical';
    message: string;
    components: {
        auditLogging: 'active' | 'inactive' | 'error';
        threatDetection: 'active' | 'inactive' | 'error';
        networkSecurity: 'active' | 'inactive' | 'error';
        accessControl: 'active' | 'inactive' | 'error';
    };
    recommendations: string[];
}
export declare class SecurityDashboard {
    private static _panel;
    private static _context;
    private static _updateInterval;
    private static _metrics;
    static initialize(context: vscode.ExtensionContext): void;
    /**
     * Get security overview data for external use
     */
    static getSecurityOverview(): Promise<{
        metrics: SecurityMetrics;
        status: SecurityStatus;
    }>;
    private static get context();
    /**
     * Show security dashboard
     */
    static showDashboard(): Promise<void>;
    /**
     * Update dashboard content
     */
    private static updateDashboard;
    /**
     * Collect security metrics
     */
    static collectSecurityMetrics(): Promise<SecurityMetrics>;
    /**
     * Get security status
     */
    private static getSecurityStatus;
    /**
     * Calculate network security score
     */
    private static calculateNetworkSecurityScore;
    /**
     * Calculate overall security score
     */
    private static calculateOverallSecurityScore;
    /**
     * Handle webview messages
     */
    private static handleWebviewMessage;
    /**
     * Generate dashboard HTML
     */
    private static generateDashboardHTML;
    /**
     * Generate error HTML
     */
    private static generateErrorHTML;
    /**
     * Start metrics collection
     */
    private static startMetricsCollection;
    /**
     * Export security report
     */
    private static exportSecurityReport;
    /**
     * Show audit logs
     */
    private static showAuditLogs;
    /**
     * Get current metrics
     */
    static getCurrentMetrics(): SecurityMetrics | undefined;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=SecurityDashboard.d.ts.map