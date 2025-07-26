import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { GitLabConfig, GitLabUser, GitLabProject, GitLabIssue, GitLabMergeRequest, GitLabMergeRequestChange, GitLabPipeline } from './GitLabTypes';
export declare class GitLabService extends BaseApiService {
    private currentUser?;
    constructor(config: GitLabConfig);
    getServiceName(): string;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    getCurrentUser(): Promise<ApiResult<GitLabUser>>;
    searchProjects(query: string, options?: {
        per_page?: number;
        order_by?: string;
    }): Promise<ApiResult<GitLabProject[]>>;
    getProject(projectId: number | string): Promise<ApiResult<GitLabProject>>;
    searchIssues(query: string, options?: {
        project_id?: number;
        per_page?: number;
        order_by?: string;
    }): Promise<ApiResult<GitLabIssue[]>>;
    getIssue(projectId: number | string, issueIid: number): Promise<ApiResult<GitLabIssue>>;
    searchMergeRequests(query: string, options?: {
        project_id?: number;
        per_page?: number;
        order_by?: string;
    }): Promise<ApiResult<GitLabMergeRequest[]>>;
    getMergeRequest(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabMergeRequest>>;
    getMergeRequestChanges(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabMergeRequestChange[]>>;
    getMergeRequestCommits(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<any[]>>;
    getMergeRequestPipelines(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<GitLabPipeline[]>>;
    globalSearch(query: string, scope?: 'projects' | 'issues' | 'merge_requests', options?: {
        per_page?: number;
    }): Promise<ApiResult<any[]>>;
    getMergeRequestWithDetails(projectId: number | string, mergeRequestIid: number): Promise<ApiResult<{
        mergeRequest: GitLabMergeRequest;
        changes?: GitLabMergeRequestChange[];
        pipelines?: GitLabPipeline[];
    }>>;
}
//# sourceMappingURL=GitLabService.d.ts.map