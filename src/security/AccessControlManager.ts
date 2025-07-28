import * as vscode from 'vscode';
import { AuditLogger, AuditEventType, RiskLevel } from './AuditLogger';

export interface ServicePermissions {
    read: boolean;
    write: boolean;
    admin: boolean;
    search: boolean;
    export: boolean;
}

export interface ResourcePermissions {
    allowedProjects?: string[];
    allowedSpaces?: string[];
    allowedIssueTypes?: string[];
    maxResults?: number;
    timeRestrictions?: {
        startHour: number; // 0-23
        endHour: number;   // 0-23
        allowedDays: number[]; // 0-6 (Sunday-Saturday)
    };
}

export interface UserPermissions {
    userId: string;
    services: {
        jira: ServicePermissions & ResourcePermissions;
        confluence: ServicePermissions & ResourcePermissions;
        gitlab: ServicePermissions & ResourcePermissions;
        redis: ServicePermissions & ResourcePermissions;
        postgresql: ServicePermissions & ResourcePermissions;
        mongodb: ServicePermissions & ResourcePermissions;
    };
    features: {
        crossPlatformQueries: boolean;
        advancedSearch: boolean;
        bulkOperations: boolean;
        auditAccess: boolean;
        configurationAccess: boolean;
    };
    globalSettings: {
        maxQueriesPerHour: number;
        maxResultsPerQuery: number;
        allowOffHoursAccess: boolean;
        requireApprovalForHighRisk: boolean;
    };
    metadata: {
        createdAt: Date;
        lastUpdated: Date;
        createdBy: string;
        isActive: boolean;
    };
}

export class SecurityError extends Error {
    constructor(
        message: string,
        public readonly code: string = 'ACCESS_DENIED',
        public readonly riskLevel: RiskLevel = RiskLevel.MEDIUM
    ) {
        super(message);
        this.name = 'SecurityError';
    }
}

export class AccessControlManager {
    private static readonly DEFAULT_PERMISSIONS: UserPermissions = {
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
    
    private static _context: vscode.ExtensionContext | undefined;
    private static _permissionCache = new Map<string, { permissions: UserPermissions; expires: number }>();
    private static readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('AccessControlManager not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Check if user has permission for a specific operation
     */
    static async checkPermission(
        service: string,
        operation: string,
        resource?: string,
        userId?: string
    ): Promise<boolean> {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            
            const hasPermission = this.evaluatePermission(
                permissions,
                service,
                operation,
                resource
            );
            
            // Log permission check
            await AuditLogger.logEvent({
                eventType: AuditEventType.PERMISSION_DENIED,
                service,
                resource,
                action: `check_permission_${operation}`,
                result: hasPermission ? 'success' : 'denied',
                riskLevel: hasPermission ? RiskLevel.LOW : RiskLevel.MEDIUM,
                details: {
                    operation,
                    userId: currentUserId,
                    metadata: { permissionCheck: true }
                }
            });
            
            return hasPermission;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service,
                action: 'check_permission',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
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
    static async enforcePermission(
        service: string,
        operation: string,
        resource?: string,
        userId?: string
    ): Promise<void> {
        const hasPermission = await this.checkPermission(service, operation, resource, userId);
        
        if (!hasPermission) {
            const errorMessage = `Access denied: ${operation} on ${service}${resource ? `:${resource}` : ''}`;
            
            await AuditLogger.logEvent({
                eventType: AuditEventType.PERMISSION_DENIED,
                service,
                resource,
                action: `enforce_permission_${operation}`,
                result: 'denied',
                riskLevel: RiskLevel.HIGH,
                details: {
                    operation,
                    userId: userId || await this.getCurrentUserId(),
                    metadata: { enforcement: true, denied: true }
                }
            });
            
            throw new SecurityError(
                errorMessage,
                'PERMISSION_DENIED',
                RiskLevel.HIGH
            );
        }
    }
    
    /**
     * Check rate limiting
     */
    static async checkRateLimit(
        service: string,
        operation: string,
        userId?: string
    ): Promise<boolean> {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            
            // Get recent activity for this user
            const recentEvents = await AuditLogger.getRecentEvents(60, {
                userId: currentUserId,
                services: [service]
            });
            
            // Check hourly rate limit
            const queriesInLastHour = recentEvents.filter(event => 
                event.eventType === AuditEventType.DATA_SEARCH ||
                event.eventType === AuditEventType.DATA_READ
            ).length;
            
            if (queriesInLastHour >= permissions.globalSettings.maxQueriesPerHour) {
                await AuditLogger.logEvent({
                    eventType: AuditEventType.SECURITY_VIOLATION,
                    service,
                    action: 'rate_limit_exceeded',
                    result: 'denied',
                    riskLevel: RiskLevel.HIGH,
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
            
        } catch (error) {
            console.error('[Security] Rate limit check failed:', error);
            return false; // Fail securely
        }
    }
    
    /**
     * Check time-based access restrictions
     */
    static async checkTimeRestrictions(
        service: string,
        userId?: string
    ): Promise<boolean> {
        try {
            const currentUserId = userId || await this.getCurrentUserId();
            const permissions = await this.getUserPermissions(currentUserId);
            const servicePermissions = permissions.services[service as keyof typeof permissions.services];
            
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
                } else {
                    // Overnight range (e.g., 22-6)
                    if (currentHour < startHour && currentHour > endHour) {
                        return false;
                    }
                }
            }
            
            return true;
            
        } catch (error) {
            console.error('[Security] Time restriction check failed:', error);
            return true; // Fail open for time restrictions
        }
    }
    
    /**
     * Get user permissions with caching
     */
    static async getUserPermissions(userId?: string): Promise<UserPermissions> {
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
            let permissions: UserPermissions;
            
            if (stored) {
                permissions = this.migratePermissions(stored as any);
            } else {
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
            
        } catch (error) {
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
    static async updateUserPermissions(
        permissions: UserPermissions,
        updatedBy?: string
    ): Promise<void> {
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
            await AuditLogger.logEvent({
                eventType: AuditEventType.CONFIG_UPDATE,
                action: 'update_user_permissions',
                result: 'success',
                riskLevel: RiskLevel.MEDIUM,
                details: {
                    targetUserId: permissions.userId,
                    updatedBy: currentUserId,
                    metadata: { permissionUpdate: true }
                }
            });
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'update_user_permissions',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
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
    private static evaluatePermission(
        permissions: UserPermissions,
        service: string,
        operation: string,
        resource?: string
    ): boolean {
        if (!permissions.metadata.isActive) {
            return false;
        }
        
        console.log(`[Debug] Evaluating permission for service: ${service}, operation: ${operation}`);
        console.log(`[Debug] Available services:`, Object.keys(permissions.services));
        
        const servicePermissions = (permissions.services as any)[service];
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
    private static migratePermissions(stored: any): UserPermissions {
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
    private static async saveUserPermissions(permissions: UserPermissions): Promise<void> {
        const key = `permissions_${permissions.userId}`;
        await this.context.globalState.update(key, permissions);
    }
    
    /**
     * Get current user ID
     */
    private static async getCurrentUserId(): Promise<string> {
        // Use VS Code's machine ID as user identifier
        return vscode.env.machineId.substring(0, 8);
    }
    
    /**
     * Create secure permission policy for new installation
     */
    static async createSecureDefaultPolicy(): Promise<UserPermissions> {
        const userId = await this.getCurrentUserId();
        
        const securePolicy: UserPermissions = {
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