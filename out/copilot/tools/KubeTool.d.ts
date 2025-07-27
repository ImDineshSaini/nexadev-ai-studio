import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface KubeToolInput {
    action: 'get' | 'describe' | 'logs' | 'context' | 'cluster-info' | 'namespaces';
    resourceType?: string;
    resourceName?: string;
    namespace?: string;
    lines?: number;
}
export declare class KubeTool implements CopilotTool<KubeToolInput> {
    readonly id = "kube";
    readonly displayName = "Kube";
    readonly description = "Alias for Kubernetes tool - manage Kubernetes resources and get cluster information using kubectl";
    readonly tags: string[];
    private kubernetesTool;
    constructor();
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: KubeToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<KubeToolInput>): Promise<vscode.LanguageModelToolResult>;
}
export {};
//# sourceMappingURL=KubeTool.d.ts.map