import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { User, ServiceHealth } from '../base/ApiTypes';
import {
    JiraConfig,
    JiraIssue,
    JiraProject,
    JiraUser,
    JiraSearchOptions,
    JiraSearchResult,
    CreateIssueRequest,
    UpdateIssueRequest,
    TransitionIssueRequest,
    JiraComment,
    JiraWorklog,
    JiraBoard,
    JiraSprint,
    JiraContent
} from './JiraTypes';

export class JiraService extends BaseApiService {
    private currentUser?: JiraUser;

    constructor(config: JiraConfig) {
        super(config);
        this.setBasicAuth(config.email, config.token);
    }

    getServiceName(): string {
        return 'Jira';
    }

    // Connection and health checks
    async testConnection(): Promise<ApiResult<ServiceHealth>> {
        return this.executeRequest(async () => {
            const response = await this.client.get('/rest/api/3/serverInfo');
            return {
                ...response,
                data: {
                    status: 'healthy' as const,
                    serverInfo: {
                        name: response.data.serverTitle || 'Jira',
                        version: response.data.version || 'unknown',
                        url: this.config.url
                    }
                }
            };
        }, 'connection test');
    }

    async getCurrentUser(): Promise<ApiResult<JiraUser>> {
        if (this.currentUser) {
            return { success: true, data: this.currentUser };
        }

        const result = await this.executeRequest(async () => {
            return this.client.get('/rest/api/3/myself');
        }, 'get current user');

        if (result.success && result.data) {
            this.currentUser = result.data;
        }

        return result;
    }

    // Issue operations
    async getIssue(issueKey: string, options?: { expand?: string[]; fields?: string[] }): Promise<ApiResult<JiraIssue>> {
        const params = new URLSearchParams();
        
        if (options?.expand) {
            params.append('expand', options.expand.join(','));
        }
        
        if (options?.fields) {
            params.append('fields', options.fields.join(','));
        }

        const queryString = params.toString();
        const path = `/rest/api/3/issue/${issueKey}${queryString ? `?${queryString}` : ''}`;

        return this.executeRequest(async () => {
            const response = await this.client.get(path);
            
            // Transform response to our JiraIssue type
            const issue = this.transformIssue(response.data);
            
            return {
                ...response,
                data: issue
            };
        }, `get issue ${issueKey}`);
    }

    async searchIssues(options: JiraSearchOptions): Promise<ApiResult<JiraSearchResult>> {
        const cacheKey = `search:${JSON.stringify(options)}`;
        const cached = this.getCached<JiraSearchResult>(cacheKey);
        
        if (cached) {
            return { success: true, data: cached };
        }

        return this.executeRequest(async () => {
            const searchPayload = this.buildSearchPayload(options);
            const response = await this.client.post('/rest/api/3/search', searchPayload);
            
            // Transform response
            const result: JiraSearchResult = {
                items: response.data.issues?.map((issue: any) => this.transformIssue(issue)) || [],
                total: response.data.total || 0,
                query: options.jql || this.buildJqlFromOptions(options),
                jql: response.data.jql || '',
                maxResults: response.data.maxResults || 50,
                startAt: response.data.startAt || 0,
                expand: response.data.expand || []
            };

            // Cache successful results for 5 minutes
            this.setCached(cacheKey, result, 300000);
            
            return {
                ...response,
                data: result
            };
        }, 'search issues');
    }

    async createIssue(issueData: CreateIssueRequest): Promise<ApiResult<JiraIssue>> {
        return this.executeRequest(async () => {
            const response = await this.client.post('/rest/api/3/issue', { fields: issueData });
            
            // Get the created issue with full details
            if (response.data.key) {
                const issueResult = await this.getIssue(response.data.key);
                if (issueResult.success) {
                    return {
                        ...response,
                        data: issueResult.data
                    };
                }
            }
            
            return response;
        }, 'create issue');
    }

    async updateIssue(issueKey: string, updateData: UpdateIssueRequest): Promise<ApiResult<void>> {
        return this.executeRequest(async () => {
            return this.client.put(`/rest/api/3/issue/${issueKey}`, { fields: updateData });
        }, `update issue ${issueKey}`);
    }

    async transitionIssue(issueKey: string, transition: TransitionIssueRequest): Promise<ApiResult<void>> {
        return this.executeRequest(async () => {
            return this.client.post(`/rest/api/3/issue/${issueKey}/transitions`, transition);
        }, `transition issue ${issueKey}`);
    }

    async deleteIssue(issueKey: string): Promise<ApiResult<void>> {
        return this.executeRequest(async () => {
            return this.client.delete(`/rest/api/3/issue/${issueKey}`);
        }, `delete issue ${issueKey}`);
    }

    // Comments
    async getComments(issueKey: string, options?: { startAt?: number; maxResults?: number }): Promise<ApiResult<JiraComment[]>> {
        const params = new URLSearchParams();
        if (options?.startAt) params.append('startAt', options.startAt.toString());
        if (options?.maxResults) params.append('maxResults', options.maxResults.toString());
        
        const queryString = params.toString();
        const path = `/rest/api/3/issue/${issueKey}/comment${queryString ? `?${queryString}` : ''}`;

        return this.executeRequest(async () => {
            const response = await this.client.get(path);
            return {
                ...response,
                data: response.data.comments || []
            };
        }, `get comments for ${issueKey}`);
    }

    async addComment(issueKey: string, body: JiraContent, visibility?: { type: 'group' | 'role'; value: string }): Promise<ApiResult<JiraComment>> {
        const comment = { body, visibility };
        
        return this.executeRequest(async () => {
            return this.client.post(`/rest/api/3/issue/${issueKey}/comment`, comment);
        }, `add comment to ${issueKey}`);
    }

    // Projects
    async getProjects(options?: { expand?: string[]; recent?: boolean }): Promise<ApiResult<JiraProject[]>> {
        const params = new URLSearchParams();
        if (options?.expand) params.append('expand', options.expand.join(','));
        if (options?.recent) params.append('recent', 'true');
        
        const queryString = params.toString();
        const path = `/rest/api/3/project${queryString ? `?${queryString}` : ''}`;

        return this.executeRequest(async () => {
            return this.client.get(path);
        }, 'get projects');
    }

    async getProject(projectKey: string, expand?: string[]): Promise<ApiResult<JiraProject>> {
        const params = new URLSearchParams();
        if (expand) params.append('expand', expand.join(','));
        
        const queryString = params.toString();
        const path = `/rest/api/3/project/${projectKey}${queryString ? `?${queryString}` : ''}`;

        return this.executeRequest(async () => {
            return this.client.get(path);
        }, `get project ${projectKey}`);
    }

    // Agile/Sprint operations
    async getBoards(): Promise<ApiResult<JiraBoard[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get('/rest/agile/1.0/board');
            return {
                ...response,
                data: response.data.values || []
            };
        }, 'get boards');
    }

    async getSprints(boardId: number): Promise<ApiResult<JiraSprint[]>> {
        return this.executeRequest(async () => {
            const response = await this.client.get(`/rest/agile/1.0/board/${boardId}/sprint`);
            return {
                ...response,
                data: response.data.values || []
            };
        }, `get sprints for board ${boardId}`);
    }

    // Utility methods
    private buildSearchPayload(options: JiraSearchOptions): any {
        const payload: any = {
            jql: options.jql || this.buildJqlFromOptions(options),
            maxResults: options.maxResults || 50,
            startAt: options.startAt || 0
        };

        if (options.fields) {
            payload.fields = options.fields;
        }

        if (options.expand) {
            payload.expand = options.expand;
        }

        return payload;
    }

    private buildJqlFromOptions(options: JiraSearchOptions): string {
        const conditions: string[] = [];

        if (options.keywords && options.keywords.length > 0) {
            const keywordCondition = options.keywords
                .map(keyword => `text ~ "${keyword}"`)
                .join(' AND ');
            conditions.push(`(${keywordCondition})`);
        }

        if (options.projects && options.projects.length > 0) {
            conditions.push(`project in (${options.projects.join(', ')})`);
        }

        if (options.issueTypes && options.issueTypes.length > 0) {
            conditions.push(`issuetype in (${options.issueTypes.join(', ')})`);
        }

        if (options.statuses && options.statuses.length > 0) {
            conditions.push(`status in (${options.statuses.join(', ')})`);
        }

        if (options.assignees && options.assignees.length > 0) {
            conditions.push(`assignee in (${options.assignees.join(', ')})`);
        }

        if (options.reporters && options.reporters.length > 0) {
            conditions.push(`reporter in (${options.reporters.join(', ')})`);
        }

        if (options.priorities && options.priorities.length > 0) {
            conditions.push(`priority in (${options.priorities.join(', ')})`);
        }

        if (options.labels && options.labels.length > 0) {
            const labelConditions = options.labels.map(label => `labels = "${label}"`);
            conditions.push(`(${labelConditions.join(' OR ')})`);
        }

        if (options.createdDate) {
            if (options.createdDate.start) {
                conditions.push(`created >= "${options.createdDate.start}"`);
            }
            if (options.createdDate.end) {
                conditions.push(`created <= "${options.createdDate.end}"`);
            }
        }

        if (options.updatedDate) {
            if (options.updatedDate.start) {
                conditions.push(`updated >= "${options.updatedDate.start}"`);
            }
            if (options.updatedDate.end) {
                conditions.push(`updated <= "${options.updatedDate.end}"`);
            }
        }

        let jql = conditions.length > 0 ? conditions.join(' AND ') : 'order by updated DESC';

        // Add ordering
        if (options.orderBy) {
            const order = options.sortOrder || 'desc';
            jql += ` ORDER BY ${options.orderBy} ${order.toUpperCase()}`;
        } else if (!jql.includes('ORDER BY')) {
            jql += ' ORDER BY updated DESC';
        }

        return jql;
    }

    private transformIssue(rawIssue: any): JiraIssue {
        const fields = rawIssue.fields || {};
        
        return {
            id: rawIssue.id,
            key: rawIssue.key,
            summary: fields.summary || '',
            description: fields.description,
            issueType: fields.issuetype,
            status: fields.status,
            priority: fields.priority,
            resolution: fields.resolution,
            assignee: fields.assignee,
            reporter: fields.reporter,
            project: fields.project,
            components: fields.components || [],
            labels: fields.labels || [],
            fixVersions: fields.fixVersions || [],
            affectedVersions: fields.versions || [],
            parent: fields.parent,
            subtasks: fields.subtasks || [],
            links: fields.issuelinks || [],
            attachments: fields.attachment || [],
            comments: { results: [], total: 0 }, // Will be loaded separately if needed
            worklog: { results: [], total: 0 }, // Will be loaded separately if needed
            customFields: this.extractCustomFields(fields),
            url: `${this.config.url}/browse/${rawIssue.key}`,
            created: fields.created,
            updated: fields.updated,
            version: 1, // Jira doesn't expose version in the same way
            timeTracking: fields.timetracking
        };
    }

    private extractCustomFields(fields: any): Record<string, any> {
        const customFields: Record<string, any> = {};
        
        for (const [key, value] of Object.entries(fields)) {
            if (key.startsWith('customfield_')) {
                customFields[key] = value;
            }
        }
        
        return customFields;
    }

    // Helper for simple text search (used by Copilot tools)
    async simpleSearch(keywords: string, maxResults: number = 10): Promise<ApiResult<JiraIssue[]>> {
        const searchOptions: JiraSearchOptions = {
            keywords: keywords.split(' ').filter(k => k.trim()),
            maxResults,
            fields: ['key', 'summary', 'status', 'assignee', 'reporter', 'created', 'updated', 'description', 'priority'],
            orderBy: 'updated'
        };

        const result = await this.searchIssues(searchOptions);
        
        if (result.success) {
            return {
                success: true,
                data: result.data?.items || []
            };
        }
        
        return {
            success: false,
            error: result.error
        };
    }

    // Get issue by key (used by Copilot tools)
    async getIssueByKey(issueKey: string): Promise<ApiResult<JiraIssue>> {
        return this.getIssue(issueKey, {
            fields: ['key', 'summary', 'status', 'assignee', 'reporter', 'created', 'updated', 'description', 'priority', 'project']
        });
    }
}