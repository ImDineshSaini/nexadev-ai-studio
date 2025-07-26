import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { JiraConfig, JiraIssue, JiraProject, JiraUser, JiraSearchOptions, JiraSearchResult, CreateIssueRequest, UpdateIssueRequest, TransitionIssueRequest, JiraComment, JiraBoard, JiraSprint, JiraContent } from './JiraTypes';
export declare class JiraService extends BaseApiService {
    private currentUser?;
    constructor(config: JiraConfig);
    getServiceName(): string;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    getCurrentUser(): Promise<ApiResult<JiraUser>>;
    getIssue(issueKey: string, options?: {
        expand?: string[];
        fields?: string[];
    }): Promise<ApiResult<JiraIssue>>;
    searchIssues(options: JiraSearchOptions): Promise<ApiResult<JiraSearchResult>>;
    createIssue(issueData: CreateIssueRequest): Promise<ApiResult<JiraIssue>>;
    updateIssue(issueKey: string, updateData: UpdateIssueRequest): Promise<ApiResult<void>>;
    transitionIssue(issueKey: string, transition: TransitionIssueRequest): Promise<ApiResult<void>>;
    deleteIssue(issueKey: string): Promise<ApiResult<void>>;
    getComments(issueKey: string, options?: {
        startAt?: number;
        maxResults?: number;
    }): Promise<ApiResult<JiraComment[]>>;
    addComment(issueKey: string, body: JiraContent, visibility?: {
        type: 'group' | 'role';
        value: string;
    }): Promise<ApiResult<JiraComment>>;
    getProjects(options?: {
        expand?: string[];
        recent?: boolean;
    }): Promise<ApiResult<JiraProject[]>>;
    getProject(projectKey: string, expand?: string[]): Promise<ApiResult<JiraProject>>;
    getBoards(): Promise<ApiResult<JiraBoard[]>>;
    getSprints(boardId: number): Promise<ApiResult<JiraSprint[]>>;
    private buildSearchPayload;
    private buildJqlFromOptions;
    private transformIssue;
    private extractCustomFields;
    simpleSearch(keywords: string, maxResults?: number): Promise<ApiResult<JiraIssue[]>>;
    getIssueByKey(issueKey: string): Promise<ApiResult<JiraIssue>>;
}
//# sourceMappingURL=JiraService.d.ts.map