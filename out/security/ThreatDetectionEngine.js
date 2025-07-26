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
exports.ThreatDetectionEngine = void 0;
const vscode = __importStar(require("vscode"));
const AuditLogger_1 = require("./AuditLogger");
class ThreatDetectionEngine {
    static THREAT_PATTERNS = [
        {
            id: 'brute_force_login',
            name: 'Brute Force Login Attempt',
            description: 'Multiple failed authentication attempts in short time',
            riskLevel: AuditLogger_1.RiskLevel.HIGH,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.AUTH_FAILURE &&
                event.result === 'failure',
            threshold: 5,
            timeWindow: 10,
            enabled: true
        },
        {
            id: 'unusual_api_volume',
            name: 'Unusual API Request Volume',
            description: 'Significantly higher than normal API request volume',
            riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.DATA_READ ||
                event.eventType === AuditLogger_1.AuditEventType.DATA_SEARCH,
            threshold: 100,
            timeWindow: 60,
            enabled: true
        },
        {
            id: 'privilege_escalation',
            name: 'Privilege Escalation Attempt',
            description: 'User attempting to access resources above their permission level',
            riskLevel: AuditLogger_1.RiskLevel.CRITICAL,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.PERMISSION_DENIED &&
                (event.details.operation?.includes('admin') || false),
            threshold: 3,
            timeWindow: 30,
            enabled: true
        },
        {
            id: 'data_exfiltration',
            name: 'Potential Data Exfiltration',
            description: 'Large volume of data access or export operations',
            riskLevel: AuditLogger_1.RiskLevel.HIGH,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.DATA_EXPORT ||
                (event.eventType === AuditLogger_1.AuditEventType.DATA_READ &&
                    (event.details.dataSize || 0) > 1000000), // 1MB
            threshold: 10,
            timeWindow: 30,
            enabled: true
        },
        {
            id: 'suspicious_config_changes',
            name: 'Suspicious Configuration Changes',
            description: 'Rapid or unusual configuration modifications',
            riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.CONFIG_UPDATE,
            threshold: 10,
            timeWindow: 15,
            enabled: true
        },
        {
            id: 'off_hours_activity',
            name: 'Off-Hours Activity',
            description: 'Activity during unusual hours (weekends, late night)',
            riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
            pattern: (event) => {
                const hour = event.timestamp.getHours();
                const day = event.timestamp.getDay();
                return (hour < 6 || hour > 22) || (day === 0 || day === 6);
            },
            threshold: 20,
            timeWindow: 60,
            enabled: true
        },
        {
            id: 'rapid_credential_access',
            name: 'Rapid Credential Access',
            description: 'Multiple credential access attempts in short time',
            riskLevel: AuditLogger_1.RiskLevel.HIGH,
            pattern: (event) => event.eventType === AuditLogger_1.AuditEventType.CREDENTIAL_ACCESS,
            threshold: 15,
            timeWindow: 5,
            enabled: true
        }
    ];
    static _context;
    static _detectionInterval;
    static _activeAlerts = new Map();
    static _userBaselines = new Map();
    static initialize(context) {
        this._context = context;
        this.startContinuousMonitoring();
        this.loadUserBaselines();
    }
    static get context() {
        if (!this._context) {
            throw new Error('ThreatDetectionEngine not initialized. Call initialize() first.');
        }
        return this._context;
    }
    /**
     * Analyze events for potential threats
     */
    static async analyzeEvents(events) {
        const threats = [];
        try {
            for (const pattern of this.THREAT_PATTERNS.filter(p => p.enabled)) {
                const matchingEvents = this.findMatchingEvents(events, pattern);
                if (matchingEvents.length >= pattern.threshold) {
                    const threat = await this.createThreatDetection(pattern, matchingEvents);
                    threats.push(threat);
                    // Create security alert
                    await this.createSecurityAlert(threat);
                    // Log threat detection
                    await AuditLogger_1.AuditLogger.logEvent({
                        eventType: AuditLogger_1.AuditEventType.SECURITY_VIOLATION,
                        action: 'threat_detected',
                        result: 'success',
                        riskLevel: pattern.riskLevel,
                        details: {
                            threatId: threat.threatId,
                            threatName: threat.threatName,
                            confidence: threat.confidence,
                            evidenceCount: threat.evidence.length,
                            affectedResources: threat.affectedResources,
                            metadata: {
                                component: 'ThreatDetectionEngine',
                                detectionPattern: pattern.id
                            }
                        }
                    });
                }
            }
            return threats;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                action: 'threat_analysis',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    metadata: { phase: 'threat_detection' }
                }
            });
            throw new Error(`Threat detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Calculate anomaly score for a user
     */
    static async calculateAnomalyScore(userId, timeWindow = 24) {
        try {
            const endTime = new Date();
            const startTime = new Date(endTime.getTime() - timeWindow * 60 * 60 * 1000);
            // Get recent events for user
            const recentEvents = await AuditLogger_1.AuditLogger.getRecentEvents(timeWindow * 60, {
                userId
            });
            // Get or create baseline
            let baseline = this._userBaselines.get(userId);
            if (!baseline) {
                baseline = await this.calculateUserBaseline(userId);
                this._userBaselines.set(userId, baseline);
            }
            // Calculate anomaly factors
            const factors = {
                unusualTime: this.calculateTimeAnomaly(recentEvents, baseline),
                unusualVolume: this.calculateVolumeAnomaly(recentEvents, baseline),
                unusualServices: this.calculateServiceAnomaly(recentEvents, baseline),
                failureRate: this.calculateFailureRateAnomaly(recentEvents, baseline),
                geographicAnomaly: 0 // Placeholder for future geographic tracking
            };
            // Calculate overall score (weighted average)
            const weights = {
                unusualTime: 0.2,
                unusualVolume: 0.3,
                unusualServices: 0.2,
                failureRate: 0.25,
                geographicAnomaly: 0.05
            };
            const score = Math.round(factors.unusualTime * weights.unusualTime +
                factors.unusualVolume * weights.unusualVolume +
                factors.unusualServices * weights.unusualServices +
                factors.failureRate * weights.failureRate +
                factors.geographicAnomaly * weights.geographicAnomaly);
            return {
                userId,
                score: Math.min(100, Math.max(0, score)),
                factors,
                baseline
            };
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                action: 'anomaly_score_calculation',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    userId,
                    metadata: { phase: 'anomaly_detection' }
                }
            });
            // Return neutral score on error
            return {
                userId,
                score: 0,
                factors: {
                    unusualTime: 0,
                    unusualVolume: 0,
                    unusualServices: 0,
                    failureRate: 0,
                    geographicAnomaly: 0
                },
                baseline: {
                    avgRequestsPerHour: 0,
                    commonServices: [],
                    commonTimeRanges: [],
                    typicalFailureRate: 0
                }
            };
        }
    }
    /**
     * Get active security alerts
     */
    static getActiveAlerts() {
        return Array.from(this._activeAlerts.values())
            .filter(alert => !alert.autoResolved)
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    }
    /**
     * Acknowledge security alert
     */
    static async acknowledgeAlert(alertId, userId) {
        const alert = this._activeAlerts.get(alertId);
        if (!alert) {
            return false;
        }
        alert.acknowledged = true;
        await AuditLogger_1.AuditLogger.logEvent({
            eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
            action: 'security_alert_acknowledged',
            result: 'success',
            riskLevel: AuditLogger_1.RiskLevel.LOW,
            details: {
                alertId,
                alertTitle: alert.title,
                userId: userId || 'unknown',
                metadata: { component: 'ThreatDetectionEngine' }
            }
        });
        return true;
    }
    /**
     * Start continuous monitoring
     */
    static startContinuousMonitoring() {
        // Run threat detection every 5 minutes
        this._detectionInterval = setInterval(async () => {
            try {
                // Get recent events (last 10 minutes)
                const recentEvents = await AuditLogger_1.AuditLogger.getRecentEvents(10);
                if (recentEvents.length > 0) {
                    await this.analyzeEvents(recentEvents);
                }
                // Auto-resolve old alerts (24 hours)
                this.autoResolveOldAlerts();
            }
            catch (error) {
                console.error('[Security] Threat detection monitoring error:', error);
            }
        }, 5 * 60 * 1000); // 5 minutes
    }
    /**
     * Find events matching a threat pattern
     */
    static findMatchingEvents(events, pattern) {
        const cutoffTime = new Date(Date.now() - pattern.timeWindow * 60 * 1000);
        return events.filter(event => {
            if (event.timestamp < cutoffTime) {
                return false;
            }
            if (typeof pattern.pattern === 'function') {
                return pattern.pattern(event);
            }
            else {
                // For RegExp patterns, check against event action or details
                const textToCheck = `${event.action} ${JSON.stringify(event.details)}`;
                return pattern.pattern.test(textToCheck);
            }
        });
    }
    /**
     * Create threat detection result
     */
    static async createThreatDetection(pattern, evidence) {
        // Calculate confidence based on how much threshold was exceeded
        const confidenceMultiplier = Math.min(2, evidence.length / pattern.threshold);
        const confidence = Math.round(50 + (confidenceMultiplier - 1) * 50);
        // Extract affected resources
        const affectedResources = [...new Set(evidence.map(e => e.service || e.resource || 'unknown').filter(Boolean))];
        // Generate recommendations
        const recommendations = this.generateThreatRecommendations(pattern, evidence);
        return {
            threatId: `threat_${pattern.id}_${Date.now()}`,
            threatName: pattern.name,
            riskLevel: pattern.riskLevel,
            confidence,
            evidence,
            description: pattern.description,
            recommendations,
            detectedAt: new Date(),
            affectedResources
        };
    }
    /**
     * Generate recommendations for a threat
     */
    static generateThreatRecommendations(pattern, evidence) {
        const recommendations = [];
        switch (pattern.id) {
            case 'brute_force_login':
                recommendations.push('Consider implementing account lockout policies');
                recommendations.push('Review and strengthen authentication mechanisms');
                recommendations.push('Monitor for additional failed attempts from same source');
                break;
            case 'unusual_api_volume':
                recommendations.push('Implement rate limiting for API endpoints');
                recommendations.push('Review user permissions and access patterns');
                recommendations.push('Consider implementing request throttling');
                break;
            case 'privilege_escalation':
                recommendations.push('Immediately review user permissions');
                recommendations.push('Audit all recent privilege changes');
                recommendations.push('Consider implementing principle of least privilege');
                break;
            case 'data_exfiltration':
                recommendations.push('Immediately review data access logs');
                recommendations.push('Consider restricting data export capabilities');
                recommendations.push('Implement data loss prevention measures');
                break;
            case 'suspicious_config_changes':
                recommendations.push('Review all recent configuration changes');
                recommendations.push('Implement change approval workflows');
                recommendations.push('Create configuration backup and rollback procedures');
                break;
            case 'off_hours_activity':
                recommendations.push('Verify if off-hours access is authorized');
                recommendations.push('Consider implementing time-based access controls');
                recommendations.push('Review business justification for off-hours access');
                break;
            case 'rapid_credential_access':
                recommendations.push('Review credential access patterns');
                recommendations.push('Consider implementing credential access rate limiting');
                recommendations.push('Audit credential usage and rotation policies');
                break;
            default:
                recommendations.push('Review security logs for additional context');
                recommendations.push('Consider increasing monitoring for this user/resource');
        }
        return recommendations;
    }
    /**
     * Create security alert
     */
    static async createSecurityAlert(threat) {
        const alert = {
            id: require('crypto').randomUUID(),
            title: `Security Threat Detected: ${threat.threatName}`,
            description: `${threat.description} (Confidence: ${threat.confidence}%)`,
            severity: this.mapRiskLevelToSeverity(threat.riskLevel),
            timestamp: threat.detectedAt,
            service: threat.affectedResources[0],
            actions: threat.recommendations,
            autoResolved: false,
            acknowledged: false
        };
        this._activeAlerts.set(alert.id, alert);
        // Show VS Code notification for high-severity alerts
        if (alert.severity === 'critical' || alert.severity === 'warning') {
            const action = await vscode.window.showWarningMessage(`Security Alert: ${alert.title}`, 'View Details', 'Acknowledge');
            if (action === 'Acknowledge') {
                alert.acknowledged = true;
            }
        }
    }
    /**
     * Map risk level to alert severity
     */
    static mapRiskLevelToSeverity(riskLevel) {
        switch (riskLevel) {
            case AuditLogger_1.RiskLevel.CRITICAL:
                return 'critical';
            case AuditLogger_1.RiskLevel.HIGH:
            case AuditLogger_1.RiskLevel.MEDIUM:
                return 'warning';
            case AuditLogger_1.RiskLevel.LOW:
            default:
                return 'info';
        }
    }
    /**
     * Auto-resolve old alerts
     */
    static autoResolveOldAlerts() {
        const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours
        for (const [id, alert] of this._activeAlerts.entries()) {
            if (alert.timestamp < cutoffTime && alert.severity !== 'critical') {
                alert.autoResolved = true;
            }
        }
    }
    /**
     * Calculate user baseline behavior
     */
    static async calculateUserBaseline(userId) {
        // Get last 30 days of events for baseline
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const now = new Date();
        // This would ideally use a more sophisticated method to get historical events
        const events = await AuditLogger_1.AuditLogger.getRecentEvents(30 * 24 * 60, { userId });
        if (events.length === 0) {
            return {
                avgRequestsPerHour: 0,
                commonServices: [],
                commonTimeRanges: [],
                typicalFailureRate: 0
            };
        }
        // Calculate average requests per hour
        const totalHours = (now.getTime() - thirtyDaysAgo.getTime()) / (1000 * 60 * 60);
        const avgRequestsPerHour = events.length / totalHours;
        // Find common services
        const serviceCounts = {};
        events.forEach(event => {
            if (event.service) {
                serviceCounts[event.service] = (serviceCounts[event.service] || 0) + 1;
            }
        });
        const commonServices = Object.entries(serviceCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([service]) => service);
        // Find common time ranges
        const hourCounts = {};
        events.forEach(event => {
            const hour = event.timestamp.getHours();
            hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        });
        const commonTimeRanges = Object.entries(hourCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 8)
            .map(([hour]) => `${hour}:00-${hour}:59`);
        // Calculate typical failure rate
        const failures = events.filter(e => e.result === 'failure').length;
        const typicalFailureRate = events.length > 0 ? (failures / events.length) * 100 : 0;
        return {
            avgRequestsPerHour,
            commonServices,
            commonTimeRanges,
            typicalFailureRate
        };
    }
    /**
     * Calculate time-based anomaly score
     */
    static calculateTimeAnomaly(events, baseline) {
        if (events.length === 0)
            return 0;
        const currentHours = events.map(e => e.timestamp.getHours());
        const commonHours = baseline.commonTimeRanges.map(range => parseInt(range.split(':')[0]));
        const unusualHours = currentHours.filter(hour => !commonHours.includes(hour));
        return Math.min(100, (unusualHours.length / currentHours.length) * 100);
    }
    /**
     * Calculate volume-based anomaly score
     */
    static calculateVolumeAnomaly(events, baseline) {
        const currentVolume = events.length;
        const expectedVolume = baseline.avgRequestsPerHour;
        if (expectedVolume === 0)
            return currentVolume > 0 ? 50 : 0;
        const ratio = currentVolume / expectedVolume;
        if (ratio > 2)
            return Math.min(100, (ratio - 2) * 25);
        if (ratio < 0.5)
            return Math.min(100, (0.5 - ratio) * 50);
        return 0;
    }
    /**
     * Calculate service-based anomaly score
     */
    static calculateServiceAnomaly(events, baseline) {
        const currentServices = [...new Set(events.map(e => e.service).filter(Boolean))];
        const commonServices = baseline.commonServices;
        if (currentServices.length === 0)
            return 0;
        const unusualServices = currentServices.filter(service => !commonServices.includes(service));
        return Math.min(100, (unusualServices.length / currentServices.length) * 100);
    }
    /**
     * Calculate failure rate anomaly score
     */
    static calculateFailureRateAnomaly(events, baseline) {
        if (events.length === 0)
            return 0;
        const failures = events.filter(e => e.result === 'failure').length;
        const currentFailureRate = (failures / events.length) * 100;
        const difference = Math.abs(currentFailureRate - baseline.typicalFailureRate);
        return Math.min(100, difference * 2); // Scale difference
    }
    /**
     * Load user baselines from storage
     */
    static async loadUserBaselines() {
        try {
            const stored = this.context.globalState.get('user_baselines');
            if (stored) {
                this._userBaselines = new Map(Object.entries(stored));
            }
        }
        catch (error) {
            console.error('[Security] Failed to load user baselines:', error);
        }
    }
    /**
     * Save user baselines to storage
     */
    static async saveUserBaselines() {
        try {
            const baselineObj = Object.fromEntries(this._userBaselines.entries());
            await this.context.globalState.update('user_baselines', baselineObj);
        }
        catch (error) {
            console.error('[Security] Failed to save user baselines:', error);
        }
    }
    /**
     * Cleanup resources
     */
    static dispose() {
        if (this._detectionInterval) {
            clearInterval(this._detectionInterval);
            this._detectionInterval = undefined;
        }
        this.saveUserBaselines();
    }
}
exports.ThreatDetectionEngine = ThreatDetectionEngine;
//# sourceMappingURL=ThreatDetectionEngine.js.map