import * as vscode from 'vscode';
import { AuditLogger, AuditEventType, RiskLevel, AuditEvent } from './AuditLogger';

export interface ThreatPattern {
    id: string;
    name: string;
    description: string;
    riskLevel: RiskLevel;
    pattern: RegExp | ((event: AuditEvent) => boolean);
    threshold: number;
    timeWindow: number; // minutes
    enabled: boolean;
}

export interface ThreatDetectionResult {
    threatId: string;
    threatName: string;
    riskLevel: RiskLevel;
    confidence: number; // 0-100
    evidence: AuditEvent[];
    description: string;
    recommendations: string[];
    detectedAt: Date;
    affectedResources: string[];
}

export interface AnomalyScore {
    userId: string;
    score: number; // 0-100, higher = more anomalous
    factors: {
        unusualTime: number;
        unusualVolume: number;
        unusualServices: number;
        failureRate: number;
        geographicAnomaly: number;
    };
    baseline: {
        avgRequestsPerHour: number;
        commonServices: string[];
        commonTimeRanges: string[];
        typicalFailureRate: number;
    };
}

export interface SecurityAlert {
    id: string;
    title: string;
    description: string;
    severity: 'info' | 'warning' | 'critical';
    timestamp: Date;
    userId?: string;
    service?: string;
    actions: string[];
    autoResolved: boolean;
    acknowledged: boolean;
}

export class ThreatDetectionEngine {
    private static readonly THREAT_PATTERNS: ThreatPattern[] = [
        {
            id: 'brute_force_login',
            name: 'Brute Force Login Attempt',
            description: 'Multiple failed authentication attempts in short time',
            riskLevel: RiskLevel.HIGH,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.AUTH_FAILURE && 
                event.result === 'failure',
            threshold: 5,
            timeWindow: 10,
            enabled: true
        },
        {
            id: 'unusual_api_volume',
            name: 'Unusual API Request Volume',
            description: 'Significantly higher than normal API request volume',
            riskLevel: RiskLevel.MEDIUM,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.DATA_READ ||
                event.eventType === AuditEventType.DATA_SEARCH,
            threshold: 100,
            timeWindow: 60,
            enabled: true
        },
        {
            id: 'privilege_escalation',
            name: 'Privilege Escalation Attempt',
            description: 'User attempting to access resources above their permission level',
            riskLevel: RiskLevel.CRITICAL,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.PERMISSION_DENIED &&
                (event.details.operation?.includes('admin') || false),
            threshold: 3,
            timeWindow: 30,
            enabled: true
        },
        {
            id: 'data_exfiltration',
            name: 'Potential Data Exfiltration',
            description: 'Large volume of data access or export operations',
            riskLevel: RiskLevel.HIGH,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.DATA_EXPORT ||
                (event.eventType === AuditEventType.DATA_READ && 
                 (event.details.dataSize || 0) > 1000000), // 1MB
            threshold: 10,
            timeWindow: 30,
            enabled: true
        },
        {
            id: 'suspicious_config_changes',
            name: 'Suspicious Configuration Changes',
            description: 'Rapid or unusual configuration modifications',
            riskLevel: RiskLevel.MEDIUM,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.CONFIG_UPDATE,
            threshold: 10,
            timeWindow: 15,
            enabled: true
        },
        {
            id: 'off_hours_activity',
            name: 'Off-Hours Activity',
            description: 'Activity during unusual hours (weekends, late night)',
            riskLevel: RiskLevel.MEDIUM,
            pattern: (event: AuditEvent) => {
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
            riskLevel: RiskLevel.HIGH,
            pattern: (event: AuditEvent) => 
                event.eventType === AuditEventType.CREDENTIAL_ACCESS,
            threshold: 15,
            timeWindow: 5,
            enabled: true
        }
    ];
    
    private static _context: vscode.ExtensionContext | undefined;
    private static _detectionInterval: NodeJS.Timeout | undefined;
    private static _activeAlerts: Map<string, SecurityAlert> = new Map();
    private static _userBaselines: Map<string, AnomalyScore['baseline']> = new Map();
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this.startContinuousMonitoring();
        this.loadUserBaselines();
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('ThreatDetectionEngine not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Analyze events for potential threats
     */
    static async analyzeEvents(events: AuditEvent[]): Promise<ThreatDetectionResult[]> {
        const threats: ThreatDetectionResult[] = [];
        
        try {
            for (const pattern of this.THREAT_PATTERNS.filter(p => p.enabled)) {
                const matchingEvents = this.findMatchingEvents(events, pattern);
                
                if (matchingEvents.length >= pattern.threshold) {
                    const threat = await this.createThreatDetection(pattern, matchingEvents);
                    threats.push(threat);
                    
                    // Create security alert
                    await this.createSecurityAlert(threat);
                    
                    // Log threat detection
                    await AuditLogger.logEvent({
                        eventType: AuditEventType.SECURITY_VIOLATION,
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
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'threat_analysis',
                result: 'failure',
                riskLevel: RiskLevel.MEDIUM,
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
    static async calculateAnomalyScore(userId: string, timeWindow: number = 24): Promise<AnomalyScore> {
        try {
            const endTime = new Date();
            const startTime = new Date(endTime.getTime() - timeWindow * 60 * 60 * 1000);
            
            // Get recent events for user
            const recentEvents = await AuditLogger.getRecentEvents(timeWindow * 60, {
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
            
            const score = Math.round(
                factors.unusualTime * weights.unusualTime +
                factors.unusualVolume * weights.unusualVolume +
                factors.unusualServices * weights.unusualServices +
                factors.failureRate * weights.failureRate +
                factors.geographicAnomaly * weights.geographicAnomaly
            );
            
            return {
                userId,
                score: Math.min(100, Math.max(0, score)),
                factors,
                baseline
            };
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'anomaly_score_calculation',
                result: 'failure',
                riskLevel: RiskLevel.LOW,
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
    static getActiveAlerts(): SecurityAlert[] {
        return Array.from(this._activeAlerts.values())
            .filter(alert => !alert.autoResolved)
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    }
    
    /**
     * Acknowledge security alert
     */
    static async acknowledgeAlert(alertId: string, userId?: string): Promise<boolean> {
        const alert = this._activeAlerts.get(alertId);
        if (!alert) {
            return false;
        }
        
        alert.acknowledged = true;
        
        await AuditLogger.logEvent({
            eventType: AuditEventType.CONFIG_UPDATE,
            action: 'security_alert_acknowledged',
            result: 'success',
            riskLevel: RiskLevel.LOW,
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
    private static startContinuousMonitoring(): void {
        // Run threat detection every 5 minutes
        this._detectionInterval = setInterval(async () => {
            try {
                // Get recent events (last 10 minutes)
                const recentEvents = await AuditLogger.getRecentEvents(10);
                
                if (recentEvents.length > 0) {
                    await this.analyzeEvents(recentEvents);
                }
                
                // Auto-resolve old alerts (24 hours)
                this.autoResolveOldAlerts();
                
            } catch (error) {
                console.error('[Security] Threat detection monitoring error:', error);
            }
        }, 5 * 60 * 1000); // 5 minutes
    }
    
    /**
     * Find events matching a threat pattern
     */
    private static findMatchingEvents(events: AuditEvent[], pattern: ThreatPattern): AuditEvent[] {
        const cutoffTime = new Date(Date.now() - pattern.timeWindow * 60 * 1000);
        
        return events.filter(event => {
            if (event.timestamp < cutoffTime) {
                return false;
            }
            
            if (typeof pattern.pattern === 'function') {
                return pattern.pattern(event);
            } else {
                // For RegExp patterns, check against event action or details
                const textToCheck = `${event.action} ${JSON.stringify(event.details)}`;
                return pattern.pattern.test(textToCheck);
            }
        });
    }
    
    /**
     * Create threat detection result
     */
    private static async createThreatDetection(
        pattern: ThreatPattern,
        evidence: AuditEvent[]
    ): Promise<ThreatDetectionResult> {
        // Calculate confidence based on how much threshold was exceeded
        const confidenceMultiplier = Math.min(2, evidence.length / pattern.threshold);
        const confidence = Math.round(50 + (confidenceMultiplier - 1) * 50);
        
        // Extract affected resources
        const affectedResources = [...new Set(
            evidence.map(e => e.service || e.resource || 'unknown').filter(Boolean)
        )];
        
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
    private static generateThreatRecommendations(
        pattern: ThreatPattern,
        evidence: AuditEvent[]
    ): string[] {
        const recommendations: string[] = [];
        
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
    private static async createSecurityAlert(threat: ThreatDetectionResult): Promise<void> {
        const alert: SecurityAlert = {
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
            const action = await vscode.window.showWarningMessage(
                `Security Alert: ${alert.title}`,
                'View Details',
                'Acknowledge'
            );
            
            if (action === 'Acknowledge') {
                alert.acknowledged = true;
            }
        }
    }
    
    /**
     * Map risk level to alert severity
     */
    private static mapRiskLevelToSeverity(riskLevel: RiskLevel): SecurityAlert['severity'] {
        switch (riskLevel) {
            case RiskLevel.CRITICAL:
                return 'critical';
            case RiskLevel.HIGH:
            case RiskLevel.MEDIUM:
                return 'warning';
            case RiskLevel.LOW:
            default:
                return 'info';
        }
    }
    
    /**
     * Auto-resolve old alerts
     */
    private static autoResolveOldAlerts(): void {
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
    private static async calculateUserBaseline(userId: string): Promise<AnomalyScore['baseline']> {
        // Get last 30 days of events for baseline
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const now = new Date();
        
        // This would ideally use a more sophisticated method to get historical events
        const events = await AuditLogger.getRecentEvents(30 * 24 * 60, { userId });
        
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
        const serviceCounts: Record<string, number> = {};
        events.forEach(event => {
            if (event.service) {
                serviceCounts[event.service] = (serviceCounts[event.service] || 0) + 1;
            }
        });
        
        const commonServices = Object.entries(serviceCounts)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5)
            .map(([service]) => service);
        
        // Find common time ranges
        const hourCounts: Record<number, number> = {};
        events.forEach(event => {
            const hour = event.timestamp.getHours();
            hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        });
        
        const commonTimeRanges = Object.entries(hourCounts)
            .sort(([,a], [,b]) => b - a)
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
    private static calculateTimeAnomaly(events: AuditEvent[], baseline: AnomalyScore['baseline']): number {
        if (events.length === 0) return 0;
        
        const currentHours = events.map(e => e.timestamp.getHours());
        const commonHours = baseline.commonTimeRanges.map(range => parseInt(range.split(':')[0]));
        
        const unusualHours = currentHours.filter(hour => !commonHours.includes(hour));
        return Math.min(100, (unusualHours.length / currentHours.length) * 100);
    }
    
    /**
     * Calculate volume-based anomaly score
     */
    private static calculateVolumeAnomaly(events: AuditEvent[], baseline: AnomalyScore['baseline']): number {
        const currentVolume = events.length;
        const expectedVolume = baseline.avgRequestsPerHour;
        
        if (expectedVolume === 0) return currentVolume > 0 ? 50 : 0;
        
        const ratio = currentVolume / expectedVolume;
        if (ratio > 2) return Math.min(100, (ratio - 2) * 25);
        if (ratio < 0.5) return Math.min(100, (0.5 - ratio) * 50);
        
        return 0;
    }
    
    /**
     * Calculate service-based anomaly score
     */
    private static calculateServiceAnomaly(events: AuditEvent[], baseline: AnomalyScore['baseline']): number {
        const currentServices = [...new Set(events.map(e => e.service).filter(Boolean))] as string[];
        const commonServices = baseline.commonServices;
        
        if (currentServices.length === 0) return 0;
        
        const unusualServices = currentServices.filter(service => !commonServices.includes(service));
        return Math.min(100, (unusualServices.length / currentServices.length) * 100);
    }
    
    /**
     * Calculate failure rate anomaly score
     */
    private static calculateFailureRateAnomaly(events: AuditEvent[], baseline: AnomalyScore['baseline']): number {
        if (events.length === 0) return 0;
        
        const failures = events.filter(e => e.result === 'failure').length;
        const currentFailureRate = (failures / events.length) * 100;
        
        const difference = Math.abs(currentFailureRate - baseline.typicalFailureRate);
        return Math.min(100, difference * 2); // Scale difference
    }
    
    /**
     * Load user baselines from storage
     */
    private static async loadUserBaselines(): Promise<void> {
        try {
            const stored = this.context.globalState.get<Record<string, AnomalyScore['baseline']>>('user_baselines');
            if (stored) {
                this._userBaselines = new Map(Object.entries(stored));
            }
        } catch (error) {
            console.error('[Security] Failed to load user baselines:', error);
        }
    }
    
    /**
     * Save user baselines to storage
     */
    private static async saveUserBaselines(): Promise<void> {
        try {
            const baselineObj = Object.fromEntries(this._userBaselines.entries());
            await this.context.globalState.update('user_baselines', baselineObj);
        } catch (error) {
            console.error('[Security] Failed to save user baselines:', error);
        }
    }
    
    /**
     * Cleanup resources
     */
    static dispose(): void {
        if (this._detectionInterval) {
            clearInterval(this._detectionInterval);
            this._detectionInterval = undefined;
        }
        
        this.saveUserBaselines();
    }
}