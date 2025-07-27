"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.KubernetesService = void 0;
const cp = __importStar(require("child_process"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
class KubernetesService {
    kubectlPath = 'kubectl';
    config;
    constructor(config) {
        this.config = config;
        this.detectKubectl();
    }
    getServiceName() {
        return 'Kubernetes';
    }
    /**
     * Detect kubectl binary path
     */
    detectKubectl() {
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
            }
            catch (error) {
                // Continue to next path
            }
        }
    }
    async testConnection() {
        try {
            const result = await this.executeCommand(['cluster-info'], false);
            if (result.success) {
                return {
                    success: true,
                    data: {
                        status: 'healthy',
                        serverInfo: {
                            name: 'Kubernetes Cluster',
                            version: 'Connected',
                            url: 'kubectl cluster'
                        }
                    }
                };
            }
            else {
                return {
                    success: false,
                    error: {
                        message: 'Kubernetes cluster connection failed',
                        status: 0
                    }
                };
            }
        }
        catch (error) {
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
    async getCurrentContext() {
        try {
            const result = await this.executeCommand(['config', 'current-context'], false);
            if (result.success) {
                return {
                    success: true,
                    data: result.stdout.trim()
                };
            }
            else {
                return {
                    success: false,
                    error: {
                        message: 'Failed to get current context',
                        status: result.exitCode
                    }
                };
            }
        }
        catch (error) {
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
    async getClusterInfo() {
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
        }
        catch (error) {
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
    async getResources(resourceType, namespace) {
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
            }
            else {
                return {
                    success: false,
                    error: {
                        message: `Failed to get ${resourceType}`,
                        status: result.exitCode
                    }
                };
            }
        }
        catch (error) {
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
    async getNamespaces() {
        return this.getResources('namespaces');
    }
    /**
     * Get pods in namespace
     */
    async getPods(namespace) {
        return this.getResources('pods', namespace);
    }
    /**
     * Describe a specific resource
     */
    async describeResource(resourceType, name, namespace) {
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
        }
        catch (error) {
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
    async getLogs(podName, namespace, lines) {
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
        }
        catch (error) {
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
    async executeCommand(args, mutating = false) {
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
                const result = {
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
exports.KubernetesService = KubernetesService;
//# sourceMappingURL=KubernetesService.js.map