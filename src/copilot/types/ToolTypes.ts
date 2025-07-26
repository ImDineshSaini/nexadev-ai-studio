import * as vscode from 'vscode';

// Base tool interface for our Copilot tools
export interface CopilotTool<TInput = any> extends vscode.LanguageModelTool<TInput> {
    readonly id: string;
    readonly displayName: string;
    readonly description: string;
    readonly tags: string[];
    
    // Lifecycle methods
    initialize?(): Promise<void>;
    dispose?(): void;
    
    // Validation
    validateInput?(input: TInput): ValidationResult;
    
    // Metadata
    getMetadata(): ToolMetadata;
}

export interface ToolMetadata {
    id: string;
    name: string;
    displayName: string;
    description: string;
    userDescription: string;
    modelDescription: string;
    tags: string[];
    icon?: string;
    category: string;
    version: string;
    author?: string;
    
    // Tool capabilities
    capabilities: {
        search: boolean;
        create: boolean;
        update: boolean;
        delete: boolean;
        export: boolean;
        realtime: boolean;
    };
    
    // Input schema for validation
    inputSchema: {
        type: 'object';
        properties: Record<string, any>;
        required: string[];
        additionalProperties?: boolean;
    };
    
    // Examples for documentation
    examples?: ToolExample[];
    
    // Configuration requirements
    requiresConfig: string[]; // e.g., ['jira.url', 'jira.token']
    
    // Rate limiting info
    rateLimits?: {
        requestsPerMinute: number;
        requestsPerHour: number;
        burstLimit?: number;
    };
}

export interface ToolExample {
    title: string;
    description: string;
    input: any;
    expectedOutput?: string;
    command: string; // e.g., "@jira search authentication issues"
}

export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
    warnings?: ValidationWarning[];
}

export interface ValidationError {
    field: string;
    message: string;
    code: string;
    severity: 'error' | 'warning';
}

export interface ValidationWarning {
    field: string;
    message: string;
    code: string;
}

// Tool execution context
export interface ToolExecutionContext {
    userId?: string;
    workspaceId?: string;
    sessionId: string;
    requestId: string;
    timestamp: number;
    
    // Request metadata
    source: 'chat' | 'command' | 'api';
    userAgent?: string;
    
    // Preferences
    preferences?: {
        maxResults?: number;
        outputFormat?: 'markdown' | 'json' | 'table';
        includeDetails?: boolean;
        language?: string;
    };
}

// Tool result formatting
export interface FormattedToolResult {
    content: string;
    format: 'markdown' | 'plain' | 'html';
    metadata?: {
        resultCount?: number;
        searchTime?: number;
        fromCache?: boolean;
        links?: Array<{
            url: string;
            title: string;
            description?: string;
        }>;
    };
}

// Tool registry types
export interface ToolRegistration {
    tool: CopilotTool;
    config: ToolConfig;
    status: 'active' | 'inactive' | 'error';
    lastUsed?: number;
    usageCount?: number;
    errorCount?: number;
}

export interface ToolConfig {
    enabled: boolean;
    priority: number;
    timeout: number;
    retries: number;
    cacheEnabled: boolean;
    cacheTtl: number;
    
    // Feature flags
    features?: {
        [key: string]: boolean;
    };
    
    // Custom settings per tool
    settings?: Record<string, any>;
}

// Usage analytics
export interface ToolUsageMetrics {
    toolId: string;
    invocations: number;
    successCount: number;
    errorCount: number;
    averageResponseTime: number;
    lastUsed: number;
    
    // Popular queries
    topQueries: Array<{
        query: string;
        count: number;
        lastUsed: number;
    }>;
    
    // Error patterns
    commonErrors: Array<{
        error: string;
        count: number;
        lastOccurred: number;
    }>;
}

// Event types for tool lifecycle
export interface ToolEvent {
    type: 'register' | 'unregister' | 'invoke' | 'success' | 'error' | 'timeout';
    toolId: string;
    timestamp: number;
    data?: any;
    error?: Error;
    duration?: number;
}

// Tool discovery and loading
export interface ToolDiscoveryResult {
    tools: ToolMetadata[];
    errors: Array<{
        path: string;
        error: string;
    }>;
}

// Plugin/extension interface for tools
export interface ToolPlugin {
    name: string;
    version: string;
    description: string;
    author: string;
    
    // Plugin lifecycle
    activate(context: vscode.ExtensionContext): Promise<CopilotTool[]>;
    deactivate?(): Promise<void>;
    
    // Plugin metadata
    getTools(): ToolMetadata[];
    getDependencies(): string[];
}

// Tool command interface (for palette commands)
export interface ToolCommand {
    id: string;
    title: string;
    category: string;
    handler: () => Promise<void>;
    when?: string; // VSCode when clause
    icon?: string;
}

// Copilot-specific result types
export type CopilotResultPart = 
    | vscode.LanguageModelTextPart
    | vscode.LanguageModelToolResultPart;

export interface CopilotToolResult {
    parts: CopilotResultPart[];
    metadata?: {
        executionTime: number;
        fromCache: boolean;
        resultCount: number;
        hasMore: boolean;
    };
}

// Tool state management
export interface ToolState {
    isInitialized: boolean;
    isHealthy: boolean;
    lastHealthCheck: number;
    configurationStatus: 'valid' | 'invalid' | 'missing';
    errorCount: number;
    lastError?: Error;
}

// Batch operation support
export interface BatchToolRequest {
    requests: Array<{
        id: string;
        toolId: string;
        input: any;
    }>;
    options?: {
        parallel?: boolean;
        maxConcurrency?: number;
        continueOnError?: boolean;
    };
}

export interface BatchToolResponse {
    results: Array<{
        id: string;
        success: boolean;
        result?: CopilotToolResult;
        error?: Error;
    }>;
    summary: {
        total: number;
        successful: number;
        failed: number;
        executionTime: number;
    };
}