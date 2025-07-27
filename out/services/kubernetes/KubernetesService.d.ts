import { ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { KubernetesConfig } from '../../types/ConfigTypes';
export interface KubeResource {
    kind: string;
    apiVersion: string;
    metadata: {
        name: string;
        namespace?: string;
        labels?: Record<string, string>;
        annotations?: Record<string, string>;
        creationTimestamp?: string;
    };
    spec?: any;
    status?: any;
}
export interface ExecutionResult {
    success: boolean;
    stdout: string;
    stderr: string;
    command: string;
    exitCode: number;
}
export declare class KubernetesService {
    private kubectlPath;
    protected config: KubernetesConfig;
    constructor(config: KubernetesConfig);
    getServiceName(): string;
    /**
     * Detect kubectl binary path
     */
    private detectKubectl;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    /**
     * Get current context
     */
    getCurrentContext(): Promise<ApiResult<string>>;
    /**
     * Get cluster information
     */
    getClusterInfo(): Promise<ApiResult<string>>;
    /**
     * Get resources of a specific type
     */
    getResources(resourceType: string, namespace?: string): Promise<ApiResult<KubeResource[]>>;
    /**
     * Get namespaces
     */
    getNamespaces(): Promise<ApiResult<KubeResource[]>>;
    /**
     * Get pods in namespace
     */
    getPods(namespace?: string): Promise<ApiResult<KubeResource[]>>;
    /**
     * Describe a specific resource
     */
    describeResource(resourceType: string, name: string, namespace?: string): Promise<ApiResult<string>>;
    /**
     * Get logs from a pod
     */
    getLogs(podName: string, namespace?: string, lines?: number): Promise<ApiResult<string>>;
    /**
     * Execute kubectl command
     */
    executeCommand(args: string[], mutating?: boolean): Promise<ExecutionResult>;
}
//# sourceMappingURL=KubernetesService.d.ts.map