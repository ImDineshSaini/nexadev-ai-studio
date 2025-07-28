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
exports.AccessControlManager = exports.SecurityError = void 0;
const vscode = __importStar(require("vscode"));
const AuditLogger_1 = require("./AuditLogger");
class SecurityError extends Error {
    code;
    riskLevel;
    constructor(message, code = 'ACCESS_DENIED', riskLevel = AuditLogger_1.RiskLevel.MEDIUM) {
        super(message);
        this.code = code;
        this.riskLevel = riskLevel;
        this.name = 'SecurityError';
    }
}
exports.SecurityError = SecurityError;
class AccessControlManager {
    static DEFAULT_PERMISSIONS = {
        userId: 'default',
        services: {
            jira: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 50
            },
            confluence: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 50
            },
            gitlab: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 50
            },
            redis: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 100
            },
            postgresql: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 100
            },
            mongodb: {
                read: true,
                write: true,
                admin: false,
                search: true,
                export: false,
                maxResults: 100
            }
        },
        features: {
            crossPlatformQueries: true,
            advancedSearch: false,
            bulkOperations: false,
            auditAccess: false,
            configurationAccess: true
        },
        globalSettings: {
            maxQueriesPerHour: 100,
            maxResultsPerQuery: 50,
            allowOffHoursAccess: true,
            requireApprovalForHighRisk: false
        },
        metadata: {
            createdAt: new Date(),
            lastUpdated: new Date(),
            createdBy: 'system',
            isActive: true
        }
    };
    static _context;
    static _permissionCache = new Map();
    static CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
    static initialize(context) {
        this._context = context;
    }
    static get context() {
        if (!this._context) {
            throw new Error('AccessControlManager not initialized. Call initialize() first.');
        }
        return this._context;
    }
    /**
     * Check if user has permission for a specific operation
     */
    static async checkPermission(service, operation, resource, userId) {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            const hasPermission = this.evaluatePermission(permissions, service, operation, resource);
            // Log permission check
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.PERMISSION_DENIED,
                service,
                resource,
                action: `check_permission_${operation}`,
                result: hasPermission ? 'success' : 'denied',
                riskLevel: hasPermission ? AuditLogger_1.RiskLevel.LOW : AuditLogger_1.RiskLevel.MEDIUM,
                details: {
                    operation,
                    userId: currentUserId,
                    metadata: { permissionCheck: true }
                }
            });
            return hasPermission;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service,
                action: 'check_permission',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    operation,
                    resource,
                    metadata: { phase: 'permission_check' }
                }
            });
            // Fail securely - deny access on error
            return false;
        }
    }
    /**
     * Enforce permission with exception throwing
     */
    static async enforcePermission(service, operation, resource, userId) {
        const hasPermission = await this.checkPermission(service, operation, resource, userId);
        if (!hasPermission) {
            const errorMessage = `Access denied: ${operation} on ${service}${resource ? `:${resource}` : ''}`;
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.PERMISSION_DENIED,
                service,
                resource,
                action: `enforce_permission_${operation}`,
                result: 'denied',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
                details: {
                    operation,
                    userId: userId || await this.getCurrentUserId(),
                    metadata: { enforcement: true, denied: true }
                }
            });
            throw new SecurityError(errorMessage, 'PERMISSION_DENIED', AuditLogger_1.RiskLevel.HIGH);
        }
    }
    /**
     * Check rate limiting
     */
    static async checkRateLimit(service, operation, userId) {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            // Get recent activity for this user
            const recentEvents = await AuditLogger_1.AuditLogger.getRecentEvents(60, {
                userId: currentUserId,
                services: [service]
            });
            // Check hourly rate limit
            const queriesInLastHour = recentEvents.filter(event => event.eventType === AuditLogger_1.AuditEventType.DATA_SEARCH ||
                event.eventType === AuditLogger_1.AuditEventType.DATA_READ).length;
            if (queriesInLastHour >= permissions.globalSettings.maxQueriesPerHour) {
                await AuditLogger_1.AuditLogger.logEvent({
                    eventType: AuditLogger_1.AuditEventType.SECURITY_VIOLATION,
                    service,
                    action: 'rate_limit_exceeded',
                    result: 'denied',
                    riskLevel: AuditLogger_1.RiskLevel.HIGH,
                    details: {
                        userId: currentUserId,
                        queriesInLastHour,
                        limit: permissions.globalSettings.maxQueriesPerHour,
                        metadata: { rateLimitViolation: true }
                    }
                });
                return false;
            }
            return true;
        }
        catch (error) {
            console.error('[Security] Rate limit check failed:', error);
            return false; // Fail securely
        }
    }
    /**
     * Check time-based access restrictions
     */
    static async checkTimeRestrictions(service, userId) {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            const servicePermissions = permissions.services[service];
            if (!servicePermissions?.timeRestrictions) {
                return true; // No restrictions
            }
            const now = new Date();
            const currentHour = now.getHours();
            const currentDay = now.getDay();
            const { startHour, endHour, allowedDays } = servicePermissions.timeRestrictions;
            // Check day restrictions
            if (allowedDays && !allowedDays.includes(currentDay)) {
                return false;
            }
            // Check hour restrictions
            if (startHour !== undefined && endHour !== undefined) {
                if (startHour <= endHour) {
                    // Same day range (e.g., 9-17)
                    if (currentHour < startHour || currentHour > endHour) {
                        return false;
                    }
                }
                else {
                    // Overnight range (e.g., 22-6)
                    if (currentHour < startHour && currentHour > endHour) {
                        return false;
                    }
                }
            }
            return true;
        }
        catch (error) {
            console.error('[Security] Time restriction check failed:', error);
            return true; // Fail open for time restrictions
        }
    }
    /**
     * Get user permissions with caching
     */
    static async getUserPermissions(userId) {
        const currentUserId = userId || await this.getCurrentUserId();
        // Clear cache to force fresh permissions (temporary debug)
        this._permissionCache.clear();
        // Check cache first
        const cached = this._permissionCache.get(currentUserId);
        if (cached && Date.now() < cached.expires) {
            return cached.permissions;
        }
        try {
            // Load from storage
            const stored = await this.context.globalState.get(`permissions_${currentUserId}`);
            let permissions;
            if (stored) {
                permissions = this.migratePermissions(stored);
            }
            else {
                // Create default permissions for new user
                permissions = {
                    ...this.DEFAULT_PERMISSIONS,
                    userId: currentUserId,
                    metadata: {
                        ...this.DEFAULT_PERMISSIONS.metadata,
                        createdAt: new Date()
                    }
                };
                console.log(`[Debug] Creating new permissions for user ${currentUserId}:`, permissions.services);
                await this.saveUserPermissions(permissions);
            }
            // Cache the permissions
            this._permissionCache.set(currentUserId, {
                permissions,
                expires: Date.now() + this.CACHE_DURATION
            });
            return permissions;
        }
        catch (error) {
            console.error('[Security] Failed to get user permissions:', error);
            // Return restrictive default permissions on error
            return {
                ...this.DEFAULT_PERMISSIONS,
                userId: currentUserId,
                services: {
                    jira: { ...this.DEFAULT_PERMISSIONS.services.jira, write: false, admin: false },
                    confluence: { ...this.DEFAULT_PERMISSIONS.services.confluence, write: false, admin: false },
                    gitlab: { ...this.DEFAULT_PERMISSIONS.services.gitlab, write: false, admin: false },
                    redis: { ...this.DEFAULT_PERMISSIONS.services.redis, write: false, admin: false },
                    postgresql: { ...this.DEFAULT_PERMISSIONS.services.postgresql, write: false, admin: false },
                    mongodb: { ...this.DEFAULT_PERMISSIONS.services.mongodb, write: false, admin: false }
                },
                features: {
                    ...this.DEFAULT_PERMISSIONS.features,
                    advancedSearch: false,
                    bulkOperations: false,
                    auditAccess: false
                }
            };
        }
    }
    /**
     * Update user permissions
     */
    static async updateUserPermissions(permissions, updatedBy) {
        try {
            const currentUserId = updatedBy || await this.getCurrentUserId();
            // Update metadata
            permissions.metadata.lastUpdated = new Date();
            permissions.metadata.createdBy = currentUserId;
            // Save to storage
            await this.saveUserPermissions(permissions);
            // Clear cache
            this._permissionCache.delete(permissions.userId);
            // Log permission update
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_UPDATE,
                action: 'update_user_permissions',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                details: {
                    targetUserId: permissions.userId,
                    updatedBy: currentUserId,
                    metadata: { permissionUpdate: true }
                }
            });
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                action: 'update_user_permissions',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    targetUserId: permissions.userId,
                    metadata: { phase: 'permission_update' }
                }
            });
            throw new Error(`Failed to update permissions: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Evaluate if user has specific permission
     */
    static evaluatePermission(permissions, service, operation, resource) {
        if (!permissions.metadata.isActive) {
            return false;
        }
        console.log(`[Debug] Evaluating permission for service: ${service}, operation: ${operation}`);
        console.log(`[Debug] Available services:`, Object.keys(permissions.services));
        const servicePermissions = permissions.services[service];
        if (!servicePermissions) {
            console.log(`[Debug] No permissions found for service: ${service}`);
            return false;
        }
        console.log(`[Debug] Service permissions for ${service}:`, servicePermissions);
        // Check basic operation permissions
        switch (operation) {
            case 'read':
            case 'view':
            case 'get':
                return servicePermissions.read;
            case 'search':
            case 'query':
                return servicePermissions.search;
            case 'write':
            case 'create':
            case 'update':
                return servicePermissions.write;
            case 'admin':
            case 'configure':
                return servicePermissions.admin;
            case 'export':
                return servicePermissions.export;
            default:
                // Default to requiring read permission
                return servicePermissions.read;
        }
    }
    /**
     * Migrate old permission format to new format
     */
    static migratePermissions(stored) {
        // Handle migration from older permission formats
        if (!stored.metadata) {
            stored.metadata = {
                createdAt: new Date(),
                lastUpdated: new Date(),
                createdBy: 'migration',
                isActive: true
            };
        }
        console.log(`[Debug] Migrating permissions. Stored services:`, Object.keys(stored.services || {}));
        console.log(`[Debug] Default services:`, Object.keys(this.DEFAULT_PERMISSIONS.services));
        // Ensure all required fields exist and merge with defaults
        const migratedPermissions = {
            ...this.DEFAULT_PERMISSIONS,
            ...stored,
            services: {
                ...this.DEFAULT_PERMISSIONS.services,
                ...stored.services
            },
            metadata: {
                ...this.DEFAULT_PERMISSIONS.metadata,
                ...stored.metadata
            }
        };
        console.log(`[Debug] Migrated services:`, Object.keys(migratedPermissions.services));
        return migratedPermissions;
    }
    /**
     * Save user permissions to storage
     */
    static async saveUserPermissions(permissions) {
        const key = `permissions_${permissions.userId}`;
        await this.context.globalState.update(key, permissions);
    }
    /**
     * Get current user ID
     */
    static async getCurrentUserId() {
        // Use VS Code's machine ID as user identifier
        return vscode.env.machineId.substring(0, 8);
    }
    /**
     * Create secure permission policy for new installation
     */
    static async createSecureDefaultPolicy() {
        const userId = await this.getCurrentUserId();
        const securePolicy = {
            ...this.DEFAULT_PERMISSIONS,
            userId,
            services: {
                jira: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 25, // Reduced from default
                    timeRestrictions: {
                        startHour: 8,
                        endHour: 18,
                        allowedDays: [1, 2, 3, 4, 5] // Monday-Friday
                    }
                },
                confluence: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 25
                },
                gitlab: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 25
                },
                redis: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 50
                },
                postgresql: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 50
                },
                mongodb: {
                    read: true,
                    write: false,
                    admin: false,
                    search: true,
                    export: false,
                    maxResults: 50
                }
            },
            features: {
                crossPlatformQueries: true,
                advancedSearch: false,
                bulkOperations: false,
                auditAccess: false,
                configurationAccess: true
            },
            globalSettings: {
                maxQueriesPerHour: 50, // Reduced from default
                maxResultsPerQuery: 25, // Reduced from default
                allowOffHoursAccess: false, // More restrictive
                requireApprovalForHighRisk: true
            }
        };
        await this.updateUserPermissions(securePolicy);
        return securePolicy;
    }
}
exports.AccessControlManager = AccessControlManager;
//# sourceMappingURL=AccessControlManager.js.map