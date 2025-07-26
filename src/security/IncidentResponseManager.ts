import * as vscode from 'vscode';
import { AuditLogger, AuditEventType, RiskLevel } from './AuditLogger';
import { ThreatDetectionEngine, SecurityAlert } from './ThreatDetectionEngine';
import { SessionManager } from './SessionManager';
import { NetworkSecurityManager } from './NetworkSecurityManager';
import { AccessControlManager } from './AccessControlManager';

export interface IncidentTrigger {
    id: string;
    name: string;
    description: string;
    conditions: IncidentCondition[];
    severity: 'low' | 'medium' | 'high' | 'critical';
    autoResponse: boolean;
    responseActions: IncidentResponseAction[];
    cooldownPeriod: number; // minutes
    lastTriggered?: Date;
    enabled: boolean;
}

export interface IncidentCondition {
    type: 'event_count' | 'event_pattern' | 'metric_threshold' | 'time_based' | 'user_behavior';
    operator: 'greater_than' | 'less_than' | 'equals' | 'contains' | 'matches';
    value: any;
    timeWindow: number; // minutes
    metadata?: Record<string, any>;
}

export interface IncidentResponseAction {
    id: string;
    type: 'terminate_session' | 'disable_user' | 'block_ip' | 'alert_admin' | 'quarantine_resource' | 'backup_logs' | 'notify_external';
    parameters: Record<string, any>;
    priority: number; // 1-10, higher = more priority
    timeout: number; // seconds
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
    detectedBy: string; // system, user, etc.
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
        effectiveness: number; // 0-100
        totalResponseTime: number; // milliseconds
        autoResolved: boolean;
    };
    impact: {
        businessImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
        technicalImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
        affectedServices: string[];
        downtime: number; // minutes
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
    actor: string; // system, user ID, etc.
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
    duration: number; // milliseconds
}

export class IncidentResponseManager {
    private static readonly INCIDENT_TRIGGERS: IncidentTrigger[] = [
        {
            id: 'multiple_auth_failures',
            name: 'Multiple Authentication Failures',
            description: 'Detect potential brute force attacks through repeated authentication failures',
            conditions: [
                {
                    type: 'event_count',
                    operator: 'greater_than',
                    value: 5,
                    timeWindow: 10
                }
            ],
            severity: 'high',
            autoResponse: true,
            responseActions: [
                {
                    id: 'terminate_suspicious_sessions',
                    type: 'terminate_session',
                    parameters: { reason: 'suspicious_activity' },
                    priority: 8,
                    timeout: 30,
                    retryCount: 2,
                    enabled: true
                },
                {
                    id: 'alert_security_team',
                    type: 'alert_admin',
                    parameters: { 
                        message: 'Multiple authentication failures detected',
                        urgency: 'high'
                    },
                    priority: 9,
                    timeout: 10,
                    retryCount: 1,
                    enabled: true
                }
            ],
            cooldownPeriod: 30,
            enabled: true
        },
        {
            id: 'unusual_data_access',
            name: 'Unusual Data Access Pattern',
            description: 'Detect potential data exfiltration through unusual access patterns',
            conditions: [
                {
                    type: 'metric_threshold',
                    operator: 'greater_than',
                    value: 100,
                    timeWindow: 60,
                    metadata: { metric: 'data_access_volume' }
                }
            ],
            severity: 'critical',
            autoResponse: true,
            responseActions: [
                {
                    id: 'quarantine_user_session',
                    type: 'quarantine_resource',
                    parameters: { resourceType: 'user_session' },
                    priority: 10,
                    timeout: 60,
                    retryCount: 3,
                    enabled: true
                },
                {
                    id: 'backup_audit_logs',
                    type: 'backup_logs',
                    parameters: { priority: 'high' },
                    priority: 7,
                    timeout: 120,
                    retryCount: 2,
                    enabled: true
                },
                {
                    id: 'immediate_admin_alert',
                    type: 'alert_admin',
                    parameters: { 
                        message: 'CRITICAL: Unusual data access detected - possible exfiltration',
                        urgency: 'critical'
                    },
                    priority: 10,
                    timeout: 5,
                    retryCount: 3,
                    enabled: true
                }
            ],
            cooldownPeriod: 60,
            enabled: true
        },
        {
            id: 'privilege_escalation_attempt',
            name: 'Privilege Escalation Attempt',
            description: 'Detect attempts to gain unauthorized elevated privileges',
            conditions: [
                {
                    type: 'event_pattern',
                    operator: 'matches',
                    value: 'permission_denied.*admin',
                    timeWindow: 15
                },
                {
                    type: 'event_count',
                    operator: 'greater_than',
                    value: 3,
                    timeWindow: 15
                }
            ],
            severity: 'critical',
            autoResponse: true,
            responseActions: [
                {
                    id: 'terminate_user_sessions',
                    type: 'terminate_session',
                    parameters: { reason: 'privilege_escalation_attempt' },
                    priority: 9,
                    timeout: 30,
                    retryCount: 2,
                    enabled: true
                },
                {
                    id: 'disable_user_temporarily',
                    type: 'disable_user',
                    parameters: { duration: 30, reason: 'security_incident' },
                    priority: 8,
                    timeout: 15,
                    retryCount: 1,
                    enabled: true
                },
                {
                    id: 'critical_alert',
                    type: 'alert_admin',
                    parameters: { 
                        message: 'CRITICAL: Privilege escalation attempt detected',
                        urgency: 'critical'
                    },
                    priority: 10,
                    timeout: 5,
                    retryCount: 3,
                    enabled: true
                }
            ],
            cooldownPeriod: 60,
            enabled: true
        },
        {
            id: 'suspicious_network_activity',
            name: 'Suspicious Network Activity',
            description: 'Detect unusual network connection patterns or security violations',
            conditions: [
                {
                    type: 'event_count',
                    operator: 'greater_than',
                    value: 10,
                    timeWindow: 30,
                    metadata: { eventType: 'network_security_violation' }
                }
            ],
            severity: 'medium',
            autoResponse: true,
            responseActions: [
                {
                    id: 'enhanced_monitoring',
                    type: 'alert_admin',
                    parameters: { 
                        message: 'Suspicious network activity detected - enhanced monitoring activated',
                        urgency: 'medium'
                    },
                    priority: 5,
                    timeout: 30,
                    retryCount: 1,
                    enabled: true
                },
                {
                    id: 'log_network_details',
                    type: 'backup_logs',
                    parameters: { focus: 'network_events' },
                    priority: 6,
                    timeout: 90,
                    retryCount: 2,
                    enabled: true
                }
            ],
            cooldownPeriod: 60,
            enabled: true
        },
        {
            id: 'system_compromise_indicators',
            name: 'System Compromise Indicators',
            description: 'Detect multiple indicators suggesting system compromise',
            conditions: [
                {
                    type: 'metric_threshold',
                    operator: 'greater_than',
                    value: 5,
                    timeWindow: 60,
                    metadata: { metric: 'critical_alerts' }
                }
            ],
            severity: 'critical',
            autoResponse: true,
            responseActions: [
                {
                    id: 'emergency_lockdown',
                    type: 'quarantine_resource',
                    parameters: { resourceType: 'system', scope: 'full' },
                    priority: 10,
                    timeout: 60,
                    retryCount: 1,
                    enabled: true
                },
                {
                    id: 'emergency_backup',
                    type: 'backup_logs',
                    parameters: { priority: 'critical', scope: 'all' },
                    priority: 9,
                    timeout: 300,
                    retryCount: 3,
                    enabled: true
                },
                {
                    id: 'emergency_notification',
                    type: 'notify_external',
                    parameters: { 
                        channels: ['email', 'webhook'],
                        message: 'EMERGENCY: System compromise detected',
                        escalation: true
                    },
                    priority: 10,
                    timeout: 10,
                    retryCount: 5,
                    enabled: true
                }
            ],
            cooldownPeriod: 120,
            enabled: true
        }
    ];
    
    private static _context: vscode.ExtensionContext | undefined;
    private static _incidents: Map<string, SecurityIncident> = new Map();
    private static _triggers: Map<string, IncidentTrigger> = new Map();
    private static _monitoringInterval: NodeJS.Timeout | undefined;
    private static _responseQueue: IncidentResponseExecution[] = [];
    private static _processingResponse = false;
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this.initializeTriggers();
        this.loadIncidents();
        this.startIncidentMonitoring();
        this.startResponseProcessor();
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('IncidentResponseManager not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Create security incident
     */
    static async createIncident(
        title: string,
        description: string,
        severity: SecurityIncident['severity'],
        triggerId?: string,
        evidence?: Partial<SecurityIncident['evidence']>
    ): Promise<string> {
        try {
            const incidentId = `incident_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            const incident: SecurityIncident = {
                id: incidentId,
                title,
                description,
                severity,
                status: 'detected',
                createdAt: new Date(),
                updatedAt: new Date(),
                detectedBy: 'system',
                affectedResources: [],
                affectedUsers: [],
                triggerId,
                evidence: {
                    alerts: evidence?.alerts || [],
                    auditEvents: evidence?.auditEvents || [],
                    metrics: evidence?.metrics || {},
                    artifacts: evidence?.artifacts || []
                },
                timeline: [{
                    timestamp: new Date(),
                    type: 'detection',
                    description: 'Incident detected by automated system',
                    actor: 'system'
                }],
                response: {
                    actionsExecuted: [],
                    effectiveness: 0,
                    totalResponseTime: 0,
                    autoResolved: false
                },
                impact: {
                    businessImpact: 'none',
                    technicalImpact: 'none',
                    affectedServices: [],
                    downtime: 0
                },
                resolution: {
                    preventionMeasures: [],
                    lessonsLearned: []
                }
            };
            
            this._incidents.set(incidentId, incident);
            await this.saveIncidents();
            
            // Log incident creation
            await AuditLogger.logEvent({
                eventType: AuditEventType.SECURITY_VIOLATION,
                action: 'incident_created',
                result: 'success',
                riskLevel: this.mapSeverityToRiskLevel(severity),
                details: {
                    incidentId,
                    title,
                    severity,
                    triggerId,
                    metadata: { 
                        component: 'IncidentResponseManager',
                        incidentCreated: true
                    }
                }
            });
            
            // Trigger automatic response if configured
            if (triggerId) {
                await this.executeAutomaticResponse(incidentId, triggerId);
            }
            
            // Show VS Code notification for high-severity incidents
            if (severity === 'critical' || severity === 'high') {
                const action = await vscode.window.showErrorMessage(
                    `Security Incident: ${title}`,
                    'View Details',
                    'Acknowledge'
                );
                
                if (action === 'View Details') {
                    // Could open incident details panel
                }
            }
            
            return incidentId;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'incident_creation',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    title,
                    severity,
                    metadata: { phase: 'incident_creation' }
                }
            });
            
            throw new Error(`Failed to create incident: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Update incident status
     */
    static async updateIncident(
        incidentId: string,
        updates: Partial<Pick<SecurityIncident, 'status' | 'description' | 'affectedResources' | 'affectedUsers' | 'impact'>>
    ): Promise<boolean> {
        const incident = this._incidents.get(incidentId);
        if (!incident) {
            return false;
        }
        
        // Update incident
        Object.assign(incident, updates);
        incident.updatedAt = new Date();
        
        // Add timeline entry
        incident.timeline.push({
            timestamp: new Date(),
            type: 'update',
            description: `Incident updated: ${Object.keys(updates).join(', ')}`,
            actor: 'system'
        });
        
        await this.saveIncidents();
        
        await AuditLogger.logEvent({
            eventType: AuditEventType.CONFIG_UPDATE,
            action: 'incident_updated',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                incidentId,
                updates: Object.keys(updates),
                newStatus: updates.status,
                metadata: { component: 'IncidentResponseManager' }
            }
        });
        
        return true;
    }
    
    /**
     * Resolve incident
     */
    static async resolveIncident(
        incidentId: string,
        resolution: string,
        rootCause?: string,
        preventionMeasures?: string[]
    ): Promise<boolean> {
        const incident = this._incidents.get(incidentId);
        if (!incident) {
            return false;
        }
        
        incident.status = 'resolved';
        incident.updatedAt = new Date();
        incident.resolution.resolvedAt = new Date();
        incident.resolution.resolvedBy = 'system';
        incident.resolution.resolution = resolution;
        incident.resolution.rootCause = rootCause;
        incident.resolution.preventionMeasures = preventionMeasures || [];
        
        // Calculate response effectiveness
        const responseTime = incident.resolution.resolvedAt.getTime() - incident.createdAt.getTime();
        incident.response.totalResponseTime = responseTime;
        incident.response.effectiveness = this.calculateResponseEffectiveness(incident);
        
        // Add timeline entry
        incident.timeline.push({
            timestamp: new Date(),
            type: 'resolution',
            description: `Incident resolved: ${resolution}`,
            actor: 'system',
            details: { rootCause, responseTime }
        });
        
        await this.saveIncidents();
        
        await AuditLogger.logEvent({
            eventType: AuditEventType.CONFIG_UPDATE,
            action: 'incident_resolved',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                incidentId,
                resolution,
                rootCause,
                responseTime,
                effectiveness: incident.response.effectiveness,
                metadata: { 
                    component: 'IncidentResponseManager',
                    incidentResolved: true
                }
            }
        });
        
        return true;
    }
    
    /**
     * Execute automatic response
     */
    private static async executeAutomaticResponse(incidentId: string, triggerId: string): Promise<void> {
        const trigger = this._triggers.get(triggerId);
        const incident = this._incidents.get(incidentId);
        
        if (!trigger || !incident || !trigger.autoResponse) {
            return;
        }
        
        // Sort actions by priority (higher priority first)
        const actions = trigger.responseActions
            .filter(action => action.enabled)
            .sort((a, b) => b.priority - a.priority);
        
        for (const action of actions) {
            const execution: IncidentResponseExecution = {
                actionId: action.id,
                actionType: action.type,
                startedAt: new Date(),
                status: 'pending',
                duration: 0
            };
            
            incident.response.actionsExecuted.push(execution);
            this._responseQueue.push(execution);
        }
        
        incident.status = 'mitigating';
        incident.timeline.push({
            timestamp: new Date(),
            type: 'action',
            description: `Automatic response initiated: ${actions.length} actions queued`,
            actor: 'system'
        });
        
        await this.saveIncidents();
    }
    
    /**
     * Start response processor
     */
    private static startResponseProcessor(): void {
        setInterval(async () => {
            if (this._processingResponse || this._responseQueue.length === 0) {
                return;
            }
            
            this._processingResponse = true;
            
            try {
                const execution = this._responseQueue.shift();
                if (execution) {
                    await this.executeResponseAction(execution);
                }
            } catch (error) {
                console.error('[Security] Response processing error:', error);
            } finally {
                this._processingResponse = false;
            }
        }, 1000); // Check every second
    }
    
    /**
     * Execute response action
     */
    private static async executeResponseAction(execution: IncidentResponseExecution): Promise<void> {
        execution.status = 'running';
        const startTime = Date.now();
        
        try {
            switch (execution.actionType) {
                case 'terminate_session':
                    await this.executeTerminateSession(execution);
                    break;
                case 'disable_user':
                    await this.executeDisableUser(execution);
                    break;
                case 'block_ip':
                    await this.executeBlockIP(execution);
                    break;
                case 'alert_admin':
                    await this.executeAlertAdmin(execution);
                    break;
                case 'quarantine_resource':
                    await this.executeQuarantineResource(execution);
                    break;
                case 'backup_logs':
                    await this.executeBackupLogs(execution);
                    break;
                case 'notify_external':
                    await this.executeNotifyExternal(execution);
                    break;
                default:
                    throw new Error(`Unknown action type: ${execution.actionType}`);
            }
            
            execution.status = 'completed';
            execution.completedAt = new Date();
            
        } catch (error) {
            execution.status = 'failed';
            execution.error = error instanceof Error ? error.message : String(error);
        } finally {
            execution.duration = Date.now() - startTime;
            
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'incident_response_action',
                result: execution.status === 'completed' ? 'success' : 'failure',
                riskLevel: execution.status === 'failed' ? RiskLevel.MEDIUM : RiskLevel.LOW,
                details: {
                    actionId: execution.actionId,
                    actionType: execution.actionType,
                    status: execution.status,
                    duration: execution.duration,
                    error: execution.error,
                    metadata: { component: 'IncidentResponseManager' }
                }
            });
        }
    }
    
    /**
     * Execute terminate session action
     */
    private static async executeTerminateSession(execution: IncidentResponseExecution): Promise<void> {
        const sessions = SessionManager.getActiveSessions();
        const highRiskSessions = sessions.filter(session => session.riskScore > 70);
        
        for (const session of highRiskSessions) {
            await SessionManager.terminateSession(session.sessionId, 'incident_response');
        }
        
        execution.result = { terminatedSessions: highRiskSessions.length };
    }
    
    /**
     * Execute disable user action
     */
    private static async executeDisableUser(execution: IncidentResponseExecution): Promise<void> {
        // This would integrate with actual user management system
        // For now, we'll log the action
        execution.result = { action: 'user_disable_logged', reason: 'security_incident' };
    }
    
    /**
     * Execute block IP action
     */
    private static async executeBlockIP(execution: IncidentResponseExecution): Promise<void> {
        // This would integrate with network security systems
        // For now, we'll log the action
        execution.result = { action: 'ip_block_logged', target: 'suspicious_ips' };
    }
    
    /**
     * Execute alert admin action
     */
    private static async executeAlertAdmin(execution: IncidentResponseExecution): Promise<void> {
        const message = execution.actionId.includes('message') ? 
            String(execution.actionId) : 'Security incident requires attention';
        
        // Show VS Code notification
        const urgency = execution.actionId.includes('urgency') ? 'critical' : 'warning';
        
        if (urgency === 'critical') {
            await vscode.window.showErrorMessage(`🚨 SECURITY ALERT: ${message}`, 'View Incidents');
        } else {
            await vscode.window.showWarningMessage(`⚠️ Security Alert: ${message}`, 'View Incidents');
        }
        
        execution.result = { alerted: true, message, urgency };
    }
    
    /**
     * Execute quarantine resource action
     */
    private static async executeQuarantineResource(execution: IncidentResponseExecution): Promise<void> {
        // This would implement actual resource quarantine
        // For now, we'll log the action and potentially terminate risky sessions
        
        const sessions = SessionManager.getActiveSessions();
        const riskyCount = sessions.filter(s => s.riskScore > 50).length;
        
        execution.result = { 
            action: 'quarantine_initiated',
            riskySessionsFound: riskyCount,
            quarantineScope: 'high_risk_resources'
        };
    }
    
    /**
     * Execute backup logs action
     */
    private static async executeBackupLogs(execution: IncidentResponseExecution): Promise<void> {
        // This would implement actual log backup
        try {
            const recentEvents = await AuditLogger.getRecentEvents(60); // Last hour
            execution.result = { 
                action: 'logs_backed_up',
                eventCount: recentEvents.length,
                backupTimestamp: new Date().toISOString()
            };
        } catch (error) {
            throw new Error(`Log backup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Execute notify external action
     */
    private static async executeNotifyExternal(execution: IncidentResponseExecution): Promise<void> {
        // This would integrate with external notification systems (email, webhooks, etc.)
        execution.result = { 
            action: 'external_notification_sent',
            channels: ['internal_log'],
            timestamp: new Date().toISOString()
        };
    }
    
    /**
     * Check incident triggers
     */
    private static async checkIncidentTriggers(): Promise<void> {
        const now = new Date();
        
        for (const trigger of this._triggers.values()) {
            if (!trigger.enabled) continue;
            
            // Check cooldown period
            if (trigger.lastTriggered) {
                const timeSinceLastTrigger = (now.getTime() - trigger.lastTriggered.getTime()) / (1000 * 60);
                if (timeSinceLastTrigger < trigger.cooldownPeriod) {
                    continue;
                }
            }
            
            // Check if conditions are met
            const conditionsMet = await this.evaluateConditions(trigger.conditions);
            
            if (conditionsMet) {
                trigger.lastTriggered = now;
                
                // Create incident
                await this.createIncident(
                    trigger.name,
                    `Automated incident created by trigger: ${trigger.description}`,
                    trigger.severity,
                    trigger.id
                );
            }
        }
    }
    
    /**
     * Evaluate trigger conditions
     */
    private static async evaluateConditions(conditions: IncidentCondition[]): Promise<boolean> {
        for (const condition of conditions) {
            const result = await this.evaluateCondition(condition);
            if (!result) {
                return false; // All conditions must be met
            }
        }
        return conditions.length > 0;
    }
    
    /**
     * Evaluate single condition
     */
    private static async evaluateCondition(condition: IncidentCondition): Promise<boolean> {
        try {
            switch (condition.type) {
                case 'event_count':
                    return await this.evaluateEventCountCondition(condition);
                case 'event_pattern':
                    return await this.evaluateEventPatternCondition(condition);
                case 'metric_threshold':
                    return await this.evaluateMetricThresholdCondition(condition);
                case 'time_based':
                    return this.evaluateTimeBasedCondition(condition);
                case 'user_behavior':
                    return await this.evaluateUserBehaviorCondition(condition);
                default:
                    return false;
            }
        } catch (error) {
            console.error(`[Security] Error evaluating condition ${condition.type}:`, error);
            return false;
        }
    }
    
    /**
     * Evaluate event count condition
     */
    private static async evaluateEventCountCondition(condition: IncidentCondition): Promise<boolean> {
        const events = await AuditLogger.getRecentEvents(condition.timeWindow);
        const count = events.length;
        
        switch (condition.operator) {
            case 'greater_than':
                return count > condition.value;
            case 'less_than':
                return count < condition.value;
            case 'equals':
                return count === condition.value;
            default:
                return false;
        }
    }
    
    /**
     * Evaluate event pattern condition
     */
    private static async evaluateEventPatternCondition(condition: IncidentCondition): Promise<boolean> {
        const events = await AuditLogger.getRecentEvents(condition.timeWindow);
        const pattern = new RegExp(condition.value);
        
        return events.some(event => {
            const searchText = `${event.action} ${JSON.stringify(event.details)}`;
            return pattern.test(searchText);
        });
    }
    
    /**
     * Evaluate metric threshold condition
     */
    private static async evaluateMetricThresholdCondition(condition: IncidentCondition): Promise<boolean> {
        const metricName = condition.metadata?.metric;
        if (!metricName) return false;
        
        // Get metric value based on metric name
        let metricValue = 0;
        
        switch (metricName) {
            case 'critical_alerts':
                const alerts = ThreatDetectionEngine.getActiveAlerts();
                metricValue = alerts.filter(a => a.severity === 'critical').length;
                break;
            case 'data_access_volume':
                const dataEvents = await AuditLogger.getRecentEvents(condition.timeWindow, {
                    eventTypes: [AuditEventType.DATA_READ, AuditEventType.DATA_EXPORT]
                });
                metricValue = dataEvents.length;
                break;
            default:
                return false;
        }
        
        switch (condition.operator) {
            case 'greater_than':
                return metricValue > condition.value;
            case 'less_than':
                return metricValue < condition.value;
            case 'equals':
                return metricValue === condition.value;
            default:
                return false;
        }
    }
    
    /**
     * Evaluate time-based condition
     */
    private static evaluateTimeBasedCondition(condition: IncidentCondition): boolean {
        const now = new Date();
        const hour = now.getHours();
        const day = now.getDay();
        
        // Example: check for off-hours activity
        if (condition.value === 'off_hours') {
            return (hour < 6 || hour > 22) || (day === 0 || day === 6);
        }
        
        return false;
    }
    
    /**
     * Evaluate user behavior condition
     */
    private static async evaluateUserBehaviorCondition(condition: IncidentCondition): Promise<boolean> {
        // This would implement sophisticated user behavior analysis
        // For now, return false as placeholder
        return false;
    }
    
    /**
     * Calculate response effectiveness
     */
    private static calculateResponseEffectiveness(incident: SecurityIncident): number {
        const completedActions = incident.response.actionsExecuted.filter(a => a.status === 'completed');
        const totalActions = incident.response.actionsExecuted.length;
        
        if (totalActions === 0) return 0;
        
        const completionRate = (completedActions.length / totalActions) * 100;
        const avgResponseTime = completedActions.reduce((sum, action) => sum + action.duration, 0) / completedActions.length;
        
        // Factor in response time (faster is better)
        const timeScore = Math.max(0, 100 - (avgResponseTime / 1000)); // Normalize to seconds
        
        return Math.round((completionRate * 0.7) + (timeScore * 0.3));
    }
    
    /**
     * Get active incidents
     */
    static getActiveIncidents(): SecurityIncident[] {
        return Array.from(this._incidents.values())
            .filter(incident => ['detected', 'investigating', 'mitigating'].includes(incident.status))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
    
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
    } {
        const incidents = Array.from(this._incidents.values());
        const active = incidents.filter(i => ['detected', 'investigating', 'mitigating'].includes(i.status));
        const resolved = incidents.filter(i => i.status === 'resolved');
        const critical = incidents.filter(i => i.severity === 'critical');
        
        const avgResponseTime = resolved.length > 0 ?
            resolved.reduce((sum, i) => sum + i.response.totalResponseTime, 0) / resolved.length : 0;
        
        const avgEffectiveness = resolved.length > 0 ?
            resolved.reduce((sum, i) => sum + i.response.effectiveness, 0) / resolved.length : 0;
        
        return {
            total: incidents.length,
            active: active.length,
            resolved: resolved.length,
            critical: critical.length,
            averageResponseTime: Math.round(avgResponseTime),
            effectiveness: Math.round(avgEffectiveness)
        };
    }
    
    /**
     * Map severity to risk level
     */
    private static mapSeverityToRiskLevel(severity: string): RiskLevel {
        switch (severity) {
            case 'critical':
                return RiskLevel.CRITICAL;
            case 'high':
                return RiskLevel.HIGH;
            case 'medium':
                return RiskLevel.MEDIUM;
            case 'low':
            default:
                return RiskLevel.LOW;
        }
    }
    
    /**
     * Initialize triggers
     */
    private static initializeTriggers(): void {
        this._triggers.clear();
        
        for (const trigger of this.INCIDENT_TRIGGERS) {
            this._triggers.set(trigger.id, { ...trigger });
        }
    }
    
    /**
     * Start incident monitoring
     */
    private static startIncidentMonitoring(): void {
        // Check for incidents every 2 minutes
        this._monitoringInterval = setInterval(async () => {
            try {
                await this.checkIncidentTriggers();
            } catch (error) {
                console.error('[Security] Incident monitoring error:', error);
            }
        }, 2 * 60 * 1000); // 2 minutes
    }
    
    /**
     * Save incidents to storage
     */
    private static async saveIncidents(): Promise<void> {
        try {
            const incidentsData = Array.from(this._incidents.entries()).map(([id, incident]) => [
                id,
                {
                    ...incident,
                    createdAt: incident.createdAt.toISOString(),
                    updatedAt: incident.updatedAt.toISOString(),
                    timeline: incident.timeline.map(entry => ({
                        ...entry,
                        timestamp: entry.timestamp.toISOString()
                    })),
                    response: {
                        ...incident.response,
                        actionsExecuted: incident.response.actionsExecuted.map(exec => ({
                            ...exec,
                            startedAt: exec.startedAt.toISOString(),
                            completedAt: exec.completedAt?.toISOString()
                        }))
                    },
                    resolution: {
                        ...incident.resolution,
                        resolvedAt: incident.resolution.resolvedAt?.toISOString()
                    }
                }
            ]);
            
            await this.context.globalState.update('security_incidents', incidentsData);
        } catch (error) {
            console.error('[Security] Failed to save incidents:', error);
        }
    }
    
    /**
     * Load incidents from storage
     */
    private static async loadIncidents(): Promise<void> {
        try {
            const incidentsData = this.context.globalState.get<Array<[string, any]>>('security_incidents');
            
            if (incidentsData) {
                this._incidents.clear();
                
                for (const [id, incidentData] of incidentsData) {
                    const incident: SecurityIncident = {
                        ...incidentData,
                        createdAt: new Date(incidentData.createdAt),
                        updatedAt: new Date(incidentData.updatedAt),
                        timeline: incidentData.timeline.map((entry: any) => ({
                            ...entry,
                            timestamp: new Date(entry.timestamp)
                        })),
                        response: {
                            ...incidentData.response,
                            actionsExecuted: incidentData.response.actionsExecuted.map((exec: any) => ({
                                ...exec,
                                startedAt: new Date(exec.startedAt),
                                completedAt: exec.completedAt ? new Date(exec.completedAt) : undefined
                            }))
                        },
                        resolution: {
                            ...incidentData.resolution,
                            resolvedAt: incidentData.resolution.resolvedAt ? 
                                new Date(incidentData.resolution.resolvedAt) : undefined
                        }
                    };
                    
                    this._incidents.set(id, incident);
                }
            }
        } catch (error) {
            console.error('[Security] Failed to load incidents:', error);
        }
    }
    
    /**
     * Cleanup resources
     */
    static dispose(): void {
        if (this._monitoringInterval) {
            clearInterval(this._monitoringInterval);
            this._monitoringInterval = undefined;
        }
        
        this.saveIncidents();
    }
}