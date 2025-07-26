"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitLabService = void 0;
const BaseApiService_1 = require("../base/BaseApiService");
class GitLabService extends BaseApiService_1.BaseApiService {
    currentUser;
    constructor(config) {
        super(config);
        this.setAuthentication(config.token, 'Bearer');
    }
    getServiceName() {
        return 'GitLab';
    }
    // Connection and health checks
    async testConnection() {
        return this.executeRequest(async () => {
            const response = await this.client.get('/api/v4/version');
            return {
                ...response,
                data: {
                    status: 'healthy',
                    serverInfo: {
                        name: 'GitLab',
                        version: response.data.version || 'unknown',
                        url: this.config.url
                    }
                }
            };
        }, 'connection test');
    }
    async getCurrentUser() {
        if (this.currentUser) {
            return { success: true, data: this.currentUser };
        }
        return this.executeRequest(async () => {
            const response = await this.client.get('/api/v4/user');
            this.currentUser = response.data;
            return response;
        }, 'get current user');
    }
    // Project operations
    async searchProjects(query, options) {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10),
            order_by: options?.order_by || 'last_activity_at'
        });
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects?${params}`);
            return response;
        }, 'search projects');
    }
    async getProject(projectId) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}`);
            return response;
        }, 'get project');
    }
    // Issue operations
    async searchIssues(query, options) {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10),
            order_by: options?.order_by || 'updated_at'
        });
        if (options?.project_id) {
            params.append('scope', 'all');
        }
        else {
            params.append('scope', 'all');
        }
        const endpoint = options?.project_id
            ? `/api/v4/projects/${options.project_id}/issues?${params}`
            : `/api/v4/issues?${params}`;
        return this.executeRequest(async () => {
            const response = await this.client.get(endpoint);
            return response;
        }, 'search issues');
    }
    async getIssue(projectId, issueIid) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/issues/${issueIid}`);
            return response;
        }, 'get issue');
    }
    // Merge request operations
    async searchMergeRequests(query, options) {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10),
            order_by: options?.order_by || 'updated_at'
        });
        if (options?.project_id) {
            params.append('scope', 'all');
        }
        else {
            params.append('scope', 'all');
        }
        const endpoint = options?.project_id
            ? `/api/v4/projects/${options.project_id}/merge_requests?${params}`
            : `/api/v4/merge_requests?${params}`;
        return this.executeRequest(async () => {
            const response = await this.client.get(endpoint);
            return response;
        }, 'search merge requests');
    }
    async getMergeRequest(projectId, mergeRequestIid) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}`);
            return response;
        }, 'get merge request');
    }
    async getMergeRequestChanges(projectId, mergeRequestIid) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/changes`);
            return {
                ...response,
                data: response.data.changes || []
            };
        }, 'get merge request changes');
    }
    async getMergeRequestCommits(projectId, mergeRequestIid) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/commits`);
            return response;
        }, 'get merge request commits');
    }
    // Pipeline operations
    async getMergeRequestPipelines(projectId, mergeRequestIid) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/pipelines`);
            return response;
        }, 'get merge request pipelines');
    }
    // Generic search across all types
    async globalSearch(query, scope, options) {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10)
        });
        if (scope) {
            params.append('scope', scope);
        }
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/search?${params}`);
            return response;
        }, 'global search');
    }
    // Helper method to get merge request details with related data
    async getMergeRequestWithDetails(projectId, mergeRequestIid) {
        try {
            // Get base merge request data
            const mrResult = await this.getMergeRequest(projectId, mergeRequestIid);
            if (!mrResult.success) {
                return {
                    success: false,
                    error: mrResult.error
                };
            }
            const result = {
                mergeRequest: mrResult.data
            };
            // Try to get changes (may fail due to permissions)
            try {
                const changesResult = await this.getMergeRequestChanges(projectId, mergeRequestIid);
                if (changesResult.success) {
                    result.changes = changesResult.data;
                }
            }
            catch (error) {
                // Ignore permission errors for changes
                console.log(`Could not fetch changes for MR ${mergeRequestIid}: ${error}`);
            }
            // Try to get pipelines (may fail due to permissions)
            try {
                const pipelinesResult = await this.getMergeRequestPipelines(projectId, mergeRequestIid);
                if (pipelinesResult.success) {
                    result.pipelines = pipelinesResult.data;
                }
            }
            catch (error) {
                // Ignore permission errors for pipelines
                console.log(`Could not fetch pipelines for MR ${mergeRequestIid}: ${error}`);
            }
            return {
                success: true,
                data: result
            };
        }
        catch (error) {
            return this.handleError(error, 'get merge request with details');
        }
    }
}
exports.GitLabService = GitLabService;
//# sourceMappingURL=GitLabService.js.map