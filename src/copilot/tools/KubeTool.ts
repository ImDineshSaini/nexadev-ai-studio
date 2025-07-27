import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
import { KubernetesTool } from './KubernetesTool';

interface KubeToolInput {
    action: 'get' | 'describe' | 'logs' | 'context' | 'cluster-info' | 'namespaces';
    resourceType?: string;
    resourceName?: string;
    namespace?: string;
    lines?: number;
}

export class KubeTool implements CopilotTool<KubeToolInput> {
    readonly id = 'kube';
    readonly displayName = 'Kube';
    readonly description = 'Alias for Kubernetes tool - manage Kubernetes resources and get cluster information using kubectl';
    readonly tags = ['kube', 'kubernetes', 'k8s', 'kubectl', 'cluster', 'pods'];
    
    private kubernetesTool: KubernetesTool;

    constructor() {
        this.kubernetesTool = new KubernetesTool();
    }

    async initialize(): Promise<void> {
        await this.kubernetesTool.initialize();
    }

    dispose(): void {
        this.kubernetesTool.dispose();
    }

    validateInput(input: KubeToolInput): ValidationResult {
        return this.kubernetesTool.validateInput(input);
    }

    getMetadata(): ToolMetadata {
        const metadata = this.kubernetesTool.getMetadata();
        return {
            ...metadata,
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Alias for Kubernetes tool - interact with Kubernetes clusters using kubectl commands',
            modelDescription: 'Alias tool for managing Kubernetes resources: get pods/services/deployments, describe resources, view logs, get cluster info and namespaces. Uses configured default namespace.',
            tags: this.tags,
            examples: metadata.examples?.map(example => ({
                ...example,
                command: example.command.replace('#kubernetes', '#kube')
            }))
        };
    }

    async invoke(options: vscode.LanguageModelToolInvocationOptions<KubeToolInput>): Promise<vscode.LanguageModelToolResult> {
        return this.kubernetesTool.invoke(options);
    }
}