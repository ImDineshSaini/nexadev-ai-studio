import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { GitHubConfig, GitHubUser, GitHubRepository, GitHubIssue, GitHubPullRequest, GitHubCommit, GitHubWorkflowRun, GitHubSearchResult, GitHubFile } from './GitHubTypes';
export declare class GitHubService extends BaseApiService {
    private currentUser?;
    constructor(config: GitHubConfig);
    getServiceName(): string;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    getCurrentUser(): Promise<ApiResult<GitHubUser>>;
    searchRepositories(query: string, options?: {
        per_page?: number;
        sort?: string;
        order?: string;
    }): Promise<ApiResult<GitHubSearchResult<GitHubRepository>>>;
    getRepository(owner: string, repo: string): Promise<ApiResult<GitHubRepository>>;
    getUserRepositories(username?: string, options?: {
        per_page?: number;
        sort?: string;
        type?: string;
    }): Promise<ApiResult<GitHubRepository[]>>;
    searchIssues(query: string, options?: {
        per_page?: number;
        sort?: string;
        order?: string;
    }): Promise<ApiResult<GitHubSearchResult<GitHubIssue>>>;
    getRepositoryIssues(owner: string, repo: string, options?: {
        state?: string;
        per_page?: number;
        sort?: string;
    }): Promise<ApiResult<GitHubIssue[]>>;
    getIssue(owner: string, repo: string, issueNumber: number): Promise<ApiResult<GitHubIssue>>;
    searchPullRequests(query: string, options?: {
        per_page?: number;
        sort?: string;
        order?: string;
    }): Promise<ApiResult<GitHubSearchResult<GitHubIssue>>>;
    getRepositoryPullRequests(owner: string, repo: string, options?: {
        state?: string;
        per_page?: number;
        sort?: string;
    }): Promise<ApiResult<GitHubPullRequest[]>>;
    getPullRequest(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubPullRequest>>;
    getPullRequestFiles(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubFile[]>>;
    getPullRequestCommits(owner: string, repo: string, pullNumber: number): Promise<ApiResult<GitHubCommit[]>>;
    getRepositoryWorkflowRuns(owner: string, repo: string, options?: {
        per_page?: number;
        status?: string;
        branch?: string;
    }): Promise<ApiResult<{
        workflow_runs: GitHubWorkflowRun[];
    }>>;
    getPullRequestWorkflowRuns(owner: string, repo: string, pullNumber: number): Promise<ApiResult<{
        workflow_runs: GitHubWorkflowRun[];
    }>>;
    globalSearch(query: string, type?: 'repositories' | 'issues' | 'code' | 'commits' | 'users', options?: {
        per_page?: number;
    }): Promise<ApiResult<any>>;
    getPullRequestWithDetails(owner: string, repo: string, pullNumber: number): Promise<ApiResult<{
        pullRequest: GitHubPullRequest;
        files?: GitHubFile[];
        workflowRuns?: GitHubWorkflowRun[];
    }>>;
    getRepositoryContent(owner: string, repo: string, path?: string, ref?: string): Promise<ApiResult<GitHubFile | GitHubFile[]>>;
    getRepositoryCommits(owner: string, repo: string, options?: {
        per_page?: number;
        sha?: string;
        path?: string;
        author?: string;
        since?: string;
        until?: string;
    }): Promise<ApiResult<GitHubCommit[]>>;
}
//# sourceMappingURL=GitHubService.d.ts.map