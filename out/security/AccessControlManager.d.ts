import * as vscode from 'vscode';
import { RiskLevel } from './AuditLogger';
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
        startHour: number;
        endHour: number;
        allowedDays: number[];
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
export declare class SecurityError extends Error {
    readonly code: string;
    readonly riskLevel: RiskLevel;
    constructor(message: string, code?: string, riskLevel?: RiskLevel);
}
export declare class AccessControlManager {
    private static readonly DEFAULT_PERMISSIONS;
    private static _context;
    private static _permissionCache;
    private static readonly CACHE_DURATION;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Check if user has permission for a specific operation
     */
    static checkPermission(service: string, operation: string, resource?: string, userId?: string): Promise<boolean>;
    /**
     * Enforce permission with exception throwing
     */
    static enforcePermission(service: string, operation: string, resource?: string, userId?: string): Promise<void>;
    /**
     * Check rate limiting
     */
    static checkRateLimit(service: string, operation: string, userId?: string): Promise<boolean>;
    /**
     * Check time-based access restrictions
     */
    static checkTimeRestrictions(service: string, userId?: string): Promise<boolean>;
    /**
     * Get user permissions with caching
     */
    static getUserPermissions(userId?: string): Promise<UserPermissions>;
    /**
     * Update user permissions
     */
    static updateUserPermissions(permissions: UserPermissions, updatedBy?: string): Promise<void>;
    /**
     * Evaluate if user has specific permission
     */
    private static evaluatePermission;
    /**
     * Migrate old permission format to new format
     */
    private static migratePermissions;
    /**
     * Save user permissions to storage
     */
    private static saveUserPermissions;
    /**
     * Get current user ID
     */
    private static getCurrentUserId;
    /**
     * Create secure permission policy for new installation
     */
    static createSecureDefaultPolicy(): Promise<UserPermissions>;
}
//# sourceMappingURL=AccessControlManager.d.ts.map