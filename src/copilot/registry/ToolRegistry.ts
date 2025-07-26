import * as vscode from 'vscode';
import { 
    CopilotTool, 
    ToolRegistration, 
    ToolConfig, 
    ToolEvent, 
    ToolUsageMetrics,
    ToolState,
    BatchToolRequest,
    BatchToolResponse,
    CopilotToolResult
} from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';

export class ToolRegistry {
    private tools = new Map<string, ToolRegistration>();
    private eventEmitter = new vscode.EventEmitter<ToolEvent>();
    private usageMetrics = new Map<string, ToolUsageMetrics>();
    private toolStates = new Map<string, ToolState>();

    readonly onToolEvent = this.eventEmitter.event;

    constructor(private context: vscode.ExtensionContext) {}

    async registerTool(tool: CopilotTool, config?: Partial<ToolConfig>): Promise<void> {
        const toolConfig: ToolConfig = {
            enabled: true,
            priority: 1,
            timeout: 30000,
            retries: 2,
            cacheEnabled: true,
            cacheTtl: 300000, // 5 minutes
            ...config
        };

        const registration: ToolRegistration = {
            tool,
            config: toolConfig,
            status: 'inactive',
            lastUsed: undefined,
            usageCount: 0,
            errorCount: 0
        };

        this.tools.set(tool.id, registration);
        this.initializeToolState(tool.id);
        this.initializeUsageMetrics(tool.id);

        // Initialize the tool if it has an init method
        if (tool.initialize) {
            try {
                await tool.initialize();
                this.updateToolState(tool.id, { isInitialized: true, isHealthy: true });
                registration.status = 'active';
            } catch (error) {
                this.updateToolState(tool.id, { 
                    isInitialized: false, 
                    isHealthy: false, 
                    lastError: error instanceof Error ? error : new Error(String(error))
                });
                registration.status = 'error';
            }
        } else {
            this.updateToolState(tool.id, { isInitialized: true, isHealthy: true });
            registration.status = 'active';
        }

        // Register with VSCode Language Model Tools
        try {
            vscode.lm.registerTool(tool.id, tool);
            this.emitEvent({
                type: 'register',
                toolId: tool.id,
                timestamp: Date.now()
            });
        } catch (error) {
            registration.status = 'error';
            this.updateToolState(tool.id, {
                isHealthy: false,
                lastError: error instanceof Error ? error : new Error(String(error))
            });
            throw error;
        }
    }

    async unregisterTool(toolId: string): Promise<void> {
        const registration = this.tools.get(toolId);
        if (!registration) {
            throw new Error(`Tool ${toolId} is not registered`);
        }

        // Dispose the tool if it has a dispose method
        if (registration.tool.dispose) {
            registration.tool.dispose();
        }

        this.tools.delete(toolId);
        this.toolStates.delete(toolId);
        this.usageMetrics.delete(toolId);

        this.emitEvent({
            type: 'unregister',
            toolId,
            timestamp: Date.now()
        });
    }

    getTool(toolId: string): CopilotTool | undefined {
        return this.tools.get(toolId)?.tool;
    }

    getToolRegistration(toolId: string): ToolRegistration | undefined {
        return this.tools.get(toolId);
    }

    getAllTools(): ToolRegistration[] {
        return Array.from(this.tools.values());
    }

    getActiveTools(): ToolRegistration[] {
        return this.getAllTools().filter(reg => reg.status === 'active');
    }

    getToolsByCategory(category: string): ToolRegistration[] {
        return this.getAllTools().filter(reg => 
            reg.tool.getMetadata().category === category
        );
    }

    async invokeToolSafely(toolId: string, options: vscode.LanguageModelToolInvocationOptions<any>): Promise<CopilotToolResult> {
        const registration = this.tools.get(toolId);
        if (!registration) {
            return ToolHelpers.createErrorResult(`Tool ${toolId} not found`);
        }

        if (registration.status !== 'active') {
            return ToolHelpers.createErrorResult(`Tool ${toolId} is not active (status: ${registration.status})`);
        }

        const startTime = Date.now();
        
        try {
            this.emitEvent({
                type: 'invoke',
                toolId,
                timestamp: startTime,
                data: { input: ToolHelpers.sanitizeForLogging(options.input) }
            });

            // Validate input if the tool provides validation
            if (registration.tool.validateInput) {
                const validation = registration.tool.validateInput(options.input);
                if (!validation.isValid) {
                    const errorMessage = ToolHelpers.formatValidationErrors(validation);
                    return ToolHelpers.createErrorResult('Input validation failed', errorMessage);
                }
            }

            // Execute with timeout
            const result = await ToolHelpers.withTimeout(
                Promise.resolve(registration.tool.invoke(options, new vscode.CancellationTokenSource().token)),
                registration.config.timeout
            );

            const duration = Date.now() - startTime;
            
            // Update metrics
            this.updateUsageMetrics(toolId, true, duration);
            registration.lastUsed = Date.now();
            registration.usageCount = (registration.usageCount || 0) + 1;

            this.emitEvent({
                type: 'success',
                toolId,
                timestamp: Date.now(),
                duration
            });

            // Convert result to our CopilotToolResult format
            return {
                parts: result ? [new vscode.LanguageModelTextPart(result.toString())] : [],
                metadata: {
                    executionTime: duration,
                    fromCache: false,
                    resultCount: 1,
                    hasMore: false
                }
            };

        } catch (error) {
            const duration = Date.now() - startTime;
            const errorObj = error instanceof Error ? error : new Error(String(error));
            
            // Update error metrics
            this.updateUsageMetrics(toolId, false, duration);
            registration.errorCount = (registration.errorCount || 0) + 1;
            
            this.updateToolState(toolId, {
                lastError: errorObj,
                errorCount: (this.toolStates.get(toolId)?.errorCount || 0) + 1
            });

            this.emitEvent({
                type: 'error',
                toolId,
                timestamp: Date.now(),
                error: errorObj,
                duration
            });

            return ToolHelpers.createErrorResult(
                `Tool execution failed: ${errorObj.message}`,
                errorObj.stack
            );
        }
    }

    async executeBatchRequest(request: BatchToolRequest): Promise<BatchToolResponse> {
        const results: BatchToolResponse['results'] = [];
        const startTime = Date.now();

        if (request.options?.parallel) {
            // Execute in parallel with limited concurrency
            const maxConcurrency = request.options.maxConcurrency || 5;
            const chunks = this.chunkArray(request.requests, maxConcurrency);
            
            for (const chunk of chunks) {
                const chunkPromises = chunk.map(async req => {
                    try {
                        const result = await this.invokeToolSafely(req.toolId, { 
                            input: req.input,
                            toolInvocationToken: undefined
                        });
                        return { id: req.id, success: true, result };
                    } catch (error) {
                        return { 
                            id: req.id, 
                            success: false, 
                            error: error instanceof Error ? error : new Error(String(error))
                        };
                    }
                });

                const chunkResults = await Promise.all(chunkPromises);
                results.push(...chunkResults);
            }
        } else {
            // Execute sequentially
            for (const req of request.requests) {
                try {
                    const result = await this.invokeToolSafely(req.toolId, {
                        input: req.input,
                        toolInvocationToken: undefined
                    });
                    results.push({ id: req.id, success: true, result });
                } catch (error) {
                    const errorResult = { 
                        id: req.id, 
                        success: false, 
                        error: error instanceof Error ? error : new Error(String(error))
                    };
                    results.push(errorResult);
                    
                    // Stop on error if configured
                    if (!request.options?.continueOnError) {
                        break;
                    }
                }
            }
        }

        const successful = results.filter(r => r.success).length;
        const failed = results.length - successful;

        return {
            results,
            summary: {
                total: results.length,
                successful,
                failed,
                executionTime: Date.now() - startTime
            }
        };
    }

    async performHealthCheck(toolId?: string): Promise<Record<string, boolean>> {
        const toolsToCheck = toolId ? [toolId] : Array.from(this.tools.keys());
        const results: Record<string, boolean> = {};

        for (const id of toolsToCheck) {
            const registration = this.tools.get(id);
            if (!registration) {
                results[id] = false;
                continue;
            }

            try {
                // Check if tool is properly configured
                const metadata = registration.tool.getMetadata();
                const isConfigured = this.isToolConfigured(metadata.requiresConfig);
                
                if (!isConfigured) {
                    results[id] = false;
                    this.updateToolState(id, { 
                        isHealthy: false, 
                        configurationStatus: 'missing',
                        lastHealthCheck: Date.now()
                    });
                    continue;
                }

                // Tool is healthy if it's active and properly configured
                const isHealthy = registration.status === 'active';
                results[id] = isHealthy;
                
                this.updateToolState(id, { 
                    isHealthy, 
                    configurationStatus: 'valid',
                    lastHealthCheck: Date.now()
                });

            } catch (error) {
                results[id] = false;
                this.updateToolState(id, { 
                    isHealthy: false, 
                    lastError: error instanceof Error ? error : new Error(String(error)),
                    lastHealthCheck: Date.now()
                });
            }
        }

        return results;
    }

    getUsageMetrics(toolId?: string): ToolUsageMetrics | Record<string, ToolUsageMetrics> {
        if (toolId) {
            return this.usageMetrics.get(toolId) || this.createEmptyMetrics(toolId);
        }
        
        const allMetrics: Record<string, ToolUsageMetrics> = {};
        for (const [id, metrics] of this.usageMetrics) {
            allMetrics[id] = metrics;
        }
        return allMetrics;
    }

    getToolState(toolId: string): ToolState | undefined {
        return this.toolStates.get(toolId);
    }

    async dispose(): Promise<void> {
        // Dispose all tools
        for (const registration of this.tools.values()) {
            if (registration.tool.dispose) {
                registration.tool.dispose();
            }
        }
        
        this.tools.clear();
        this.toolStates.clear();
        this.usageMetrics.clear();
        this.eventEmitter.dispose();
    }

    private initializeToolState(toolId: string): void {
        this.toolStates.set(toolId, {
            isInitialized: false,
            isHealthy: false,
            lastHealthCheck: 0,
            configurationStatus: 'missing',
            errorCount: 0
        });
    }

    private initializeUsageMetrics(toolId: string): void {
        this.usageMetrics.set(toolId, this.createEmptyMetrics(toolId));
    }

    private createEmptyMetrics(toolId: string): ToolUsageMetrics {
        return {
            toolId,
            invocations: 0,
            successCount: 0,
            errorCount: 0,
            averageResponseTime: 0,
            lastUsed: 0,
            topQueries: [],
            commonErrors: []
        };
    }

    private updateToolState(toolId: string, updates: Partial<ToolState>): void {
        const currentState = this.toolStates.get(toolId);
        if (currentState) {
            this.toolStates.set(toolId, { ...currentState, ...updates });
        }
    }

    private updateUsageMetrics(toolId: string, success: boolean, duration: number): void {
        const metrics = this.usageMetrics.get(toolId);
        if (!metrics) return;

        metrics.invocations++;
        metrics.lastUsed = Date.now();
        
        if (success) {
            metrics.successCount++;
        } else {
            metrics.errorCount++;
        }

        // Update average response time
        const totalTime = (metrics.averageResponseTime * (metrics.invocations - 1)) + duration;
        metrics.averageResponseTime = totalTime / metrics.invocations;

        this.usageMetrics.set(toolId, metrics);
    }

    private emitEvent(event: ToolEvent): void {
        this.eventEmitter.fire(event);
        
        // Log events in development
        ToolHelpers.logToolExecution(
            event.toolId, 
            event.data, 
            `Event: ${event.type}`, 
            event.duration || 0
        );
    }

    private isToolConfigured(requiredConfig: string[]): boolean {
        const config = vscode.workspace.getConfiguration('dev-ai-studio');
        
        return requiredConfig.every(configKey => {
            const value = config.get<string>(configKey, '').trim();
            return value.length > 0;
        });
    }

    private chunkArray<T>(array: T[], chunkSize: number): T[][] {
        const chunks: T[][] = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    }
}