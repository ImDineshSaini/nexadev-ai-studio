import * as vscode from 'vscode';
import { SecurityAlert } from './ThreatDetectionEngine';
export interface IncidentTrigger {
    id: string;
    name: string;
    description: string;
    conditions: IncidentCondition[];
    severity: 'low' | 'medium' | 'high' | 'critical';
    autoResponse: boolean;
    responseActions: IncidentResponseAction[];
    cooldownPeriod: number;
    lastTriggered?: Date;
    enabled: boolean;
}
export interface IncidentCondition {
    type: 'event_count' | 'event_pattern' | 'metric_threshold' | 'time_based' | 'user_behavior';
    operator: 'greater_than' | 'less_than' | 'equals' | 'contains' | 'matches';
    value: any;
    timeWindow: number;
    metadata?: Record<string, any>;
}
export interface IncidentResponseAction {
    id: string;
    type: 'terminate_session' | 'disable_user' | 'block_ip' | 'alert_admin' | 'quarantine_resource' | 'backup_logs' | 'notify_external';
    parameters: Record<string, any>;
    priority: number;
    timeout: number;
    retryCount: number;
    enabled: boolean;
}
export interface SecurityIncident {
    id: string;
    title: string;
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    status: 'detected' | 'investigating' | 'mitigating' | 'resolved' | 'closed';
    createdAt: Date;
    updatedAt: Date;
    detectedBy: string;
    affectedResources: string[];
    affectedUsers: string[];
    triggerId?: string;
    evidence: {
        alerts: SecurityAlert[];
        auditEvents: any[];
        metrics: Record<string, any>;
        artifacts: string[];
    };
    timeline: IncidentTimelineEntry[];
    response: {
        actionsExecuted: IncidentResponseExecution[];
        effectiveness: number;
        totalResponseTime: number;
        autoResolved: boolean;
    };
    impact: {
        businessImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
        technicalImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
        affectedServices: string[];
        downtime: number;
    };
    resolution: {
        resolvedAt?: Date;
        resolvedBy?: string;
        rootCause?: string;
        resolution?: string;
        preventionMeasures: string[];
        lessonsLearned: string[];
    };
}
export interface IncidentTimelineEntry {
    timestamp: Date;
    type: 'detection' | 'action' | 'escalation' | 'update' | 'resolution';
    description: string;
    actor: string;
    details?: Record<string, any>;
}
export interface IncidentResponseExecution {
    actionId: string;
    actionType: string;
    startedAt: Date;
    completedAt?: Date;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
    result?: any;
    error?: string;
    duration: number;
}
export declare class IncidentResponseManager {
    private static readonly INCIDENT_TRIGGERS;
    private static _context;
    private static _incidents;
    private static _triggers;
    private static _monitoringInterval;
    private static _responseQueue;
    private static _processingResponse;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Create security incident
     */
    static createIncident(title: string, description: string, severity: SecurityIncident['severity'], triggerId?: string, evidence?: Partial<SecurityIncident['evidence']>): Promise<string>;
    /**
     * Update incident status
     */
    static updateIncident(incidentId: string, updates: Partial<Pick<SecurityIncident, 'status' | 'description' | 'affectedResources' | 'affectedUsers' | 'impact'>>): Promise<boolean>;
    /**
     * Resolve incident
     */
    static resolveIncident(incidentId: string, resolution: string, rootCause?: string, preventionMeasures?: string[]): Promise<boolean>;
    /**
     * Execute automatic response
     */
    private static executeAutomaticResponse;
    /**
     * Start response processor
     */
    private static startResponseProcessor;
    /**
     * Execute response action
     */
    private static executeResponseAction;
    /**
     * Execute terminate session action
     */
    private static executeTerminateSession;
    /**
     * Execute disable user action
     */
    private static executeDisableUser;
    /**
     * Execute block IP action
     */
    private static executeBlockIP;
    /**
     * Execute alert admin action
     */
    private static executeAlertAdmin;
    /**
     * Execute quarantine resource action
     */
    private static executeQuarantineResource;
    /**
     * Execute backup logs action
     */
    private static executeBackupLogs;
    /**
     * Execute notify external action
     */
    private static executeNotifyExternal;
    /**
     * Check incident triggers
     */
    private static checkIncidentTriggers;
    /**
     * Evaluate trigger conditions
     */
    private static evaluateConditions;
    /**
     * Evaluate single condition
     */
    private static evaluateCondition;
    /**
     * Evaluate event count condition
     */
    private static evaluateEventCountCondition;
    /**
     * Evaluate event pattern condition
     */
    private static evaluateEventPatternCondition;
    /**
     * Evaluate metric threshold condition
     */
    private static evaluateMetricThresholdCondition;
    /**
     * Evaluate time-based condition
     */
    private static evaluateTimeBasedCondition;
    /**
     * Evaluate user behavior condition
     */
    private static evaluateUserBehaviorCondition;
    /**
     * Calculate response effectiveness
     */
    private static calculateResponseEffectiveness;
    /**
     * Get active incidents
     */
    static getActiveIncidents(): SecurityIncident[];
    /**
     * Get incident statistics
     */
    static getIncidentStatistics(): {
        total: number;
        active: number;
        resolved: number;
        critical: number;
        averageResponseTime: number;
        effectiveness: number;
    };
    /**
     * Map severity to risk level
     */
    private static mapSeverityToRiskLevel;
    /**
     * Initialize triggers
     */
    private static initializeTriggers;
    /**
     * Start incident monitoring
     */
    private static startIncidentMonitoring;
    /**
     * Save incidents to storage
     */
    private static saveIncidents;
    /**
     * Load incidents from storage
     */
    private static loadIncidents;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=IncidentResponseManager.d.ts.map