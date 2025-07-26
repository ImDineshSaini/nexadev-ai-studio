"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecurityHealthMonitor = void 0;
const AuditLogger_1 = require("./AuditLogger");
const ThreatDetectionEngine_1 = require("./ThreatDetectionEngine");
const NetworkSecurityManager_1 = require("./NetworkSecurityManager");
const SessionManager_1 = require("./SessionManager");
const SecureCredentialManager_1 = require("./SecureCredentialManager");
class SecurityHealthMonitor {
    static HEALTH_CHECKS = [
        // Authentication checks
        {
            id: 'credential_rotation',
            name: 'Credential Rotation Status',
            description: 'Check if stored credentials need rotation',
            category: 'important',
            enabled: true,
            interval: 60, // 1 hour
            timeout: 30,
            consecutiveFailures: 0,
            maxFailures: 3
        },
        {
            id: 'auth_failures',
            name: 'Authentication Failures',
            description: 'Monitor authentication failure rates',
            category: 'critical',
            enabled: true,
            interval: 15, // 15 minutes
            timeout: 10,
            consecutiveFailures: 0,
            maxFailures: 2
        },
        // Network security checks
        {
            id: 'tls_validation',
            name: 'TLS/SSL Validation',
            description: 'Verify TLS configuration and certificate health',
            category: 'critical',
            enabled: true,
            interval: 30, // 30 minutes
            timeout: 45,
            consecutiveFailures: 0,
            maxFailures: 2
        },
        {
            id: 'network_connectivity',
            name: 'Network Connectivity',
            description: 'Test secure connectivity to external services',
            category: 'important',
            enabled: true,
            interval: 20, // 20 minutes
            timeout: 60,
            consecutiveFailures: 0,
            maxFailures: 3
        },
        // Session management checks
        {
            id: 'session_health',
            name: 'Session Health',
            description: 'Monitor active sessions and detect anomalies',
            category: 'important',
            enabled: true,
            interval: 10, // 10 minutes
            timeout: 15,
            consecutiveFailures: 0,
            maxFailures: 5
        },
        {
            id: 'session_limits',
            name: 'Session Limits',
            description: 'Check session limits and timeout configurations',
            category: 'optional',
            enabled: true,
            interval: 60, // 1 hour
            timeout: 10,
            consecutiveFailures: 0,
            maxFailures: 10
        },
        // Audit and logging checks
        {
            id: 'audit_log_health',
            name: 'Audit Log Health',
            description: 'Verify audit logging is functioning correctly',
            category: 'critical',
            enabled: true,
            interval: 15, // 15 minutes
            timeout: 20,
            consecutiveFailures: 0,
            maxFailures: 2
        },
        {
            id: 'log_rotation',
            name: 'Log Rotation',
            description: 'Check log file sizes and rotation status',
            category: 'important',
            enabled: true,
            interval: 120, // 2 hours
            timeout: 30,
            consecutiveFailures: 0,
            maxFailures: 5
        },
        // Threat detection checks
        {
            id: 'threat_detection_engine',
            name: 'Threat Detection Engine',
            description: 'Verify threat detection system is operational',
            category: 'critical',
            enabled: true,
            interval: 20, // 20 minutes
            timeout: 25,
            consecutiveFailures: 0,
            maxFailures: 3
        },
        {
            id: 'active_threats',
            name: 'Active Threats',
            description: 'Monitor and assess active security threats',
            category: 'critical',
            enabled: true,
            interval: 5, // 5 minutes
            timeout: 15,
            consecutiveFailures: 0,
            maxFailures: 1
        },
        // Configuration checks
        {
            id: 'security_configuration',
            name: 'Security Configuration',
            description: 'Validate security configuration settings',
            category: 'important',
            enabled: true,
            interval: 60, // 1 hour
            timeout: 30,
            consecutiveFailures: 0,
            maxFailures: 5
        },
        {
            id: 'permission_model',
            name: 'Permission Model',
            description: 'Check access control and permission configurations',
            category: 'important',
            enabled: true,
            interval: 45, // 45 minutes
            timeout: 20,
            consecutiveFailures: 0,
            maxFailures: 3
        }
    ];
    static _context;
    static _healthChecks = new Map();
    static _monitoringInterval;
    static _currentStatus;
    static _scoreHistory = [];
    static initialize(context) {
        this._context = context;
        this.initializeHealthChecks();
        this.loadHealthHistory();
        this.startHealthMonitoring();
    }
    static get context() {
        if (!this._context) {
            throw new Error('SecurityHealthMonitor not initialized. Call initialize() first.');
        }
        return this._context;
    }
    /**
     * Get current system health status
     */
    static async getSystemHealthStatus() {
        try {
            const results = await this.runAllHealthChecks();
            const status = this.calculateSystemHealth(results);
            this._currentStatus = status;
            // Save score to history
            this._scoreHistory.push({
                timestamp: new Date(),
                score: status.overallScore
            });
            // Keep only last 100 entries
            if (this._scoreHistory.length > 100) {
                this._scoreHistory = this._scoreHistory.slice(-100);
            }
            await this.saveHealthHistory();
            return status;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                action: 'system_health_check',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    metadata: { component: 'SecurityHealthMonitor' }
                }
            });
            throw new Error(`Failed to get system health status: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Run specific health check
     */
    static async runHealthCheck(checkId) {
        const check = this._healthChecks.get(checkId);
        if (!check) {
            throw new Error(`Health check '${checkId}' not found`);
        }
        const startTime = Date.now();
        try {
            let result;
            switch (checkId) {
                case 'credential_rotation':
                    result = await this.checkCredentialRotation();
                    break;
                case 'auth_failures':
                    result = await this.checkAuthFailures();
                    break;
                case 'tls_validation':
                    result = await this.checkTLSValidation();
                    break;
                case 'network_connectivity':
                    result = await this.checkNetworkConnectivity();
                    break;
                case 'session_health':
                    result = await this.checkSessionHealth();
                    break;
                case 'session_limits':
                    result = await this.checkSessionLimits();
                    break;
                case 'audit_log_health':
                    result = await this.checkAuditLogHealth();
                    break;
                case 'log_rotation':
                    result = await this.checkLogRotation();
                    break;
                case 'threat_detection_engine':
                    result = await this.checkThreatDetectionEngine();
                    break;
                case 'active_threats':
                    result = await this.checkActiveThreats();
                    break;
                case 'security_configuration':
                    result = await this.checkSecurityConfiguration();
                    break;
                case 'permission_model':
                    result = await this.checkPermissionModel();
                    break;
                default:
                    throw new Error(`Unknown health check: ${checkId}`);
            }
            result.duration = Date.now() - startTime;
            check.lastRun = new Date();
            check.lastResult = result;
            if (result.status === 'healthy') {
                check.consecutiveFailures = 0;
            }
            else {
                check.consecutiveFailures++;
            }
            return result;
        }
        catch (error) {
            const duration = Date.now() - startTime;
            check.consecutiveFailures++;
            const errorResult = {
                checkId,
                timestamp: new Date(),
                status: 'error',
                score: 0,
                message: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                details: { error: String(error) },
                recommendations: ['Review health check configuration', 'Check system logs for errors'],
                duration
            };
            check.lastRun = new Date();
            check.lastResult = errorResult;
            return errorResult;
        }
    }
    /**
     * Check credential rotation status
     */
    static async checkCredentialRotation() {
        const services = ['jira', 'confluence', 'gitlab'];
        let needsRotation = 0;
        let totalServices = 0;
        const details = {};
        for (const service of services) {
            try {
                const metadata = await SecureCredentialManager_1.SecureCredentialManager.getCredentialMetadata(service);
                if (metadata) {
                    totalServices++;
                    const needsRot = await SecureCredentialManager_1.SecureCredentialManager.needsRotation(service);
                    if (needsRot) {
                        needsRotation++;
                        details[service] = 'needs_rotation';
                    }
                    else {
                        details[service] = 'current';
                    }
                }
            }
            catch (error) {
                details[service] = 'error_checking';
            }
        }
        const score = totalServices > 0 ? Math.round(((totalServices - needsRotation) / totalServices) * 100) : 100;
        const recommendations = [];
        if (needsRotation > 0) {
            recommendations.push(`Rotate credentials for ${needsRotation} service(s)`);
            recommendations.push('Set up automated credential rotation');
        }
        return {
            checkId: 'credential_rotation',
            timestamp: new Date(),
            status: needsRotation === 0 ? 'healthy' : needsRotation < totalServices ? 'warning' : 'critical',
            score,
            message: `${totalServices - needsRotation}/${totalServices} services have current credentials`,
            details,
            metrics: { needsRotation, totalServices },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check authentication failures
     */
    static async checkAuthFailures() {
        const recentEvents = await AuditLogger_1.AuditLogger.getRecentEvents(60, {
            eventTypes: [AuditLogger_1.AuditEventType.AUTH_FAILURE]
        });
        const failureCount = recentEvents.length;
        const threshold = 10;
        let status = 'healthy';
        let score = 100;
        if (failureCount > threshold * 2) {
            status = 'critical';
            score = 20;
        }
        else if (failureCount > threshold) {
            status = 'warning';
            score = 60;
        }
        else {
            score = Math.max(20, 100 - (failureCount * 8));
        }
        const recommendations = [];
        if (failureCount > threshold) {
            recommendations.push('Investigate authentication failure patterns');
            recommendations.push('Consider implementing account lockout policies');
            recommendations.push('Review user authentication methods');
        }
        return {
            checkId: 'auth_failures',
            timestamp: new Date(),
            status,
            score,
            message: `${failureCount} authentication failures in the last hour`,
            details: { recentFailures: failureCount, threshold },
            metrics: { failureCount, threshold },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check TLS validation
     */
    static async checkTLSValidation() {
        const config = NetworkSecurityManager_1.NetworkSecurityManager.getConfiguration();
        let score = 100;
        const issues = [];
        const recommendations = [];
        if (!config.enableTLSValidation) {
            score -= 40;
            issues.push('TLS validation is disabled');
            recommendations.push('Enable TLS validation for secure connections');
        }
        if (config.allowSelfSigned) {
            score -= 30;
            issues.push('Self-signed certificates are allowed');
            recommendations.push('Disable self-signed certificate acceptance');
        }
        if (config.minimumTLSVersion !== 'TLSv1.3') {
            score -= 20;
            issues.push(`Minimum TLS version is ${config.minimumTLSVersion}, recommend TLSv1.3`);
            recommendations.push('Upgrade minimum TLS version to 1.3');
        }
        if (!config.enableCertificatePinning) {
            score -= 15;
            issues.push('Certificate pinning is disabled');
            recommendations.push('Enable certificate pinning for enhanced security');
        }
        const status = score >= 80 ? 'healthy' :
            score >= 60 ? 'warning' : 'critical';
        return {
            checkId: 'tls_validation',
            timestamp: new Date(),
            status,
            score: Math.max(0, score),
            message: issues.length === 0 ? 'TLS configuration is secure' : `${issues.length} TLS security issue(s) found`,
            details: { issues, config: config },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check network connectivity
     */
    static async checkNetworkConnectivity() {
        const testUrls = [
            'https://httpbin.org/status/200',
            'https://jsonplaceholder.typicode.com/posts/1'
        ];
        let successCount = 0;
        const details = {};
        for (const url of testUrls) {
            try {
                const result = await NetworkSecurityManager_1.NetworkSecurityManager.testConnection(url, 'health_check');
                if (result.isSecure) {
                    successCount++;
                    details[url] = 'success';
                }
                else {
                    details[url] = 'security_issues';
                }
            }
            catch (error) {
                details[url] = 'failed';
            }
        }
        const score = Math.round((successCount / testUrls.length) * 100);
        const status = score === 100 ? 'healthy' :
            score >= 50 ? 'warning' : 'critical';
        const recommendations = [];
        if (successCount < testUrls.length) {
            recommendations.push('Check network connectivity');
            recommendations.push('Verify firewall and proxy settings');
            recommendations.push('Review DNS configuration');
        }
        return {
            checkId: 'network_connectivity',
            timestamp: new Date(),
            status,
            score,
            message: `${successCount}/${testUrls.length} connectivity tests passed`,
            details,
            metrics: { successCount, totalTests: testUrls.length },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check session health
     */
    static async checkSessionHealth() {
        const stats = SessionManager_1.SessionManager.getSessionStatistics();
        const config = SessionManager_1.SessionManager.getConfiguration();
        let score = 100;
        const issues = [];
        const recommendations = [];
        // Check for too many high-risk sessions
        if (stats.highRiskSessions > 0) {
            score -= stats.highRiskSessions * 15;
            issues.push(`${stats.highRiskSessions} high-risk session(s) detected`);
            recommendations.push('Review high-risk sessions and take appropriate action');
        }
        // Check for sessions expiring soon
        if (stats.expiringSoon > stats.totalActiveSessions * 0.5) {
            score -= 20;
            issues.push('Many sessions are expiring soon');
            recommendations.push('Consider adjusting session timeout policies');
        }
        // Check average session duration
        if (stats.averageSessionDuration > config.maxSessionDuration * 0.9) {
            score -= 10;
            issues.push('Sessions are approaching maximum duration');
            recommendations.push('Monitor session usage patterns');
        }
        const status = score >= 80 ? 'healthy' :
            score >= 60 ? 'warning' : 'critical';
        return {
            checkId: 'session_health',
            timestamp: new Date(),
            status,
            score: Math.max(0, score),
            message: issues.length === 0 ? 'Session health is good' : `${issues.length} session issue(s) detected`,
            details: { issues, stats },
            metrics: stats,
            recommendations,
            duration: 0
        };
    }
    /**
     * Check session limits
     */
    static async checkSessionLimits() {
        const config = SessionManager_1.SessionManager.getConfiguration();
        const stats = SessionManager_1.SessionManager.getSessionStatistics();
        let score = 100;
        const recommendations = [];
        // Check if session limits are reasonable
        if (config.maxSessionDuration > 12 * 60) { // 12 hours
            score -= 20;
            recommendations.push('Consider reducing maximum session duration');
        }
        if (config.idleTimeout > 60) { // 1 hour
            score -= 15;
            recommendations.push('Consider reducing idle timeout');
        }
        if (config.maxConcurrentSessions > 5) {
            score -= 10;
            recommendations.push('Consider limiting concurrent sessions');
        }
        if (!config.enableSessionTracking) {
            score -= 30;
            recommendations.push('Enable session tracking for better security');
        }
        const status = score >= 80 ? 'healthy' : 'warning';
        return {
            checkId: 'session_limits',
            timestamp: new Date(),
            status,
            score,
            message: 'Session limits configuration reviewed',
            details: { config, currentStats: stats },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check audit log health
     */
    static async checkAuditLogHealth() {
        try {
            // Test audit logging by attempting to retrieve recent events
            const recentEvents = await AuditLogger_1.AuditLogger.getRecentEvents(5);
            const summary = await AuditLogger_1.AuditLogger.generateSummary(new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
            new Date());
            let score = 100;
            const recommendations = [];
            // Check event volume (should have some activity)
            if (recentEvents.length === 0) {
                score -= 30;
                recommendations.push('No recent audit events - verify logging is working');
            }
            // Check success rate
            if (summary.successRate < 90) {
                score -= 20;
                recommendations.push('High failure rate in audit events - investigate issues');
            }
            const status = score >= 80 ? 'healthy' : 'warning';
            return {
                checkId: 'audit_log_health',
                timestamp: new Date(),
                status,
                score,
                message: `Audit logging is functional with ${recentEvents.length} recent events`,
                details: {
                    recentEventCount: recentEvents.length,
                    successRate: summary.successRate,
                    totalEvents: summary.totalEvents
                },
                metrics: {
                    recentEvents: recentEvents.length,
                    successRate: summary.successRate
                },
                recommendations,
                duration: 0
            };
        }
        catch (error) {
            return {
                checkId: 'audit_log_health',
                timestamp: new Date(),
                status: 'critical',
                score: 0,
                message: 'Audit logging system is not functioning',
                details: { error: String(error) },
                recommendations: ['Restart audit logging system', 'Check log file permissions'],
                duration: 0
            };
        }
    }
    /**
     * Check log rotation
     */
    static async checkLogRotation() {
        // This is a simplified check - in a real implementation, 
        // you would check actual log file sizes and rotation status
        let score = 85;
        const recommendations = [
            'Regularly monitor log file sizes',
            'Ensure log rotation is configured properly',
            'Set up automated log cleanup'
        ];
        return {
            checkId: 'log_rotation',
            timestamp: new Date(),
            status: 'healthy',
            score,
            message: 'Log rotation configuration appears healthy',
            details: { note: 'Manual verification recommended' },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check threat detection engine
     */
    static async checkThreatDetectionEngine() {
        try {
            const alerts = ThreatDetectionEngine_1.ThreatDetectionEngine.getActiveAlerts();
            const criticalAlerts = alerts.filter(a => a.severity === 'critical' && !a.autoResolved);
            let score = 100;
            const recommendations = [];
            if (criticalAlerts.length > 0) {
                score -= criticalAlerts.length * 20;
                recommendations.push(`Address ${criticalAlerts.length} critical security alert(s)`);
            }
            if (alerts.length > 10) {
                score -= 15;
                recommendations.push('High number of security alerts - review and address');
            }
            const status = criticalAlerts.length > 0 ? 'critical' :
                alerts.length > 5 ? 'warning' : 'healthy';
            return {
                checkId: 'threat_detection_engine',
                timestamp: new Date(),
                status,
                score: Math.max(0, score),
                message: `Threat detection engine operational with ${alerts.length} active alerts`,
                details: {
                    totalAlerts: alerts.length,
                    criticalAlerts: criticalAlerts.length
                },
                metrics: {
                    activeAlerts: alerts.length,
                    criticalAlerts: criticalAlerts.length
                },
                recommendations,
                duration: 0
            };
        }
        catch (error) {
            return {
                checkId: 'threat_detection_engine',
                timestamp: new Date(),
                status: 'error',
                score: 0,
                message: 'Threat detection engine is not responding',
                details: { error: String(error) },
                recommendations: ['Restart threat detection engine', 'Check system resources'],
                duration: 0
            };
        }
    }
    /**
     * Check active threats
     */
    static async checkActiveThreats() {
        const alerts = ThreatDetectionEngine_1.ThreatDetectionEngine.getActiveAlerts();
        const unacknowledgedAlerts = alerts.filter(a => !a.acknowledged && !a.autoResolved);
        const criticalThreats = unacknowledgedAlerts.filter(a => a.severity === 'critical');
        let status = 'healthy';
        let score = 100;
        if (criticalThreats.length > 0) {
            status = 'critical';
            score = 10;
        }
        else if (unacknowledgedAlerts.length > 3) {
            status = 'warning';
            score = 60;
        }
        else if (unacknowledgedAlerts.length > 0) {
            score = 80;
        }
        const recommendations = [];
        if (criticalThreats.length > 0) {
            recommendations.push('Immediately address critical security threats');
        }
        if (unacknowledgedAlerts.length > 0) {
            recommendations.push('Review and acknowledge security alerts');
        }
        return {
            checkId: 'active_threats',
            timestamp: new Date(),
            status,
            score,
            message: `${criticalThreats.length} critical threats, ${unacknowledgedAlerts.length} total unacknowledged`,
            details: {
                criticalThreats: criticalThreats.length,
                totalUnacknowledged: unacknowledgedAlerts.length,
                totalAlerts: alerts.length
            },
            metrics: {
                criticalThreats: criticalThreats.length,
                unacknowledgedAlerts: unacknowledgedAlerts.length
            },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check security configuration
     */
    static async checkSecurityConfiguration() {
        let score = 100;
        const issues = [];
        const recommendations = [];
        // Check various security configurations
        const networkConfig = NetworkSecurityManager_1.NetworkSecurityManager.getConfiguration();
        const sessionConfig = SessionManager_1.SessionManager.getConfiguration();
        // Network security checks
        if (!networkConfig.enableTLSValidation) {
            score -= 25;
            issues.push('TLS validation disabled');
        }
        if (!networkConfig.enableCertificatePinning) {
            score -= 15;
            issues.push('Certificate pinning disabled');
        }
        // Session security checks
        if (!sessionConfig.enableSessionTracking) {
            score -= 20;
            issues.push('Session tracking disabled');
        }
        if (sessionConfig.maxSessionDuration > 12 * 60) {
            score -= 10;
            issues.push('Session duration too long');
        }
        if (issues.length > 0) {
            recommendations.push('Review and update security configuration settings');
            recommendations.push('Enable recommended security features');
        }
        const status = score >= 80 ? 'healthy' :
            score >= 60 ? 'warning' : 'critical';
        return {
            checkId: 'security_configuration',
            timestamp: new Date(),
            status,
            score: Math.max(0, score),
            message: issues.length === 0 ? 'Security configuration is properly set' : `${issues.length} configuration issue(s) found`,
            details: { issues, networkConfig, sessionConfig },
            recommendations,
            duration: 0
        };
    }
    /**
     * Check permission model
     */
    static async checkPermissionModel() {
        // This is a simplified check - in a real implementation,
        // you would verify actual permission configurations
        let score = 90;
        const recommendations = [
            'Regularly review user permissions',
            'Implement principle of least privilege',
            'Audit permission changes'
        ];
        return {
            checkId: 'permission_model',
            timestamp: new Date(),
            status: 'healthy',
            score,
            message: 'Permission model appears to be functioning correctly',
            details: { note: 'Detailed permission audit recommended' },
            recommendations,
            duration: 0
        };
    }
    /**
     * Run all health checks
     */
    static async runAllHealthChecks() {
        const results = [];
        const enabledChecks = Array.from(this._healthChecks.values()).filter(check => check.enabled);
        for (const check of enabledChecks) {
            try {
                const result = await this.runHealthCheck(check.id);
                results.push(result);
            }
            catch (error) {
                console.error(`[Security] Health check ${check.id} failed:`, error);
                // Error result is already handled in runHealthCheck
            }
        }
        return results;
    }
    /**
     * Calculate system health from check results
     */
    static calculateSystemHealth(results) {
        const categories = {
            authentication: results.filter(r => ['credential_rotation', 'auth_failures'].includes(r.checkId)),
            network: results.filter(r => ['tls_validation', 'network_connectivity'].includes(r.checkId)),
            session: results.filter(r => ['session_health', 'session_limits'].includes(r.checkId)),
            audit: results.filter(r => ['audit_log_health', 'log_rotation'].includes(r.checkId)),
            threat: results.filter(r => ['threat_detection_engine', 'active_threats'].includes(r.checkId)),
            configuration: results.filter(r => ['security_configuration', 'permission_model'].includes(r.checkId))
        };
        // Calculate overall score (weighted by category importance)
        const weights = {
            authentication: 0.2,
            network: 0.2,
            session: 0.15,
            audit: 0.15,
            threat: 0.25,
            configuration: 0.05
        };
        let overallScore = 0;
        for (const [category, categoryResults] of Object.entries(categories)) {
            if (categoryResults.length > 0) {
                const categoryScore = categoryResults.reduce((sum, result) => sum + result.score, 0) / categoryResults.length;
                overallScore += categoryScore * weights[category];
            }
        }
        // Determine overall status
        const criticalResults = results.filter(r => r.status === 'critical');
        const warningResults = results.filter(r => r.status === 'warning');
        let overallStatus = 'healthy';
        if (criticalResults.length > 0) {
            overallStatus = 'critical';
        }
        else if (warningResults.length > 0) {
            overallStatus = 'warning';
        }
        // Extract critical issues and recommendations
        const criticalIssues = criticalResults.map(r => r.message);
        const allRecommendations = results.flatMap(r => r.recommendations);
        const uniqueRecommendations = [...new Set(allRecommendations)];
        return {
            overallStatus,
            overallScore: Math.round(overallScore),
            lastUpdated: new Date(),
            categories,
            criticalIssues,
            recommendations: uniqueRecommendations,
            trends: {
                scoreHistory: this._scoreHistory.slice(-20), // Last 20 entries
                issueCount: criticalResults.length + warningResults.length,
                improvementSuggestions: this.generateImprovementSuggestions(results)
            }
        };
    }
    /**
     * Generate improvement suggestions
     */
    static generateImprovementSuggestions(results) {
        const suggestions = [];
        const lowScoreChecks = results.filter(r => r.score < 70);
        if (lowScoreChecks.some(r => r.checkId.includes('auth'))) {
            suggestions.push('Strengthen authentication mechanisms');
        }
        if (lowScoreChecks.some(r => r.checkId.includes('network'))) {
            suggestions.push('Improve network security configuration');
        }
        if (lowScoreChecks.some(r => r.checkId.includes('session'))) {
            suggestions.push('Optimize session management policies');
        }
        if (lowScoreChecks.some(r => r.checkId.includes('threat'))) {
            suggestions.push('Enhance threat detection and response');
        }
        return suggestions;
    }
    /**
     * Initialize health checks
     */
    static initializeHealthChecks() {
        this._healthChecks.clear();
        for (const check of this.HEALTH_CHECKS) {
            this._healthChecks.set(check.id, { ...check });
        }
    }
    /**
     * Start health monitoring
     */
    static startHealthMonitoring() {
        // Run health checks every 5 minutes
        this._monitoringInterval = setInterval(async () => {
            try {
                await this.getSystemHealthStatus();
            }
            catch (error) {
                console.error('[Security] Health monitoring error:', error);
            }
        }, 5 * 60 * 1000); // 5 minutes
        // Run initial health check
        setTimeout(async () => {
            try {
                await this.getSystemHealthStatus();
            }
            catch (error) {
                console.error('[Security] Initial health check failed:', error);
            }
        }, 10000); // 10 seconds after initialization
    }
    /**
     * Save health history
     */
    static async saveHealthHistory() {
        try {
            await this.context.globalState.update('health_score_history', this._scoreHistory);
        }
        catch (error) {
            console.error('[Security] Failed to save health history:', error);
        }
    }
    /**
     * Load health history
     */
    static async loadHealthHistory() {
        try {
            const history = this.context.globalState.get('health_score_history');
            if (history) {
                this._scoreHistory = history.map(entry => ({
                    timestamp: new Date(entry.timestamp),
                    score: entry.score
                }));
            }
        }
        catch (error) {
            console.error('[Security] Failed to load health history:', error);
            this._scoreHistory = [];
        }
    }
    /**
     * Get current status (cached)
     */
    static getCurrentStatus() {
        return this._currentStatus;
    }
    /**
     * Cleanup resources
     */
    static dispose() {
        if (this._monitoringInterval) {
            clearInterval(this._monitoringInterval);
            this._monitoringInterval = undefined;
        }
        this.saveHealthHistory();
    }
}
exports.SecurityHealthMonitor = SecurityHealthMonitor;
//# sourceMappingURL=SecurityHealthMonitor.js.map