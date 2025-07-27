import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import {
    GitHubConfig,
    GitHubUser,
    GitHubRepository,
    GitHubIssue,
    GitHubPullRequest,
    GitHubCommit,
    GitHubWorkflowRun,
    GitHubSearchOptions,
    GitHubSearchResult,
    GitHubFile
} from './GitHubTypes';

export class GitHubService extends BaseApiService {
    private currentUser?: GitHubUser;

    constructor(config: GitHubConfig) {
        super(config);
        // GitHub uses "token" prefix for Personal Access Tokens
        this.client.setAuthHeader(`token ${config.token}`);
    }

    getServiceName(): string {
        return 'GitHub';
    }

    // Connection and health checks
    async testConnection(): Promise<ApiResult<ServiceHealth>> {
        return this.executeRequest(async () => {
            const response = await this.client.get('/user');
            return {
                ...response,
                data: {
                    status: 'healthy' as const,
                    serverInfo: {
                        name: 'GitHub',
                        version: 'v3',
                        url: this.config.url
                    }
                }
            };
        }, 'connection test');
    }

    async getCurrentUser(): Promise<ApiResult<GitHubUser>> {
        if (this.currentUser) {
            return { success: true, data: this.currentUser };
        }

        return this.executeRequest(async () => {
            const response = await this.client.get('/user');
            this.currentUser = response.data;
            return response;
        }, 'get current user');
    }

    // Repository operations
    async searchRepositories(query: string, options?: { per_page?: number; sort?: string; order?: string }): Promise<ApiResult<GitHubSearchResult<GitHubRepository>>> {
        const params = new URLSearchParams({
            q: query,
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated',
            order: options?.order || 'desc'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`/search/repositories?${params}`);
            return response;
        }, 'search repositories');
    }

    async getRepository(owner: string, repo: string): Promise<ApiResult<GitHubRepository>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}`);
            return response;
        }, 'get repository');
    }

    async getUserRepositories(username?: string, options?: { per_page?: number; sort?: string; type?: string }): Promise<ApiResult<GitHubRepository[]>> {
        const endpoint = username ? `/users/${username}/repos` : '/user/repos';
        const params = new URLSearchParams({
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated',
            type: options?.type || 'all'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`${endpoint}?${params}`);
            return response;
        }, 'get user repositories');
    }

    // Issue operations
    async searchIssues(query: string, options?: { per_page?: number; sort?: string; order?: string }): Promise<ApiResult<GitHubSearchResult<GitHubIssue>>> {
        const params = new URLSearchParams({
            q: query,
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated',
            order: options?.order || 'desc'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`/search/issues?${params}`);
            return response;
        }, 'search issues');
    }

    async getRepositoryIssues(owner: string, repo: string, options?: { state?: string; per_page?: number; sort?: string }): Promise<ApiResult<GitHubIssue[]>> {
        const params = new URLSearchParams({
            state: options?.state || 'open',
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/issues?${params}`);
            return response;
        }, 'get repository issues');
    }

    async getIssue(owner: string, repo: string, issueNumber: number): Promise<ApiResult<GitHubIssue>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/issues/${issueNumber}`);
            return response;
        }, 'get issue');
    }

    // Pull request operations
    async searchPullRequests(query: string, options?: { per_page?: number; sort?: string; order?: string }): Promise<ApiResult<GitHubSearchResult<GitHubIssue>>> {
        // GitHub treats PRs as issues in search, so we need to add "is:pr" to the query
        const prQuery = query.includes('is:pr') ? query : `${query} is:pr`;
        const params = new URLSearchParams({
            q: prQuery,
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated',
            order: options?.order || 'desc'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`/search/issues?${params}`);
            return response;
        }, 'search pull requests');
    }

    async getRepositoryPullRequests(owner: string, repo: string, options?: { state?: string; per_page?: number; sort?: string }): Promise<ApiResult<GitHubPullRequest[]>> {
        const params = new URLSearchParams({
            state: options?.state || 'open',
            per_page: String(options?.per_page || 10),
            sort: options?.sort || 'updated'
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls?${params}`);
            return response;
        }, 'get repository pull requests');
    }

    async getPullRequest(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubPullRequest>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}`);
            return response;
        }, 'get pull request');
    }

    async getPullRequestFiles(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubFile[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}/files`);
            return response;
        }, 'get pull request files');
    }

    async getPullRequestCommits(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubCommit[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}/commits`);
            return response;
        }, 'get pull request commits');
    }

    // Workflow operations
    async getRepositoryWorkflowRuns(owner: string, repo: string, options?: { per_page?: number; status?: string; branch?: string }): Promise<ApiResult<{ workflow_runs: GitHubWorkflowRun[] }>> {
        const params = new URLSearchParams({
            per_page: String(options?.per_page || 10)
        });

        if (options?.status) {
            params.append('status', options.status);
        }
        if (options?.branch) {
            params.append('branch', options.branch);
        }

        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/actions/runs?${params}`);
            return response;
        }, 'get repository workflow runs');
    }

    async getPullRequestWorkflowRuns(owner: string, repo: string, pullNumber: number): Promise<ApiResult<{ workflow_runs: GitHubWorkflowRun[] }>> {
        return this.executeRequest(async () => {
            const prResponse = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}`);
            const headSha = prResponse.data.head.sha;
            
            const response = await this.client.get(`/repos/${owner}/${repo}/actions/runs?head_sha=${headSha}`);
            return response;
        }, 'get pull request workflow runs');
    }

    // Generic search across all types
    async globalSearch(query: string, type?: 'repositories' | 'issues' | 'code' | 'commits' | 'users', options?: { per_page?: number }): Promise<ApiResult<any>> {
        const endpoint = type ? `/search/${type}` : '/search/repositories';
        const params = new URLSearchParams({
            q: query,
            per_page: String(options?.per_page || 10)
        });

        return this.executeRequest(async () => {
            const response = await this.client.get(`${endpoint}?${params}`);
            return response;
        }, 'global search');
    }

    // Helper method to get pull request details with related data
    async getPullRequestWithDetails(owner: string, repo: string, pullNumber: number): Promise<ApiResult<{
        pullRequest: GitHubPullRequest;
        files?: GitHubFile[];
        workflowRuns?: GitHubWorkflowRun[];
    }>> {
        try {
            // Get base pull request data
            const prResult = await this.getPullRequest(owner, repo, pullNumber);
            if (!prResult.success) {
                return {
                    success: false,
                    error: prResult.error
                };
            }

            const result: any = {
                pullRequest: prResult.data
            };

            // Try to get files (may fail due to permissions)
            try {
                const filesResult = await this.getPullRequestFiles(owner, repo, pullNumber);
                if (filesResult.success) {
                    result.files = filesResult.data;
                }
            } catch (error) {
                console.log(`Could not fetch files for PR #${pullNumber}: ${error}`);
            }

            // Try to get workflow runs (may fail due to permissions)
            try {
                const workflowResult = await this.getPullRequestWorkflowRuns(owner, repo, pullNumber);
                if (workflowResult.success && workflowResult.data) {
                    result.workflowRuns = workflowResult.data.workflow_runs;
                }
            } catch (error) {
                console.log(`Could not fetch workflow runs for PR #${pullNumber}: ${error}`);
            }

            return {
                success: true,
                data: result
            };
        } catch (error) {
            return this.handleError(error, 'get pull request with details');
        }
    }

    // Repository content operations
    async getRepositoryContent(owner: string, repo: string, path: string = '', ref?: string): Promise<ApiResult<GitHubFile | GitHubFile[]>> {
        const params = new URLSearchParams();
        if (ref) {
            params.append('ref', ref);
        }

        const queryString = params.toString();
        const endpoint = `/repos/${owner}/${repo}/contents/${path}${queryString ? `?${queryString}` : ''}`;

        return this.executeRequest(async () => {
            const response = await this.client.get(endpoint);
            return response;
        }, 'get repository content');
    }

    // Repository commits operations
    async getRepositoryCommits(owner: string, repo: string, options?: { per_page?: number; sha?: string; path?: string; author?: string; since?: string; until?: string }): Promise<ApiResult<GitHubCommit[]>> {
        const params = new URLSearchParams({
            per_page: String(options?.per_page || 10)
        });

        if (options?.sha) params.append('sha', options.sha);
        if (options?.path) params.append('path', options.path);
        if (options?.author) params.append('author', options.author);
        if (options?.since) params.append('since', options.since);
        if (options?.until) params.append('until', options.until);

        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/commits?${params}`);
            return response;
        }, 'get repository commits');
    }
}