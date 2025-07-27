import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface KubernetesToolInput {
    action: 'get' | 'describe' | 'logs' | 'context' | 'cluster-info' | 'namespaces';
    resourceType?: string;
    resourceName?: string;
    namespace?: string;
    lines?: number;
}
export declare class KubernetesTool implements CopilotTool<KubernetesToolInput> {
    readonly id = "kubernetes";
    readonly displayName = "Kubernetes";
    readonly description = "Manage Kubernetes resources and get cluster information using kubectl";
    readonly tags: string[];
    private kubernetesService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: KubernetesToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<KubernetesToolInput>): Promise<vscode.LanguageModelToolResult>;
    private getResources;
    private describeResource;
    private getLogs;
    private getCurrentContext;
    private getClusterInfo;
    private getNamespaces;
    private formatResourceList;
    private formatNamespaceList;
    private getResourceStatus;
    private getResourceAge;
}
export {};
//# sourceMappingURL=KubernetesTool.d.ts.map