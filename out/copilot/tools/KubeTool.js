"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KubeTool = void 0;
const KubernetesTool_1 = require("./KubernetesTool");
class KubeTool {
    id = 'kube';
    displayName = 'Kube';
    description = 'Alias for Kubernetes tool - manage Kubernetes resources and get cluster information using kubectl';
    tags = ['kube', 'kubernetes', 'k8s', 'kubectl', 'cluster', 'pods'];
    kubernetesTool;
    constructor() {
        this.kubernetesTool = new KubernetesTool_1.KubernetesTool();
    }
    async initialize() {
        await this.kubernetesTool.initialize();
    }
    dispose() {
        this.kubernetesTool.dispose();
    }
    validateInput(input) {
        return this.kubernetesTool.validateInput(input);
    }
    getMetadata() {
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
    async invoke(options) {
        return this.kubernetesTool.invoke(options);
    }
}
exports.KubeTool = KubeTool;
//# sourceMappingURL=KubeTool.js.map