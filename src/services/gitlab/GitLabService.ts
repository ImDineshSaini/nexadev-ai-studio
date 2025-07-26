import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import {
    GitLabConfig,
    GitLabUser,
    GitLabProject,
    GitLabIssue,
    GitLabMergeRequest,
    GitLabMergeRequestChange,
    GitLabSearchOptions,
    GitLabSearchResult,
    GitLabPipeline
} from './GitLabTypes';

export class GitLabService extends BaseApiService {
    private currentUser?: GitLabUser;

    constructor(config: GitLabConfig) {
        super(config);
        this.setAuthentication(config.token, 'Bearer');
    }

    getServiceName(): string {
        return 'GitLab';
    }

    // Connection and health checks
    async testConnection(): Promise<ApiResult<ServiceHealth>> {
        return this.executeRequest(async () => {
            const response = await this.client.get('/api/v4/version');
            return {
                ...response,
                data: {
                    status: 'healthy' as const,
                    serverInfo: {
                        name: 'GitLab',
                        version: response.data.version || 'unknown',
                        url: this.config.url
                    }
                }
            };
        }, 'connection test');
    }

    async getCurrentUser(): Promise<ApiResult<GitLabUser>> {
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
    async searchProjects(query: string, options?: { per_page?: number; order_by?: string }): Promise<ApiResult<GitLabProject[]>> {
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

    async getProject(projectId: number | string): Promise<ApiResult<GitLabProject>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}`);
            return response;
        }, 'get project');
    }

    // Issue operations
    async searchIssues(query: string, options?: { project_id?: number; per_page?: number; order_by?: string }): Promise<ApiResult<GitLabIssue[]>> {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10),
            order_by: options?.order_by || 'updated_at'
        });

        if (options?.project_id) {
            params.append('scope', 'all');
        } else {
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

    async getIssue(projectId: number | string, issueIid: number): Promise<ApiResult<GitLabIssue>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/issues/${issueIid}`);
            return response;
        }, 'get issue');
    }

    // Merge request operations
    async searchMergeRequests(query: string, options?: { project_id?: number; per_page?: number; order_by?: string }): Promise<ApiResult<GitLabMergeRequest[]>> {
        const params = new URLSearchParams({
            search: query,
            per_page: String(options?.per_page || 10),
            order_by: options?.order_by || 'updated_at'
        });

        if (options?.project_id) {
            params.append('scope', 'all');
        } else {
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

    async getMergeRequest(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabMergeRequest>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}`);
            return response;
        }, 'get merge request');
    }

    async getMergeRequestChanges(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabMergeRequestChange[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/changes`);
            return {
                ...response,
                data: response.data.changes || []
            };
        }, 'get merge request changes');
    }

    async getMergeRequestCommits(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<any[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/commits`);
            return response;
        }, 'get merge request commits');
    }

    // Pipeline operations
    async getMergeRequestPipelines(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabPipeline[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/api/v4/projects/${projectId}/merge_requests/${mergeRequestIid}/pipelines`);
            return response;
        }, 'get merge request pipelines');
    }

    // Generic search across all types
    async globalSearch(query: string, scope?: 'projects' | 'issues' | 'merge_requests', options?: { per_page?: number }): Promise<ApiResult<any[]>> {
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
    async getMergeRequestWithDetails(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<{
        mergeRequest: GitLabMergeRequest;
        changes?: GitLabMergeRequestChange[];
        pipelines?: GitLabPipeline[];
    }>> {
        try {
            // Get base merge request data
            const mrResult = await this.getMergeRequest(projectId, mergeRequestIid);
            if (!mrResult.success) {
                return {
                    success: false,
                    error: mrResult.error
                };
            }

            const result: any = {
                mergeRequest: mrResult.data
            };

            // Try to get changes (may fail due to permissions)
            try {
                const changesResult = await this.getMergeRequestChanges(projectId, mergeRequestIid);
                if (changesResult.success) {
                    result.changes = changesResult.data;
                }
            } catch (error) {
                // Ignore permission errors for changes
                console.log(`Could not fetch changes for MR ${mergeRequestIid}: ${error}`);
            }

            // Try to get pipelines (may fail due to permissions)
            try {
                const pipelinesResult = await this.getMergeRequestPipelines(projectId, mergeRequestIid);
                if (pipelinesResult.success) {
                    result.pipelines = pipelinesResult.data;
                }
            } catch (error) {
                // Ignore permission errors for pipelines
                console.log(`Could not fetch pipelines for MR ${mergeRequestIid}: ${error}`);
            }

            return {
                success: true,
                data: result
            };
        } catch (error) {
            return this.handleError(error, 'get merge request with details');
        }
    }
}