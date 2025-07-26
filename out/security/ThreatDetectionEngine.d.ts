import * as vscode from 'vscode';
import { RiskLevel, AuditEvent } from './AuditLogger';
export interface ThreatPattern {
    id: string;
    name: string;
    description: string;
    riskLevel: RiskLevel;
    pattern: RegExp | ((event: AuditEvent) => boolean);
    threshold: number;
    timeWindow: number;
    enabled: boolean;
}
export interface ThreatDetectionResult {
    threatId: string;
    threatName: string;
    riskLevel: RiskLevel;
    confidence: number;
    evidence: AuditEvent[];
    description: string;
    recommendations: string[];
    detectedAt: Date;
    affectedResources: string[];
}
export interface AnomalyScore {
    userId: string;
    score: number;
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
export declare class ThreatDetectionEngine {
    private static readonly THREAT_PATTERNS;
    private static _context;
    private static _detectionInterval;
    private static _activeAlerts;
    private static _userBaselines;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Analyze events for potential threats
     */
    static analyzeEvents(events: AuditEvent[]): Promise<ThreatDetectionResult[]>;
    /**
     * Calculate anomaly score for a user
     */
    static calculateAnomalyScore(userId: string, timeWindow?: number): Promise<AnomalyScore>;
    /**
     * Get active security alerts
     */
    static getActiveAlerts(): SecurityAlert[];
    /**
     * Acknowledge security alert
     */
    static acknowledgeAlert(alertId: string, userId?: string): Promise<boolean>;
    /**
     * Start continuous monitoring
     */
    private static startContinuousMonitoring;
    /**
     * Find events matching a threat pattern
     */
    private static findMatchingEvents;
    /**
     * Create threat detection result
     */
    private static createThreatDetection;
    /**
     * Generate recommendations for a threat
     */
    private static generateThreatRecommendations;
    /**
     * Create security alert
     */
    private static createSecurityAlert;
    /**
     * Map risk level to alert severity
     */
    private static mapRiskLevelToSeverity;
    /**
     * Auto-resolve old alerts
     */
    private static autoResolveOldAlerts;
    /**
     * Calculate user baseline behavior
     */
    private static calculateUserBaseline;
    /**
     * Calculate time-based anomaly score
     */
    private static calculateTimeAnomaly;
    /**
     * Calculate volume-based anomaly score
     */
    private static calculateVolumeAnomaly;
    /**
     * Calculate service-based anomaly score
     */
    private static calculateServiceAnomaly;
    /**
     * Calculate failure rate anomaly score
     */
    private static calculateFailureRateAnomaly;
    /**
     * Load user baselines from storage
     */
    private static loadUserBaselines;
    /**
     * Save user baselines to storage
     */
    private static saveUserBaselines;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=ThreatDetectionEngine.d.ts.map