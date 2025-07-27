"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitHubService = void 0;
const BaseApiService_1 = require("../base/BaseApiService");
class GitHubService extends BaseApiService_1.BaseApiService {
    currentUser;
    constructor(config) {
        super(config);
        // GitHub uses "token" prefix for Personal Access Tokens
        this.client.setAuthHeader(`token ${config.token}`);
    }
    getServiceName() {
        return 'GitHub';
    }
    // Connection and health checks
    async testConnection() {
        return this.executeRequest(async () => {
            const response = await this.client.get('/user');
            return {
                ...response,
                data: {
                    status: 'healthy',
                    serverInfo: {
                        name: 'GitHub',
                        version: 'v3',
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
            const response = await this.client.get('/user');
            this.currentUser = response.data;
            return response;
        }, 'get current user');
    }
    // Repository operations
    async searchRepositories(query, options) {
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
    async getRepository(owner, repo) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}`);
            return response;
        }, 'get repository');
    }
    async getUserRepositories(username, options) {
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
    async searchIssues(query, options) {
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
    async getRepositoryIssues(owner, repo, options) {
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
    async getIssue(owner, repo, issueNumber) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/issues/${issueNumber}`);
            return response;
        }, 'get issue');
    }
    // Pull request operations
    async searchPullRequests(query, options) {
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
    async getRepositoryPullRequests(owner, repo, options) {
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
    async getPullRequest(owner, repo, pullNumber) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}`);
            return response;
        }, 'get pull request');
    }
    async getPullRequestFiles(owner, repo, pullNumber) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}/files`);
            return response;
        }, 'get pull request files');
    }
    async getPullRequestCommits(owner, repo, pullNumber) {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}/commits`);
            return response;
        }, 'get pull request commits');
    }
    // Workflow operations
    async getRepositoryWorkflowRuns(owner, repo, options) {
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
    async getPullRequestWorkflowRuns(owner, repo, pullNumber) {
        return this.executeRequest(async () => {
            const prResponse = await this.client.get(`/repos/${owner}/${repo}/pulls/${pullNumber}`);
            const headSha = prResponse.data.head.sha;
            const response = await this.client.get(`/repos/${owner}/${repo}/actions/runs?head_sha=${headSha}`);
            return response;
        }, 'get pull request workflow runs');
    }
    // Generic search across all types
    async globalSearch(query, type, options) {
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
    async getPullRequestWithDetails(owner, repo, pullNumber) {
        try {
            // Get base pull request data
            const prResult = await this.getPullRequest(owner, repo, pullNumber);
            if (!prResult.success) {
                return {
                    success: false,
                    error: prResult.error
                };
            }
            const result = {
                pullRequest: prResult.data
            };
            // Try to get files (may fail due to permissions)
            try {
                const filesResult = await this.getPullRequestFiles(owner, repo, pullNumber);
                if (filesResult.success) {
                    result.files = filesResult.data;
                }
            }
            catch (error) {
                console.log(`Could not fetch files for PR #${pullNumber}: ${error}`);
            }
            // Try to get workflow runs (may fail due to permissions)
            try {
                const workflowResult = await this.getPullRequestWorkflowRuns(owner, repo, pullNumber);
                if (workflowResult.success && workflowResult.data) {
                    result.workflowRuns = workflowResult.data.workflow_runs;
                }
            }
            catch (error) {
                console.log(`Could not fetch workflow runs for PR #${pullNumber}: ${error}`);
            }
            return {
                success: true,
                data: result
            };
        }
        catch (error) {
            return this.handleError(error, 'get pull request with details');
        }
    }
    // Repository content operations
    async getRepositoryContent(owner, repo, path = '', ref) {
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
    async getRepositoryCommits(owner, repo, options) {
        const params = new URLSearchParams({
            per_page: String(options?.per_page || 10)
        });
        if (options?.sha)
            params.append('sha', options.sha);
        if (options?.path)
            params.append('path', options.path);
        if (options?.author)
            params.append('author', options.author);
        if (options?.since)
            params.append('since', options.since);
        if (options?.until)
            params.append('until', options.until);
        return this.executeRequest(async () => {
            const response = await this.client.get(`/repos/${owner}/${repo}/commits?${params}`);
            return response;
        }, 'get repository commits');
    }
}
exports.GitHubService = GitHubService;
//# sourceMappingURL=GitHubService.js.map