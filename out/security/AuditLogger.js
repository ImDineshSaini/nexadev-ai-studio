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
exports.AuditLogger = exports.RiskLevel = exports.AuditEventType = void 0;
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
const crypto = __importStar(require("crypto"));
var AuditEventType;
(function (AuditEventType) {
    // Authentication events
    AuditEventType["AUTH_LOGIN"] = "auth.login";
    AuditEventType["AUTH_LOGOUT"] = "auth.logout";
    AuditEventType["AUTH_TOKEN_REFRESH"] = "auth.token_refresh";
    AuditEventType["AUTH_FAILURE"] = "auth.failure";
    // Data access events
    AuditEventType["DATA_READ"] = "data.read";
    AuditEventType["DATA_SEARCH"] = "data.search";
    AuditEventType["DATA_EXPORT"] = "data.export";
    // Configuration events
    AuditEventType["CONFIG_UPDATE"] = "config.update";
    AuditEventType["CONFIG_VIEW"] = "config.view";
    AuditEventType["CONFIG_TEST"] = "config.test";
    // Security events
    AuditEventType["SECURITY_VIOLATION"] = "security.violation";
    AuditEventType["PERMISSION_DENIED"] = "security.permission_denied";
    AuditEventType["SUSPICIOUS_ACTIVITY"] = "security.suspicious_activity";
    AuditEventType["CREDENTIAL_ACCESS"] = "security.credential_access";
    // Tool events
    AuditEventType["TOOL_INVOCATION"] = "tool.invocation";
    AuditEventType["TOOL_ERROR"] = "tool.error";
    // System events
    AuditEventType["SYSTEM_ERROR"] = "system.error";
    AuditEventType["SYSTEM_STARTUP"] = "system.startup";
    AuditEventType["SYSTEM_SHUTDOWN"] = "system.shutdown";
})(AuditEventType || (exports.AuditEventType = AuditEventType = {}));
var RiskLevel;
(function (RiskLevel) {
    RiskLevel["LOW"] = "low";
    RiskLevel["MEDIUM"] = "medium";
    RiskLevel["HIGH"] = "high";
    RiskLevel["CRITICAL"] = "critical";
})(RiskLevel || (exports.RiskLevel = RiskLevel = {}));
class AuditLogger {
    static MAX_LOG_SIZE = 10 * 1024 * 1024; // 10MB
    static LOG_RETENTION_DAYS = 90;
    static LOG_ROTATION_SIZE = 5 * 1024 * 1024; // 5MB
    static _context;
    static _currentSessionId = crypto.randomUUID();
    static initialize(context) {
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
    static get context() {
        if (!this._context) {
            throw new Error('AuditLogger not initialized. Call initialize() first.');
        }
        return this._context;
    }
    /**
     * Log an audit event
     */
    static async logEvent(event) {
        try {
            const fullEvent = {
                id: crypto.randomUUID(),
                timestamp: new Date(),
                userId: await this.getCurrentUserId(),
                sessionId: this._currentSessionId,
                action: 'unknown',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {},
                ...event
            };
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
        }
        catch (error) {
            console.error('[Security] Failed to log audit event:', error);
            // Don't re-throw to avoid breaking application flow
        }
    }
    /**
     * Get recent audit events
     */
    static async getRecentEvents(minutes = 60, filters) {
        try {
            const logPath = this.getLogPath();
            const exists = await this.fileExists(logPath);
            if (!exists) {
                return [];
            }
            const content = await fs.readFile(logPath, 'utf-8');
            const lines = content.trim().split('\n').filter(line => line.trim());
            const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);
            const events = [];
            for (const line of lines) {
                try {
                    const event = JSON.parse(line);
                    const eventTime = new Date(event.timestamp);
                    if (eventTime > cutoffTime) {
                        if (!filters || this.matchesFilters(event, filters)) {
                            events.push(event);
                        }
                    }
                }
                catch {
                    // Skip malformed lines
                }
            }
            return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        }
        catch (error) {
            console.error('[Security] Failed to get recent events:', error);
            return [];
        }
    }
    /**
     * Generate audit summary for a time period
     */
    static async generateSummary(startDate, endDate, filters) {
        try {
            const events = await this.getEventsInRange(startDate, endDate, filters);
            const summary = {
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
            const userCounts = {};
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
        }
        catch (error) {
            console.error('[Security] Failed to generate audit summary:', error);
            throw new Error(`Failed to generate audit summary: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Clear old log files based on retention policy
     */
    static async cleanupOldLogs() {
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
        }
        catch (error) {
            console.error('[Security] Failed to cleanup old logs:', error);
        }
    }
    static async writeToLog(event) {
        const logPath = this.getLogPath();
        const logEntry = JSON.stringify(event) + '\n';
        // Ensure log directory exists
        await this.ensureLogDirectory();
        // Append to log file with restricted permissions
        await fs.appendFile(logPath, logEntry, { mode: 0o600 });
    }
    static async rotateLogsIfNeeded() {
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
        }
        catch (error) {
            console.error('[Security] Failed to rotate logs:', error);
        }
    }
    static async handleHighRiskEvent(event) {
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
        }
        catch (error) {
            console.error('[Security] Failed to handle high-risk event:', error);
        }
    }
    static sanitizeEvent(event) {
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
    static matchesFilters(event, filters) {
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
    static async getEventsInRange(startDate, endDate, filters) {
        const logPath = this.getLogPath();
        const exists = await this.fileExists(logPath);
        if (!exists) {
            return [];
        }
        const content = await fs.readFile(logPath, 'utf-8');
        const lines = content.trim().split('\n').filter(line => line.trim());
        const events = [];
        for (const line of lines) {
            try {
                const event = JSON.parse(line);
                const eventTime = new Date(event.timestamp);
                if (eventTime >= startDate && eventTime <= endDate) {
                    if (!filters || this.matchesFilters(event, filters)) {
                        events.push(event);
                    }
                }
            }
            catch {
                // Skip malformed lines
            }
        }
        return events;
    }
    static async getCurrentUserId() {
        // Use VS Code's session ID or machine ID as user identifier
        return vscode.env.machineId.substring(0, 8);
    }
    static getLogPath() {
        const logDir = this.getLogDirectory();
        return path.join(logDir, 'audit.log');
    }
    static getHighRiskLogPath() {
        const logDir = this.getLogDirectory();
        return path.join(logDir, 'audit-high-risk.log');
    }
    static getLogDirectory() {
        return path.join(this.context.globalStorageUri.fsPath, 'logs');
    }
    static async ensureLogDirectory() {
        const logDir = this.getLogDirectory();
        try {
            await fs.mkdir(logDir, { recursive: true, mode: 0o700 });
        }
        catch (error) {
            if (error.code !== 'EEXIST') {
                throw error;
            }
        }
    }
    static async fileExists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        }
        catch {
            return false;
        }
    }
}
exports.AuditLogger = AuditLogger;
//# sourceMappingURL=AuditLogger.js.map