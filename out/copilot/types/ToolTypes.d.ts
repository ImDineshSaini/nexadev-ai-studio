import * as vscode from 'vscode';
export interface CopilotTool<TInput = any> extends vscode.LanguageModelTool<TInput> {
    readonly id: string;
    readonly displayName: string;
    readonly description: string;
    readonly tags: string[];
    initialize?(): Promise<void>;
    dispose?(): void;
    validateInput?(input: TInput): ValidationResult;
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
    capabilities: {
        search: boolean;
        create: boolean;
        update: boolean;
        delete: boolean;
        export: boolean;
        realtime: boolean;
    };
    inputSchema: {
        type: 'object';
        properties: Record<string, any>;
        required: string[];
        additionalProperties?: boolean;
    };
    examples?: ToolExample[];
    requiresConfig: string[];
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
    command: string;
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
export interface ToolExecutionContext {
    userId?: string;
    workspaceId?: string;
    sessionId: string;
    requestId: string;
    timestamp: number;
    source: 'chat' | 'command' | 'api';
    userAgent?: string;
    preferences?: {
        maxResults?: number;
        outputFormat?: 'markdown' | 'json' | 'table';
        includeDetails?: boolean;
        language?: string;
    };
}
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
    features?: {
        [key: string]: boolean;
    };
    settings?: Record<string, any>;
}
export interface ToolUsageMetrics {
    toolId: string;
    invocations: number;
    successCount: number;
    errorCount: number;
    averageResponseTime: number;
    lastUsed: number;
    topQueries: Array<{
        query: string;
        count: number;
        lastUsed: number;
    }>;
    commonErrors: Array<{
        error: string;
        count: number;
        lastOccurred: number;
    }>;
}
export interface ToolEvent {
    type: 'register' | 'unregister' | 'invoke' | 'success' | 'error' | 'timeout';
    toolId: string;
    timestamp: number;
    data?: any;
    error?: Error;
    duration?: number;
}
export interface ToolDiscoveryResult {
    tools: ToolMetadata[];
    errors: Array<{
        path: string;
        error: string;
    }>;
}
export interface ToolPlugin {
    name: string;
    version: string;
    description: string;
    author: string;
    activate(context: vscode.ExtensionContext): Promise<CopilotTool[]>;
    deactivate?(): Promise<void>;
    getTools(): ToolMetadata[];
    getDependencies(): string[];
}
export interface ToolCommand {
    id: string;
    title: string;
    category: string;
    handler: () => Promise<void>;
    when?: string;
    icon?: string;
}
export type CopilotResultPart = vscode.LanguageModelTextPart | vscode.LanguageModelToolResultPart;
export interface CopilotToolResult {
    parts: CopilotResultPart[];
    metadata?: {
        executionTime: number;
        fromCache: boolean;
        resultCount: number;
        hasMore: boolean;
    };
}
export interface ToolState {
    isInitialized: boolean;
    isHealthy: boolean;
    lastHealthCheck: number;
    configurationStatus: 'valid' | 'invalid' | 'missing';
    errorCount: number;
    lastError?: Error;
}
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
//# sourceMappingURL=ToolTypes.d.ts.map