// Common API response types that can be shared across services

export interface PaginatedResponse<T> {
    results: T[];
    total: number;
    offset?: number;
    limit?: number;
    hasMore?: boolean;
}

export interface SearchResponse<T> {
    items: T[];
    total: number;
    query: string;
    filters?: Record<string, any>;
}

export interface ServiceHealth {
    status: 'healthy' | 'degraded' | 'unhealthy';
    version?: string;
    serverInfo?: {
        name: string;
        version: string;
        url: string;
    };
    checks?: {
        name: string;
        status: 'pass' | 'fail';
        details?: string;
    }[];
}

export interface User {
    id: string;
    name: string;
    email?: string;
    displayName?: string;
    avatar?: string;
    active?: boolean;
}

export interface SearchFilters {
    keywords?: string[];
    tags?: string[];
    status?: string[];
    assignee?: string[];
    reporter?: string[];
    project?: string[];
    dateRange?: {
        start?: string;
        end?: string;
    };
    limit?: number;
    offset?: number;
}

export interface ExportOptions {
    format: 'json' | 'csv' | 'markdown';
    fields?: string[];
    includeMetadata?: boolean;
}

// Common error types
export interface ValidationError {
    field: string;
    message: string;
    code?: string;
}

export interface ServiceError {
    code: string;
    message: string;
    details?: any;
    validation?: ValidationError[];
}

// Rate limiting info
export interface RateLimitInfo {
    limit: number;
    remaining: number;
    resetTime: number;
    retryAfter?: number;
}

// Common metadata
export interface ResourceMetadata {
    id: string;
    created: string;
    updated: string;
    version?: number;
    etag?: string;
}

// Webhook/notification types
export interface WebhookEvent {
    id: string;
    type: string;
    timestamp: string;
    source: string;
    data: any;
}

// Common configuration interface
export interface ServiceCredentials {
    url: string;
    authType: 'bearer' | 'basic' | 'oauth' | 'apikey';
    token?: string;
    username?: string;
    password?: string;
    apiKey?: string;
    refreshToken?: string;
}

// Service capabilities
export interface ServiceCapabilities {
    search: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
    export: boolean;
    webhooks: boolean;
    realtime: boolean;
    attachments: boolean;
    comments: boolean;
    mentions: boolean;
}

// Common field types for forms and validation
export interface FieldDefinition {
    name: string;
    type: 'string' | 'number' | 'boolean' | 'date' | 'email' | 'url' | 'select' | 'multiselect';
    required: boolean;
    label: string;
    description?: string;
    placeholder?: string;
    options?: { value: string; label: string }[];
    validation?: {
        min?: number;
        max?: number;
        pattern?: string;
        custom?: (value: any) => boolean | string;
    };
}

// Bulk operation types
export interface BulkOperation<T> {
    action: 'create' | 'update' | 'delete';
    items: T[];
    options?: {
        continueOnError?: boolean;
        batchSize?: number;
        parallel?: boolean;
    };
}

export interface BulkResult<T> {
    success: T[];
    failed: {
        item: T;
        error: string;
    }[];
    summary: {
        total: number;
        successful: number;
        failed: number;
    };
}

// Audit/activity tracking
export interface ActivityEvent {
    id: string;
    type: string;
    actor: User;
    target: {
        type: string;
        id: string;
        name: string;
    };
    timestamp: string;
    details?: Record<string, any>;
}