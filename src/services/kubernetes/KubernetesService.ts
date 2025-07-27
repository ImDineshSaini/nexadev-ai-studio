import * as cp from 'child_process';
import * as path from 'path';
import * as os from 'os';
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

export class KubernetesService {
    private kubectlPath: string = 'kubectl';
    protected config: KubernetesConfig;

    constructor(config: KubernetesConfig) {
        this.config = config;
        this.detectKubectl();
    }

    getServiceName(): string {
        return 'Kubernetes';
    }

    /**
     * Detect kubectl binary path
     */
    private detectKubectl(): void {
        if (this.config.kubectlPath) {
            this.kubectlPath = this.config.kubectlPath;
            return;
        }

        // Try common paths for kubectl
        const commonPaths = [
            'kubectl',
            '/usr/local/bin/kubectl',
            '/usr/bin/kubectl',
            path.join(os.homedir(), '.local/bin/kubectl'),
            path.join(os.homedir(), 'bin/kubectl')
        ];

        for (const kubectlPath of commonPaths) {
            try {
                cp.execSync(`${kubectlPath} version --client=true --output=json`, { timeout: 5000 });
                this.kubectlPath = kubectlPath;
                break;
            } catch (error) {
                // Continue to next path
            }
        }
    }

    async testConnection(): Promise<ApiResult<ServiceHealth>> {
        try {
            const result = await this.executeCommand(['cluster-info'], false);
            
            if (result.success) {
                return {
                    success: true,
                    data: {
                        status: 'healthy' as const,
                        serverInfo: {
                            name: 'Kubernetes Cluster',
                            version: 'Connected',
                            url: 'kubectl cluster'
                        }
                    }
                };
            } else {
                return {
                    success: false,
                    error: {
                        message: 'Kubernetes cluster connection failed',
                        status: 0
                    }
                };
            }
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Connection test failed',
                    status: 0
                }
            };
        }
    }

    /**
     * Get current context
     */
    async getCurrentContext(): Promise<ApiResult<string>> {
        try {
            const result = await this.executeCommand(['config', 'current-context'], false);
            if (result.success) {
                return {
                    success: true,
                    data: result.stdout.trim()
                };
            } else {
                return {
                    success: false,
                    error: {
                        message: 'Failed to get current context',
                        status: result.exitCode
                    }
                };
            }
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Failed to get current context',
                    status: 0
                }
            };
        }
    }

    /**
     * Get cluster information
     */
    async getClusterInfo(): Promise<ApiResult<string>> {
        try {
            const result = await this.executeCommand(['cluster-info'], false);
            return {
                success: result.success,
                data: result.success ? result.stdout : undefined,
                error: result.success ? undefined : {
                    message: 'Failed to get cluster info',
                    status: result.exitCode
                }
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Failed to get cluster info',
                    status: 0
                }
            };
        }
    }

    /**
     * Get resources of a specific type
     */
    async getResources(resourceType: string, namespace?: string): Promise<ApiResult<KubeResource[]>> {
        try {
            const args = ['get', resourceType, '-o', 'json'];
            const useNamespace = namespace || this.config.defaultNamespace;
            
            if (useNamespace) {
                args.push('-n', useNamespace);
            }

            const result = await this.executeCommand(args, false);
            
            if (result.success) {
                const response = JSON.parse(result.stdout);
                return {
                    success: true,
                    data: response.items || []
                };
            } else {
                return {
                    success: false,
                    error: {
                        message: `Failed to get ${resourceType}`,
                        status: result.exitCode
                    }
                };
            }
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : `Failed to get ${resourceType}`,
                    status: 0
                }
            };
        }
    }

    /**
     * Get namespaces
     */
    async getNamespaces(): Promise<ApiResult<KubeResource[]>> {
        return this.getResources('namespaces');
    }

    /**
     * Get pods in namespace
     */
    async getPods(namespace?: string): Promise<ApiResult<KubeResource[]>> {
        return this.getResources('pods', namespace);
    }

    /**
     * Describe a specific resource
     */
    async describeResource(resourceType: string, name: string, namespace?: string): Promise<ApiResult<string>> {
        try {
            const args = ['describe', resourceType, name];
            const useNamespace = namespace || this.config.defaultNamespace;
            
            if (useNamespace) {
                args.push('-n', useNamespace);
            }

            const result = await this.executeCommand(args, false);
            return {
                success: result.success,
                data: result.success ? result.stdout : undefined,
                error: result.success ? undefined : {
                    message: `Failed to describe ${resourceType}/${name}`,
                    status: result.exitCode
                }
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : `Failed to describe ${resourceType}/${name}`,
                    status: 0
                }
            };
        }
    }

    /**
     * Get logs from a pod
     */
    async getLogs(podName: string, namespace?: string, lines?: number): Promise<ApiResult<string>> {
        try {
            const args = ['logs', podName];
            const useNamespace = namespace || this.config.defaultNamespace;
            
            if (useNamespace) {
                args.push('-n', useNamespace);
            }
            if (lines) {
                args.push('--tail', lines.toString());
            }

            const result = await this.executeCommand(args, false);
            return {
                success: result.success,
                data: result.success ? result.stdout : undefined,
                error: result.success ? undefined : {
                    message: `Failed to get logs for ${podName}`,
                    status: result.exitCode
                }
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : `Failed to get logs for ${podName}`,
                    status: 0
                }
            };
        }
    }

    /**
     * Execute kubectl command
     */
    async executeCommand(args: string[], mutating: boolean = false): Promise<ExecutionResult> {
        return new Promise((resolve) => {
            let command = `${this.kubectlPath} ${args.join(' ')}`;
            
            // Add context if specified
            if (this.config.context) {
                command = `${this.kubectlPath} --context=${this.config.context} ${args.join(' ')}`;
            }
            
            const options = {
                timeout: 30000,
                maxBuffer: 10 * 1024 * 1024 // 10MB buffer
            };
            
            cp.exec(command, options, (error, stdout, stderr) => {
                const result: ExecutionResult = {
                    success: !error,
                    stdout: stdout || '',
                    stderr: stderr || '',
                    command,
                    exitCode: error?.code || 0
                };
                resolve(result);
            });
        });
    }
}