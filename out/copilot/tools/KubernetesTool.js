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
exports.KubernetesTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SettingsManager_1 = require("../../settings/SettingsManager");
const KubernetesService_1 = require("../../services/kubernetes/KubernetesService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class KubernetesTool {
    id = 'kubernetes';
    displayName = 'Kubernetes';
    description = 'Manage Kubernetes resources and get cluster information using kubectl';
    tags = ['kubernetes', 'k8s', 'kubectl', 'cluster', 'pods', 'kube'];
    kubernetesService;
    async initialize() {
        const config = SettingsManager_1.SettingsManager.getKubernetesConfig();
        if (config) {
            this.kubernetesService = new KubernetesService_1.KubernetesService(config);
        }
        else {
            // Use default config
            this.kubernetesService = new KubernetesService_1.KubernetesService({});
        }
    }
    dispose() {
        this.kubernetesService = undefined;
    }
    validateInput(input) {
        if (!input.action) {
            return {
                isValid: false,
                errors: [{
                        field: 'action',
                        message: 'Action is required (get, describe, logs, context, cluster-info, namespaces)',
                        code: 'MISSING_ACTION',
                        severity: 'error'
                    }]
            };
        }
        if (['get', 'describe'].includes(input.action) && !input.resourceType) {
            return {
                isValid: false,
                errors: [{
                        field: 'resourceType',
                        message: `Resource type is required for action "${input.action}"`,
                        code: 'MISSING_RESOURCE_TYPE',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'describe' && !input.resourceName) {
            return {
                isValid: false,
                errors: [{
                        field: 'resourceName',
                        message: 'Resource name is required for describe action',
                        code: 'MISSING_RESOURCE_NAME',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'logs' && !input.resourceName) {
            return {
                isValid: false,
                errors: [{
                        field: 'resourceName',
                        message: 'Pod name is required for logs action',
                        code: 'MISSING_POD_NAME',
                        severity: 'error'
                    }]
            };
        }
        return { isValid: true, errors: [] };
    }
    getMetadata() {
        return {
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Interact with Kubernetes clusters using kubectl commands',
            modelDescription: 'Tool for managing Kubernetes resources: get pods/services/deployments, describe resources, view logs, get cluster info and namespaces. Uses configured default namespace.',
            tags: this.tags,
            category: 'infrastructure',
            version: '1.0.0',
            author: 'NexaDev AI Studio',
            capabilities: {
                search: true,
                create: false,
                update: false,
                delete: false,
                export: false,
                realtime: true
            },
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['get', 'describe', 'logs', 'context', 'cluster-info', 'namespaces'],
                        description: 'Kubernetes action: get (list resources), describe (detailed info), logs (pod logs), context (current context), cluster-info (cluster status), namespaces (list namespaces)'
                    },
                    resourceType: {
                        type: 'string',
                        description: 'Kubernetes resource type (pods, services, deployments, etc.) - required for get/describe actions'
                    },
                    resourceName: {
                        type: 'string',
                        description: 'Specific resource name - required for describe and logs actions'
                    },
                    namespace: {
                        type: 'string',
                        description: 'Kubernetes namespace (uses default namespace from settings if not specified)'
                    },
                    lines: {
                        type: 'number',
                        description: 'Number of log lines to retrieve (for logs action, default: 100)'
                    }
                },
                required: ['action'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Get pods',
                    description: 'List all pods in default namespace',
                    input: { action: 'get', resourceType: 'pods' },
                    command: '#kubernetes get pods (or #kube get pods)'
                },
                {
                    title: 'Get pods in namespace',
                    description: 'List pods in specific namespace',
                    input: { action: 'get', resourceType: 'pods', namespace: 'kube-system' },
                    command: '#kubernetes get pods namespace kube-system (or #kube get pods namespace kube-system)'
                },
                {
                    title: 'Describe pod',
                    description: 'Get detailed information about a pod',
                    input: { action: 'describe', resourceType: 'pod', resourceName: 'my-pod' },
                    command: '#kubernetes describe pod my-pod (or #kube describe pod my-pod)'
                },
                {
                    title: 'Get pod logs',
                    description: 'View logs from a pod',
                    input: { action: 'logs', resourceName: 'my-pod', lines: 50 },
                    command: '#kubernetes logs my-pod lines 50 (or #kube logs my-pod lines 50)'
                },
                {
                    title: 'Cluster info',
                    description: 'Get cluster information',
                    input: { action: 'cluster-info' },
                    command: '#kubernetes cluster-info (or #kube cluster-info)'
                }
            ],
            requiresConfig: [],
            rateLimits: {
                requestsPerMinute: 30,
                requestsPerHour: 500
            }
        };
    }
    async invoke(options) {
        const startTime = Date.now();
        try {
            const inputText = JSON.stringify(options.input);
            const detectedTokens = ChatTokenDetector_1.ChatTokenDetector.scanForTokens(inputText);
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector_1.ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            if (!this.kubernetesService) {
                const config = SettingsManager_1.SettingsManager.getKubernetesConfig();
                this.kubernetesService = new KubernetesService_1.KubernetesService(config || {});
            }
            const parameters = options.input;
            switch (parameters.action) {
                case 'get':
                    return await this.getResources(parameters.resourceType, parameters.namespace, startTime);
                case 'describe':
                    return await this.describeResource(parameters.resourceType, parameters.resourceName, parameters.namespace, startTime);
                case 'logs':
                    return await this.getLogs(parameters.resourceName, parameters.namespace, parameters.lines, startTime);
                case 'context':
                    return await this.getCurrentContext(startTime);
                case 'cluster-info':
                    return await this.getClusterInfo(startTime);
                case 'namespaces':
                    return await this.getNamespaces(startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: get, describe, logs, context, cluster-info, or namespaces')
                    ]);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Kubernetes tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async getResources(resourceType, namespace, startTime) {
        try {
            const result = await this.kubernetesService.getResources(resourceType, namespace);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get ${resourceType}: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const resources = result.data;
            const formattedResult = this.formatResourceList(resourceType, resources, namespace);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'get', resourceType, namespace }, `Found ${resources.length} ${resourceType}`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get ${resourceType}: ${errorMessage}`)
            ]);
        }
    }
    async describeResource(resourceType, resourceName, namespace, startTime) {
        try {
            const result = await this.kubernetesService.describeResource(resourceType, resourceName, namespace);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to describe ${resourceType}/${resourceName}: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const output = `**${resourceType}/${resourceName}**${namespace ? ` in namespace \`${namespace}\`` : ''}\n\n\`\`\`\n${result.data}\n\`\`\``;
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'describe', resourceType, resourceName, namespace }, 'Resource described', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(output)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to describe ${resourceType}/${resourceName}: ${errorMessage}`)
            ]);
        }
    }
    async getLogs(podName, namespace, lines, startTime) {
        try {
            const result = await this.kubernetesService.getLogs(podName, namespace, lines || 100);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get logs for ${podName}: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const output = `**Logs for pod \`${podName}\`**${namespace ? ` in namespace \`${namespace}\`` : ''}${lines ? ` (last ${lines} lines)` : ''}\n\n\`\`\`\n${result.data}\n\`\`\``;
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'logs', podName, namespace, lines }, 'Logs retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(output)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get logs for ${podName}: ${errorMessage}`)
            ]);
        }
    }
    async getCurrentContext(startTime) {
        try {
            const result = await this.kubernetesService.getCurrentContext();
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get current context: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const output = `**Current Kubernetes Context:** \`${result.data}\``;
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'context' }, 'Context retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(output)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get current context: ${errorMessage}`)
            ]);
        }
    }
    async getClusterInfo(startTime) {
        try {
            const result = await this.kubernetesService.getClusterInfo();
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get cluster info: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const output = `**Kubernetes Cluster Information**\n\n\`\`\`\n${result.data}\n\`\`\``;
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'cluster-info' }, 'Cluster info retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(output)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get cluster info: ${errorMessage}`)
            ]);
        }
    }
    async getNamespaces(startTime) {
        try {
            const result = await this.kubernetesService.getNamespaces();
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get namespaces: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const namespaces = result.data;
            const formattedResult = this.formatNamespaceList(namespaces);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'namespaces' }, `Found ${namespaces.length} namespaces`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get namespaces: ${errorMessage}`)
            ]);
        }
    }
    formatResourceList(resourceType, resources, namespace) {
        if (resources.length === 0) {
            return `No ${resourceType} found${namespace ? ` in namespace \`${namespace}\`` : ''}.`;
        }
        let output = `**${resourceType.toUpperCase()}**${namespace ? ` in namespace \`${namespace}\`` : ''} (${resources.length} found)\n\n`;
        output += '| Name | Status | Age |\n';
        output += '| --- | --- | --- |\n';
        for (const resource of resources.slice(0, 20)) { // Limit to 20 items
            const name = ToolHelpers_1.ToolHelpers.escapeMarkdown(resource.metadata.name);
            const status = this.getResourceStatus(resource);
            const age = this.getResourceAge(resource.metadata.creationTimestamp);
            output += `| ${name} | ${status} | ${age} |\n`;
        }
        if (resources.length > 20) {
            output += `\n... and ${resources.length - 20} more ${resourceType}`;
        }
        return output;
    }
    formatNamespaceList(namespaces) {
        if (namespaces.length === 0) {
            return 'No namespaces found.';
        }
        let output = `**NAMESPACES** (${namespaces.length} found)\n\n`;
        output += '| Name | Status | Age |\n';
        output += '| --- | --- | --- |\n';
        for (const ns of namespaces) {
            const name = ToolHelpers_1.ToolHelpers.escapeMarkdown(ns.metadata.name);
            const status = ns.status?.phase || 'Active';
            const age = this.getResourceAge(ns.metadata.creationTimestamp);
            output += `| ${name} | ${status} | ${age} |\n`;
        }
        return output;
    }
    getResourceStatus(resource) {
        if (resource.kind === 'Pod') {
            return resource.status?.phase || 'Unknown';
        }
        else if (resource.kind === 'Deployment') {
            const ready = resource.status?.readyReplicas || 0;
            const desired = resource.status?.replicas || 0;
            return `${ready}/${desired}`;
        }
        else if (resource.kind === 'Service') {
            return resource.spec?.type || 'Unknown';
        }
        return 'Active';
    }
    getResourceAge(creationTimestamp) {
        if (!creationTimestamp) {
            return 'Unknown';
        }
        const created = new Date(creationTimestamp);
        const now = new Date();
        const diffMs = now.getTime() - created.getTime();
        const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
        const hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
        const minutes = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
        if (days > 0) {
            return `${days}d`;
        }
        else if (hours > 0) {
            return `${hours}h`;
        }
        else {
            return `${minutes}m`;
        }
    }
}
exports.KubernetesTool = KubernetesTool;
//# sourceMappingURL=KubernetesTool.js.map