import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

export enum AuditEventType {
    // Authentication events
    AUTH_LOGIN = 'auth.login',
    AUTH_LOGOUT = 'auth.logout',
    AUTH_TOKEN_REFRESH = 'auth.token_refresh',
    AUTH_FAILURE = 'auth.failure',
    
    // Data access events
    DATA_READ = 'data.read',
    DATA_SEARCH = 'data.search',
    DATA_EXPORT = 'data.export',
    
    // Configuration events
    CONFIG_UPDATE = 'config.update',
    CONFIG_VIEW = 'config.view',
    CONFIG_TEST = 'config.test',
    
    // Security events
    SECURITY_VIOLATION = 'security.violation',
    PERMISSION_DENIED = 'security.permission_denied',
    SUSPICIOUS_ACTIVITY = 'security.suspicious_activity',
    CREDENTIAL_ACCESS = 'security.credential_access',
    
    // Tool events
    TOOL_INVOCATION = 'tool.invocation',
    TOOL_ERROR = 'tool.error',
    
    // System events
    SYSTEM_ERROR = 'system.error',
    SYSTEM_STARTUP = 'system.startup',
    SYSTEM_SHUTDOWN = 'system.shutdown'
}

export enum RiskLevel {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
    CRITICAL = 'critical'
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
        [key: string]: any; // Allow additional properties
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
    topUsers: Array<{ userId: string; count: number }>;
    timeRange: { start: Date; end: Date };
}

export class AuditLogger {
    private static readonly MAX_LOG_SIZE = 10 * 1024 * 1024; // 10MB
    private static readonly LOG_RETENTION_DAYS = 90;
    private static readonly LOG_ROTATION_SIZE = 5 * 1024 * 1024; // 5MB
    
    private static _context: vscode.ExtensionContext | undefined;
    private static _currentSessionId: string = crypto.randomUUID();
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this._currentSessionId = crypto.randomUUID();
        
        // Log system startup
        this.logEvent({
            eventType: AuditEventType.SYSTEM_STARTUP,
            action: 'extension_activated',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                metadata: {
                    version: context.extension.packageJSON.version,
                    vscodeVersion: vscode.version
                }
            }
        });
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('AuditLogger not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Log an audit event
     */
    static async logEvent(event: Partial<AuditEvent>): Promise<void> {
        try {
            const fullEvent: AuditEvent = {
                id: crypto.randomUUID(),
                timestamp: new Date(),
                userId: await this.getCurrentUserId(),
                sessionId: this._currentSessionId,
                action: 'unknown',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {},
                ...event
            } as AuditEvent;
            
            // Validate and sanitize event
            const sanitizedEvent = this.sanitizeEvent(fullEvent);
            
            // Write to log file
            await this.writeToLog(sanitizedEvent);
            
            // Check for high-risk events
            if (sanitizedEvent.riskLevel === RiskLevel.HIGH || 
                sanitizedEvent.riskLevel === RiskLevel.CRITICAL) {
                await this.handleHighRiskEvent(sanitizedEvent);
            }
            
            // Rotate logs if needed
            await this.rotateLogsIfNeeded();
            
        } catch (error) {
            console.error('[Security] Failed to log audit event:', error);
            // Don't re-throw to avoid breaking application flow
        }
    }
    
    /**
     * Get recent audit events
     */
    static async getRecentEvents(
        minutes: number = 60,
        filters?: AuditFilters
    ): Promise<AuditEvent[]> {
        try {
            const logPath = this.getLogPath();
            const exists = await this.fileExists(logPath);
            
            if (!exists) {
                return [];
            }
            
            const content = await fs.readFile(logPath, 'utf-8');
            const lines = content.trim().split('\n').filter(line => line.trim());
            
            const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);
            const events: AuditEvent[] = [];
            
            for (const line of lines) {
                try {
                    const event = JSON.parse(line);
                    const eventTime = new Date(event.timestamp);
                    
                    if (eventTime > cutoffTime) {
                        if (!filters || this.matchesFilters(event, filters)) {
                            events.push(event);
                        }
                    }
                } catch {
                    // Skip malformed lines
                }
            }
            
            return events.sort((a, b) => 
                new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
            
        } catch (error) {
            console.error('[Security] Failed to get recent events:', error);
            return [];
        }
    }
    
    /**
     * Generate audit summary for a time period
     */
    static async generateSummary(
        startDate: Date,
        endDate: Date,
        filters?: AuditFilters
    ): Promise<AuditSummary> {
        try {
            const events = await this.getEventsInRange(startDate, endDate, filters);
            
            const summary: AuditSummary = {
                totalEvents: events.length,
                eventsByType: {},
                eventsByService: {},
                eventsByRisk: {},
                successRate: 0,
                topUsers: [],
                timeRange: { start: startDate, end: endDate }
            };
            
            // Calculate metrics
            let successCount = 0;
            const userCounts: Record<string, number> = {};
            
            for (const event of events) {
                // Count by type
                summary.eventsByType[event.eventType] = 
                    (summary.eventsByType[event.eventType] || 0) + 1;
                
                // Count by service
                if (event.service) {
                    summary.eventsByService[event.service] = 
                        (summary.eventsByService[event.service] || 0) + 1;
                }
                
                // Count by risk level
                summary.eventsByRisk[event.riskLevel] = 
                    (summary.eventsByRisk[event.riskLevel] || 0) + 1;
                
                // Count successes
                if (event.result === 'success') {
                    successCount++;
                }
                
                // Count by user
                userCounts[event.userId] = (userCounts[event.userId] || 0) + 1;
            }
            
            // Calculate success rate
            summary.successRate = events.length > 0 ? 
                (successCount / events.length) * 100 : 0;
            
            // Get top users
            summary.topUsers = Object.entries(userCounts)
                .map(([userId, count]) => ({ userId, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 10);
            
            return summary;
            
        } catch (error) {
            console.error('[Security] Failed to generate audit summary:', error);
            throw new Error(`Failed to generate audit summary: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Clear old log files based on retention policy
     */
    static async cleanupOldLogs(): Promise<void> {
        try {
            const logDir = this.getLogDirectory();
            const files = await fs.readdir(logDir);
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - this.LOG_RETENTION_DAYS);
            
            for (const file of files) {
                if (file.startsWith('audit-') && file.endsWith('.log')) {
                    const filePath = path.join(logDir, file);
                    const stats = await fs.stat(filePath);
                    
                    if (stats.mtime < cutoffDate) {
                        await fs.unlink(filePath);
                        console.log(`[Security] Deleted old audit log: ${file}`);
                    }
                }
            }
        } catch (error) {
            console.error('[Security] Failed to cleanup old logs:', error);
        }
    }
    
    private static async writeToLog(event: AuditEvent): Promise<void> {
        const logPath = this.getLogPath();
        const logEntry = JSON.stringify(event) + '\n';
        
        // Ensure log directory exists
        await this.ensureLogDirectory();
        
        // Append to log file with restricted permissions
        await fs.appendFile(logPath, logEntry, { mode: 0o600 });
    }
    
    private static async rotateLogsIfNeeded(): Promise<void> {
        try {
            const logPath = this.getLogPath();
            const exists = await this.fileExists(logPath);
            
            if (!exists) {
                return;
            }
            
            const stats = await fs.stat(logPath);
            
            if (stats.size > this.LOG_ROTATION_SIZE) {
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const rotatedPath = logPath.replace('.log', `-${timestamp}.log`);
                
                await fs.rename(logPath, rotatedPath);
                console.log(`[Security] Rotated audit log to: ${rotatedPath}`);
            }
        } catch (error) {
            console.error('[Security] Failed to rotate logs:', error);
        }
    }
    
    private static async handleHighRiskEvent(event: AuditEvent): Promise<void> {
        try {
            // Log to VS Code output channel for immediate visibility
            const outputChannel = vscode.window.createOutputChannel('NexaDev Security');
            outputChannel.appendLine(`[${event.timestamp.toISOString()}] HIGH RISK EVENT: ${event.eventType}`);
            outputChannel.appendLine(`User: ${event.userId}`);
            outputChannel.appendLine(`Action: ${event.action}`);
            outputChannel.appendLine(`Details: ${JSON.stringify(event.details, null, 2)}`);
            outputChannel.show(true);
            
            // Store in high-risk events log
            const highRiskLogPath = this.getHighRiskLogPath();
            const logEntry = JSON.stringify(event) + '\n';
            await fs.appendFile(highRiskLogPath, logEntry, { mode: 0o600 });
            
        } catch (error) {
            console.error('[Security] Failed to handle high-risk event:', error);
        }
    }
    
    private static sanitizeEvent(event: AuditEvent): AuditEvent {
        // Remove or mask sensitive data
        const sanitized = { ...event };
        
        // Mask potential passwords or tokens in details
        if (sanitized.details.metadata) {
            const metadata = { ...sanitized.details.metadata };
            
            for (const [key, value] of Object.entries(metadata)) {
                if (typeof value === 'string' && 
                    (key.toLowerCase().includes('password') || 
                     key.toLowerCase().includes('token') ||
                     key.toLowerCase().includes('secret'))) {
                    metadata[key] = '***MASKED***';
                }
            }
            
            sanitized.details.metadata = metadata;
        }
        
        return sanitized;
    }
    
    private static matchesFilters(event: AuditEvent, filters: AuditFilters): boolean {
        if (filters.eventTypes && !filters.eventTypes.includes(event.eventType)) {
            return false;
        }
        
        if (filters.services && event.service && !filters.services.includes(event.service)) {
            return false;
        }
        
        if (filters.riskLevels && !filters.riskLevels.includes(event.riskLevel)) {
            return false;
        }
        
        if (filters.results && !filters.results.includes(event.result)) {
            return false;
        }
        
        if (filters.userId && event.userId !== filters.userId) {
            return false;
        }
        
        return true;
    }
    
    private static async getEventsInRange(
        startDate: Date,
        endDate: Date,
        filters?: AuditFilters
    ): Promise<AuditEvent[]> {
        const logPath = this.getLogPath();
        const exists = await this.fileExists(logPath);
        
        if (!exists) {
            return [];
        }
        
        const content = await fs.readFile(logPath, 'utf-8');
        const lines = content.trim().split('\n').filter(line => line.trim());
        const events: AuditEvent[] = [];
        
        for (const line of lines) {
            try {
                const event = JSON.parse(line);
                const eventTime = new Date(event.timestamp);
                
                if (eventTime >= startDate && eventTime <= endDate) {
                    if (!filters || this.matchesFilters(event, filters)) {
                        events.push(event);
                    }
                }
            } catch {
                // Skip malformed lines
            }
        }
        
        return events;
    }
    
    private static async getCurrentUserId(): Promise<string> {
        // Use VS Code's session ID or machine ID as user identifier
        return vscode.env.machineId.substring(0, 8);
    }
    
    private static getLogPath(): string {
        const logDir = this.getLogDirectory();
        return path.join(logDir, 'audit.log');
    }
    
    private static getHighRiskLogPath(): string {
        const logDir = this.getLogDirectory();
        return path.join(logDir, 'audit-high-risk.log');
    }
    
    private static getLogDirectory(): string {
        return path.join(this.context.globalStorageUri.fsPath, 'logs');
    }
    
    private static async ensureLogDirectory(): Promise<void> {
        const logDir = this.getLogDirectory();
        try {
            await fs.mkdir(logDir, { recursive: true, mode: 0o700 });
        } catch (error) {
            if ((error as any).code !== 'EEXIST') {
                throw error;
            }
        }
    }
    
    private static async fileExists(filePath: string): Promise<boolean> {
        try {
            await fs.access(filePath);
            return true;
        } catch {
            return false;
        }
    }
}