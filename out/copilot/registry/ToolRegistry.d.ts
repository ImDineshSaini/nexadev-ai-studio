import * as vscode from 'vscode';
import { CopilotTool, ToolRegistration, ToolConfig, ToolEvent, ToolUsageMetrics, ToolState, BatchToolRequest, BatchToolResponse, CopilotToolResult } from '../types/ToolTypes';
export declare class ToolRegistry {
    private context;
    private tools;
    private eventEmitter;
    private usageMetrics;
    private toolStates;
    readonly onToolEvent: vscode.Event<ToolEvent>;
    constructor(context: vscode.ExtensionContext);
    registerTool(tool: CopilotTool, config?: Partial<ToolConfig>): Promise<void>;
    unregisterTool(toolId: string): Promise<void>;
    getTool(toolId: string): CopilotTool | undefined;
    getToolRegistration(toolId: string): ToolRegistration | undefined;
    getAllTools(): ToolRegistration[];
    getActiveTools(): ToolRegistration[];
    getToolsByCategory(category: string): ToolRegistration[];
    invokeToolSafely(toolId: string, options: vscode.LanguageModelToolInvocationOptions<any>): Promise<CopilotToolResult>;
    executeBatchRequest(request: BatchToolRequest): Promise<BatchToolResponse>;
    performHealthCheck(toolId?: string): Promise<Record<string, boolean>>;
    getUsageMetrics(toolId?: string): ToolUsageMetrics | Record<string, ToolUsageMetrics>;
    getToolState(toolId: string): ToolState | undefined;
    dispose(): Promise<void>;
    private initializeToolState;
    private initializeUsageMetrics;
    private createEmptyMetrics;
    private updateToolState;
    private updateUsageMetrics;
    private emitEvent;
    private isToolConfigured;
    private chunkArray;
}
//# sourceMappingURL=ToolRegistry.d.ts.map