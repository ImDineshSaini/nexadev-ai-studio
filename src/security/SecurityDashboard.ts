import * as vscode from 'vscode';
import * as path from 'path';
import { AuditLogger, AuditSummary, AuditEventType, RiskLevel } from './AuditLogger';
import { ThreatDetectionEngine, ThreatDetectionResult, SecurityAlert, AnomalyScore } from './ThreatDetectionEngine';
import { NetworkSecurityManager } from './NetworkSecurityManager';
import { AccessControlManager } from './AccessControlManager';

export interface SecurityMetrics {
    totalEvents: number;
    criticalAlerts: number;
    activeThreats: number;
    anomalousUsers: number;
    networkSecurityScore: number;
    overallSecurityScore: number;
    lastUpdateTime: Date;
    trends: {
        eventsChange: number; // percentage change from previous period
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

export class SecurityDashboard {
    private static _panel: vscode.WebviewPanel | undefined;
    private static _context: vscode.ExtensionContext | undefined;
    private static _updateInterval: NodeJS.Timeout | undefined;
    private static _metrics: SecurityMetrics | undefined;
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this.startMetricsCollection();
    }

    /**
     * Get security overview data for external use
     */
    static async getSecurityOverview(): Promise<{metrics: SecurityMetrics, status: SecurityStatus}> {
        try {
            // Use existing metrics or create default ones
            const metrics = this._metrics || {
                totalEvents: 0,
                criticalAlerts: 0,
                activeThreats: 0,
                anomalousUsers: 0,
                networkSecurityScore: 85,
                overallSecurityScore: 78,
                lastUpdateTime: new Date(),
                trends: { eventsChange: 0, alertsChange: 0, threatsChange: 0 }
            };
            const status = await this.getSecurityStatus();
            return { metrics, status };
        } catch (error) {
            console.error('Failed to get security overview:', error);
            // Return safe fallback data
            return {
                metrics: {
                    totalEvents: 0,
                    criticalAlerts: 0,
                    activeThreats: 0,
                    anomalousUsers: 0,
                    networkSecurityScore: 0,
                    overallSecurityScore: 0,
                    lastUpdateTime: new Date(),
                    trends: { eventsChange: 0, alertsChange: 0, threatsChange: 0 }
                },
                status: {
                    status: 'critical',
                    message: 'Security systems not available',
                    components: {
                        auditLogging: 'error',
                        threatDetection: 'error',
                        networkSecurity: 'error',
                        accessControl: 'error'
                    },
                    recommendations: ['Check security system initialization']
                }
            };
        }
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('SecurityDashboard not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Show security dashboard
     */
    static async showDashboard(): Promise<void> {
        if (this._panel) {
            this._panel.reveal(vscode.ViewColumn.One);
            return;
        }
        
        this._panel = vscode.window.createWebviewPanel(
            'nexadevSecurityDashboard',
            'NexaDev Security Dashboard',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.file(path.join(this.context.extensionPath, 'media')),
                    vscode.Uri.file(path.join(this.context.extensionPath, 'out'))
                ]
            }
        );
        
        this._panel.iconPath = {
            light: vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'security-light.svg')),
            dark: vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'security-dark.svg'))
        };
        
        this._panel.onDidDispose(() => {
            this._panel = undefined;
        });
        
        // Handle messages from webview
        this._panel.webview.onDidReceiveMessage(async (message) => {
            await this.handleWebviewMessage(message);
        });
        
        // Update dashboard content
        await this.updateDashboard();
        
        // Auto-refresh every 30 seconds
        const refreshInterval = setInterval(async () => {
            if (this._panel) {
                await this.updateDashboard();
            } else {
                clearInterval(refreshInterval);
            }
        }, 30000);
    }
    
    /**
     * Update dashboard content
     */
    private static async updateDashboard(): Promise<void> {
        if (!this._panel) return;
        
        try {
            const metrics = await this.collectSecurityMetrics();
            const status = await this.getSecurityStatus();
            const alerts = ThreatDetectionEngine.getActiveAlerts();
            const recentEvents = await AuditLogger.getRecentEvents(60); // Last hour
            
            const html = this.generateDashboardHTML(metrics, status, alerts, recentEvents);
            this._panel.webview.html = html;
            
        } catch (error) {
            console.error('[Security] Failed to update dashboard:', error);
            this._panel.webview.html = this.generateErrorHTML(error);
        }
    }
    
    /**
     * Collect security metrics
     */
    static async collectSecurityMetrics(): Promise<SecurityMetrics> {
        try {
            const now = new Date();
            const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
            const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            
            // Get current metrics
            const recentEvents = await AuditLogger.getRecentEvents(60);
            const dailyEvents = await AuditLogger.getRecentEvents(24 * 60);
            const alerts = ThreatDetectionEngine.getActiveAlerts();
            const criticalAlerts = alerts.filter(a => a.severity === 'critical' && !a.autoResolved);
            
            // Calculate network security score (simplified)
            const networkScore = await this.calculateNetworkSecurityScore();
            
            // Find anomalous users (example: users with high activity)
            const userActivity = new Map<string, number>();
            recentEvents.forEach(event => {
                userActivity.set(event.userId, (userActivity.get(event.userId) || 0) + 1);
            });
            
            const avgActivity = Array.from(userActivity.values()).reduce((a, b) => a + b, 0) / userActivity.size || 0;
            const anomalousUsers = Array.from(userActivity.entries())
                .filter(([, activity]) => activity > avgActivity * 2)
                .length;
            
            // Calculate trends (compare with previous period)
            const previousMetrics = this._metrics;
            const trends = {
                eventsChange: previousMetrics ? 
                    ((recentEvents.length - (previousMetrics.totalEvents || 0)) / Math.max(1, previousMetrics.totalEvents || 1)) * 100 : 0,
                alertsChange: previousMetrics ? 
                    ((criticalAlerts.length - (previousMetrics.criticalAlerts || 0)) / Math.max(1, previousMetrics.criticalAlerts || 1)) * 100 : 0,
                threatsChange: 0 // Would be calculated based on threat detection results
            };
            
            // Calculate overall security score
            const overallScore = this.calculateOverallSecurityScore({
                eventVolumeScore: Math.max(0, 100 - Math.min(100, recentEvents.length)),
                alertScore: Math.max(0, 100 - criticalAlerts.length * 20),
                networkScore,
                anomalyScore: Math.max(0, 100 - anomalousUsers * 10)
            });
            
            const metrics: SecurityMetrics = {
                totalEvents: recentEvents.length,
                criticalAlerts: criticalAlerts.length,
                activeThreats: alerts.filter(a => !a.acknowledged && !a.autoResolved).length,
                anomalousUsers,
                networkSecurityScore: networkScore,
                overallSecurityScore: overallScore,
                lastUpdateTime: now,
                trends
            };
            
            this._metrics = metrics;
            return metrics;
            
        } catch (error) {
            console.error('[Security] Failed to collect metrics:', error);
            throw new Error(`Failed to collect security metrics: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Get security status
     */
    private static async getSecurityStatus(): Promise<SecurityStatus> {
        const components: {
            auditLogging: 'active' | 'inactive' | 'error';
            threatDetection: 'active' | 'inactive' | 'error';
            networkSecurity: 'active' | 'inactive' | 'error';
            accessControl: 'active' | 'inactive' | 'error';
        } = {
            auditLogging: 'active',
            threatDetection: 'active',
            networkSecurity: 'active',
            accessControl: 'active'
        };
        
        const recommendations: string[] = [];
        
        // Check component health
        try {
            await AuditLogger.getRecentEvents(1);
        } catch {
            components.auditLogging = 'inactive';
            recommendations.push('Audit logging system requires attention');
        }
        
        // Check for critical alerts
        const alerts = ThreatDetectionEngine.getActiveAlerts();
        const criticalAlerts = alerts.filter(a => a.severity === 'critical' && !a.autoResolved);
        
        let status: SecurityStatus['status'] = 'healthy';
        let message = 'All security systems operational';
        
        if (criticalAlerts.length > 0) {
            status = 'critical';
            message = `${criticalAlerts.length} critical security alert(s) require immediate attention`;
            recommendations.push('Review and address critical security alerts');
        } else if (alerts.length > 5) {
            status = 'warning';
            message = 'Multiple security alerts detected';
            recommendations.push('Review security alerts and take appropriate action');
        }
        
        // Add proactive recommendations
        if (recommendations.length === 0) {
            recommendations.push('Regularly review security logs and alerts');
            recommendations.push('Keep security configurations up to date');
            recommendations.push('Monitor user access patterns for anomalies');
        }
        
        return {
            status,
            message,
            components,
            recommendations
        };
    }
    
    /**
     * Calculate network security score
     */
    private static async calculateNetworkSecurityScore(): Promise<number> {
        try {
            const config = NetworkSecurityManager.getConfiguration();
            let score = 100;
            
            // Deduct points for insecure configurations
            if (!config.enableCertificatePinning) score -= 20;
            if (config.allowSelfSigned) score -= 30;
            if (!config.enableTLSValidation) score -= 25;
            if (config.minimumTLSVersion !== 'TLSv1.3') score -= 10;
            if (config.blockedDomains.length === 0) score -= 15;
            
            return Math.max(0, score);
        } catch {
            return 50; // Default score if unable to assess
        }
    }
    
    /**
     * Calculate overall security score
     */
    private static calculateOverallSecurityScore(components: {
        eventVolumeScore: number;
        alertScore: number;
        networkScore: number;
        anomalyScore: number;
    }): number {
        const weights = {
            eventVolumeScore: 0.2,
            alertScore: 0.4,
            networkScore: 0.25,
            anomalyScore: 0.15
        };
        
        return Math.round(
            components.eventVolumeScore * weights.eventVolumeScore +
            components.alertScore * weights.alertScore +
            components.networkScore * weights.networkScore +
            components.anomalyScore * weights.anomalyScore
        );
    }
    
    /**
     * Handle webview messages
     */
    private static async handleWebviewMessage(message: any): Promise<void> {
        switch (message.command) {
            case 'acknowledgeAlert':
                await ThreatDetectionEngine.acknowledgeAlert(message.alertId, message.userId);
                await this.updateDashboard();
                break;
                
            case 'refreshDashboard':
                await this.updateDashboard();
                break;
                
            case 'exportSecurityReport':
                await this.exportSecurityReport();
                break;
                
            case 'viewAuditLogs':
                await this.showAuditLogs();
                break;
                
            default:
                console.warn('[Security] Unknown webview message:', message);
        }
    }
    
    /**
     * Generate dashboard HTML
     */
    private static generateDashboardHTML(
        metrics: SecurityMetrics,
        status: SecurityStatus,
        alerts: SecurityAlert[],
        recentEvents: any[]
    ): string {
        const statusColor = status.status === 'healthy' ? '#28a745' : 
                          status.status === 'warning' ? '#ffc107' : '#dc3545';
        
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaDev Security Dashboard</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
        }
        
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        
        .title {
            font-size: 24px;
            font-weight: 600;
            margin: 0;
        }
        
        .last-update {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
        }
        
        .status-card {
            background: var(--vscode-editor-inactiveSelectionBackground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
            border-left: 4px solid ${statusColor};
        }
        
        .status-title {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 10px;
            color: ${statusColor};
        }
        
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .metric-card {
            background: var(--vscode-editor-inactiveSelectionBackground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 8px;
            padding: 20px;
            text-align: center;
        }
        
        .metric-value {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
            color: var(--vscode-textLink-foreground);
        }
        
        .metric-label {
            font-size: 14px;
            color: var(--vscode-descriptionForeground);
            margin-bottom: 5px;
        }
        
        .metric-trend {
            font-size: 12px;
            padding: 2px 6px;
            border-radius: 4px;
        }
        
        .trend-up {
            background: #dc354520;
            color: #dc3545;
        }
        
        .trend-down {
            background: #28a74520;
            color: #28a745;
        }
        
        .alerts-section {
            margin-bottom: 30px;
        }
        
        .section-title {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            padding-bottom: 8px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        
        .alert-item {
            background: var(--vscode-editor-inactiveSelectionBackground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            padding: 15px;
            margin-bottom: 10px;
            border-left: 4px solid;
        }
        
        .alert-critical {
            border-left-color: #dc3545;
        }
        
        .alert-warning {
            border-left-color: #ffc107;
        }
        
        .alert-info {
            border-left-color: #17a2b8;
        }
        
        .alert-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
        }
        
        .alert-title {
            font-weight: 600;
        }
        
        .alert-time {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
        }
        
        .alert-description {
            font-size: 14px;
            margin-bottom: 10px;
            color: var(--vscode-descriptionForeground);
        }
        
        .alert-actions {
            display: flex;
            gap: 10px;
        }
        
        .btn {
            padding: 6px 12px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 4px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            font-size: 12px;
            cursor: pointer;
            text-decoration: none;
        }
        
        .btn:hover {
            background: var(--vscode-button-hoverBackground);
        }
        
        .btn-primary {
            background: var(--vscode-textLink-foreground);
            color: white;
            border-color: var(--vscode-textLink-foreground);
        }
        
        .components-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
        }
        
        .component-status {
            display: flex;
            align-items: center;
            padding: 10px;
            background: var(--vscode-editor-inactiveSelectionBackground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
        }
        
        .status-indicator {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            margin-right: 8px;
        }
        
        .status-active {
            background: #28a745;
        }
        
        .status-inactive {
            background: #ffc107;
        }
        
        .status-error {
            background: #dc3545;
        }
        
        .recommendations {
            background: var(--vscode-editor-inactiveSelectionBackground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            padding: 15px;
        }
        
        .recommendations ul {
            margin: 0;
            padding-left: 20px;
        }
        
        .recommendations li {
            margin-bottom: 5px;
        }
        
        .actions-bar {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1 class="title">🛡️ Security Dashboard</h1>
        <div class="last-update">Last updated: ${metrics.lastUpdateTime.toLocaleString()}</div>
    </div>

    <div class="status-card">
        <div class="status-title">System Status: ${status.status.toUpperCase()}</div>
        <div>${status.message}</div>
        
        <div class="components-grid" style="margin-top: 15px;">
            ${Object.entries(status.components).map(([component, componentStatus]) => `
                <div class="component-status">
                    <div class="status-indicator status-${componentStatus}"></div>
                    <span>${component.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</span>
                </div>
            `).join('')}
        </div>
    </div>

    <div class="metrics-grid">
        <div class="metric-card">
            <div class="metric-value">${metrics.totalEvents}</div>
            <div class="metric-label">Events (Last Hour)</div>
            <div class="metric-trend ${metrics.trends.eventsChange > 0 ? 'trend-up' : 'trend-down'}">
                ${metrics.trends.eventsChange > 0 ? '↑' : '↓'} ${Math.abs(metrics.trends.eventsChange).toFixed(1)}%
            </div>
        </div>
        
        <div class="metric-card">
            <div class="metric-value">${metrics.criticalAlerts}</div>
            <div class="metric-label">Critical Alerts</div>
            <div class="metric-trend ${metrics.trends.alertsChange > 0 ? 'trend-up' : 'trend-down'}">
                ${metrics.trends.alertsChange > 0 ? '↑' : '↓'} ${Math.abs(metrics.trends.alertsChange).toFixed(1)}%
            </div>
        </div>
        
        <div class="metric-card">
            <div class="metric-value">${metrics.activeThreats}</div>
            <div class="metric-label">Active Threats</div>
        </div>
        
        <div class="metric-card">
            <div class="metric-value">${metrics.anomalousUsers}</div>
            <div class="metric-label">Anomalous Users</div>
        </div>
        
        <div class="metric-card">
            <div class="metric-value">${metrics.networkSecurityScore}</div>
            <div class="metric-label">Network Security Score</div>
        </div>
        
        <div class="metric-card">
            <div class="metric-value">${metrics.overallSecurityScore}</div>
            <div class="metric-label">Overall Security Score</div>
        </div>
    </div>

    ${alerts.length > 0 ? `
    <div class="alerts-section">
        <h2 class="section-title">🚨 Active Security Alerts</h2>
        ${alerts.slice(0, 10).map(alert => `
            <div class="alert-item alert-${alert.severity}">
                <div class="alert-header">
                    <div class="alert-title">${alert.title}</div>
                    <div class="alert-time">${alert.timestamp.toLocaleString()}</div>
                </div>
                <div class="alert-description">${alert.description}</div>
                <div class="alert-actions">
                    ${!alert.acknowledged ? `<button class="btn btn-primary" onclick="acknowledgeAlert('${alert.id}')">Acknowledge</button>` : '<span style="color: #28a745;">✓ Acknowledged</span>'}
                </div>
            </div>
        `).join('')}
    </div>
    ` : ''}

    <div class="alerts-section">
        <h2 class="section-title">💡 Security Recommendations</h2>
        <div class="recommendations">
            <ul>
                ${status.recommendations.map(rec => `<li>${rec}</li>`).join('')}
            </ul>
        </div>
    </div>

    <div class="actions-bar">
        <button class="btn" onclick="refreshDashboard()">🔄 Refresh</button>
        <button class="btn" onclick="exportSecurityReport()">📊 Export Report</button>
        <button class="btn" onclick="viewAuditLogs()">📋 View Audit Logs</button>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        function acknowledgeAlert(alertId) {
            vscode.postMessage({
                command: 'acknowledgeAlert',
                alertId: alertId
            });
        }
        
        function refreshDashboard() {
            vscode.postMessage({
                command: 'refreshDashboard'
            });
        }
        
        function exportSecurityReport() {
            vscode.postMessage({
                command: 'exportSecurityReport'
            });
        }
        
        function viewAuditLogs() {
            vscode.postMessage({
                command: 'viewAuditLogs'
            });
        }
        
        // Auto-refresh every 30 seconds
        setInterval(() => {
            refreshDashboard();
        }, 30000);
    </script>
</body>
</html>`;
    }
    
    /**
     * Generate error HTML
     */
    private static generateErrorHTML(error: any): string {
        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Dashboard Error</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 40px;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
        }
        .error-container {
            background: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
            border-radius: 8px;
            padding: 20px;
            text-align: center;
        }
        .error-title {
            font-size: 24px;
            margin-bottom: 10px;
            color: var(--vscode-errorForeground);
        }
        .error-message {
            font-size: 16px;
            margin-bottom: 20px;
        }
        .btn {
            padding: 10px 20px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: 1px solid var(--vscode-button-border);
            border-radius: 4px;
            cursor: pointer;
        }
    </style>
</head>
<body>
    <div class="error-container">
        <div class="error-title">⚠️ Dashboard Error</div>
        <div class="error-message">Failed to load security dashboard: ${error.message || 'Unknown error'}</div>
        <button class="btn" onclick="location.reload()">Retry</button>
    </div>
</body>
</html>`;
    }
    
    /**
     * Start metrics collection
     */
    private static startMetricsCollection(): void {
        // Update metrics every 5 minutes
        this._updateInterval = setInterval(async () => {
            try {
                await this.collectSecurityMetrics();
                
                if (this._panel) {
                    await this.updateDashboard();
                }
            } catch (error) {
                console.error('[Security] Metrics collection error:', error);
            }
        }, 5 * 60 * 1000); // 5 minutes
    }
    
    /**
     * Export security report
     */
    private static async exportSecurityReport(): Promise<void> {
        try {
            const metrics = await this.collectSecurityMetrics();
            const status = await this.getSecurityStatus();
            const alerts = ThreatDetectionEngine.getActiveAlerts();
            
            const report = {
                generatedAt: new Date().toISOString(),
                metrics,
                status,
                alerts: alerts.map(alert => ({
                    ...alert,
                    timestamp: alert.timestamp.toISOString()
                }))
            };
            
            const reportJson = JSON.stringify(report, null, 2);
            
            const saveUri = await vscode.window.showSaveDialog({
                defaultUri: vscode.Uri.file(`security-report-${Date.now()}.json`),
                filters: {
                    'JSON': ['json']
                }
            });
            
            if (saveUri) {
                await vscode.workspace.fs.writeFile(saveUri, Buffer.from(reportJson, 'utf8'));
                vscode.window.showInformationMessage('Security report exported successfully');
            }
            
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to export security report: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Show audit logs
     */
    private static async showAuditLogs(): Promise<void> {
        try {
            const events = await AuditLogger.getRecentEvents(24 * 60); // Last 24 hours
            
            const document = await vscode.workspace.openTextDocument({
                content: events.map(event => 
                    `[${event.timestamp.toISOString()}] ${event.eventType} - ${event.action} (${event.result}) - ${event.userId}`
                ).join('\n'),
                language: 'log'
            });
            
            await vscode.window.showTextDocument(document);
            
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to load audit logs: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Get current metrics
     */
    static getCurrentMetrics(): SecurityMetrics | undefined {
        return this._metrics;
    }
    
    /**
     * Cleanup resources
     */
    static dispose(): void {
        if (this._updateInterval) {
            clearInterval(this._updateInterval);
            this._updateInterval = undefined;
        }
        
        if (this._panel) {
            this._panel.dispose();
            this._panel = undefined;
        }
    }
}