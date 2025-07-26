import { User, ResourceMetadata, SearchResponse, PaginatedResponse } from '../base/ApiTypes';
export interface JiraConfig {
    url: string;
    email: string;
    token: string;
}
export interface JiraUser extends User {
    accountId: string;
    accountType: 'atlassian' | 'app' | 'customer';
    timeZone?: string;
    locale?: string;
}
export interface JiraProject extends ResourceMetadata {
    key: string;
    name: string;
    description?: string;
    projectTypeKey: string;
    lead?: JiraUser;
    avatar?: string;
    url: string;
    issueTypes: JiraIssueType[];
    components: JiraComponent[];
}
export interface JiraIssueType {
    id: string;
    name: string;
    description?: string;
    iconUrl?: string;
    subtask: boolean;
    hierarchyLevel?: number;
}
export interface JiraComponent {
    id: string;
    name: string;
    description?: string;
    lead?: JiraUser;
    assigneeType: 'PROJECT_DEFAULT' | 'COMPONENT_LEAD' | 'PROJECT_LEAD' | 'UNASSIGNED';
}
export interface JiraPriority {
    id: string;
    name: string;
    description?: string;
    iconUrl?: string;
    statusColor?: string;
}
export interface JiraStatus {
    id: string;
    name: string;
    description?: string;
    iconUrl?: string;
    statusCategory: {
        id: number;
        key: string;
        colorName: string;
        name: string;
    };
}
export interface JiraResolution {
    id: string;
    name: string;
    description?: string;
}
export interface JiraIssue extends ResourceMetadata {
    key: string;
    summary: string;
    description?: JiraContent;
    issueType: JiraIssueType;
    status: JiraStatus;
    priority?: JiraPriority;
    resolution?: JiraResolution;
    assignee?: JiraUser;
    reporter?: JiraUser;
    project: JiraProject;
    components: JiraComponent[];
    labels: string[];
    fixVersions: JiraVersion[];
    affectedVersions: JiraVersion[];
    parent?: {
        id: string;
        key: string;
        summary: string;
    };
    subtasks: {
        id: string;
        key: string;
        summary: string;
        status: JiraStatus;
    }[];
    links: JiraIssueLink[];
    attachments: JiraAttachment[];
    comments: PaginatedResponse<JiraComment>;
    worklog: PaginatedResponse<JiraWorklog>;
    customFields?: Record<string, any>;
    url: string;
    timeTracking?: {
        originalEstimate?: string;
        remainingEstimate?: string;
        timeSpent?: string;
        originalEstimateSeconds?: number;
        remainingEstimateSeconds?: number;
        timeSpentSeconds?: number;
    };
}
export interface JiraVersion {
    id: string;
    name: string;
    description?: string;
    archived: boolean;
    released: boolean;
    releaseDate?: string;
    userReleaseDate?: string;
    projectId: string;
}
export interface JiraIssueLink {
    id: string;
    type: {
        id: string;
        name: string;
        inward: string;
        outward: string;
    };
    inwardIssue?: {
        id: string;
        key: string;
        summary: string;
        status: JiraStatus;
    };
    outwardIssue?: {
        id: string;
        key: string;
        summary: string;
        status: JiraStatus;
    };
}
export interface JiraAttachment {
    id: string;
    filename: string;
    author: JiraUser;
    created: string;
    size: number;
    mimeType: string;
    content: string;
    thumbnail?: string;
}
export interface JiraComment extends ResourceMetadata {
    author: JiraUser;
    body: JiraContent;
    updateAuthor?: JiraUser;
    visibility?: {
        type: 'group' | 'role';
        value: string;
    };
}
export interface JiraWorklog extends ResourceMetadata {
    author: JiraUser;
    comment?: JiraContent;
    timeSpent: string;
    timeSpentSeconds: number;
    started: string;
    updateAuthor?: JiraUser;
    visibility?: {
        type: 'group' | 'role';
        value: string;
    };
}
export interface JiraContent {
    type: 'doc';
    version: number;
    content: JiraContentNode[];
}
export interface JiraContentNode {
    type: string;
    attrs?: Record<string, any>;
    content?: JiraContentNode[];
    text?: string;
    marks?: {
        type: string;
        attrs?: Record<string, any>;
    }[];
}
export interface JiraSearchOptions {
    jql?: string;
    keywords?: string[];
    projects?: string[];
    issueTypes?: string[];
    statuses?: string[];
    assignees?: string[];
    reporters?: string[];
    priorities?: string[];
    labels?: string[];
    components?: string[];
    fixVersions?: string[];
    createdDate?: {
        start?: string;
        end?: string;
    };
    updatedDate?: {
        start?: string;
        end?: string;
    };
    orderBy?: 'created' | 'updated' | 'priority' | 'status' | 'assignee';
    sortOrder?: 'asc' | 'desc';
    maxResults?: number;
    startAt?: number;
    fields?: string[];
    expand?: string[];
}
export interface JiraSearchResult extends SearchResponse<JiraIssue> {
    jql: string;
    maxResults: number;
    startAt: number;
    expand: string[];
    names?: Record<string, string>;
    schema?: Record<string, any>;
}
export interface CreateIssueRequest {
    project: {
        key: string;
    } | {
        id: string;
    };
    summary: string;
    description?: JiraContent;
    issueType: {
        id: string;
    } | {
        name: string;
    };
    assignee?: {
        accountId: string;
    } | {
        emailAddress: string;
    };
    reporter?: {
        accountId: string;
    } | {
        emailAddress: string;
    };
    priority?: {
        id: string;
    } | {
        name: string;
    };
    labels?: string[];
    components?: ({
        id: string;
    } | {
        name: string;
    })[];
    fixVersions?: ({
        id: string;
    } | {
        name: string;
    })[];
    parent?: {
        key: string;
    } | {
        id: string;
    };
    customFields?: Record<string, any>;
}
export interface UpdateIssueRequest {
    summary?: string;
    description?: JiraContent;
    assignee?: {
        accountId: string;
    } | {
        emailAddress: string;
    } | null;
    priority?: {
        id: string;
    } | {
        name: string;
    };
    labels?: string[];
    components?: ({
        id: string;
    } | {
        name: string;
    })[];
    fixVersions?: ({
        id: string;
    } | {
        name: string;
    })[];
    customFields?: Record<string, any>;
}
export interface TransitionIssueRequest {
    transition: {
        id: string;
    } | {
        name: string;
    };
    fields?: Record<string, any>;
    update?: Record<string, any>;
    comment?: {
        body: JiraContent;
        visibility?: {
            type: 'group' | 'role';
            value: string;
        };
    };
}
export interface JiraBoard {
    id: number;
    name: string;
    type: 'scrum' | 'kanban';
    location: {
        projectId: string;
        projectKey: string;
        projectName: string;
    };
}
export interface JiraSprint {
    id: number;
    name: string;
    state: 'future' | 'active' | 'closed';
    startDate?: string;
    endDate?: string;
    completeDate?: string;
    goal?: string;
    boardId: number;
}
export interface JiraWebhookEvent {
    timestamp: number;
    webhookEvent: string;
    issue_event_type_name?: string;
    user: JiraUser;
    issue?: JiraIssue;
    comment?: JiraComment;
    worklog?: JiraWorklog;
    changelog?: {
        id: string;
        items: {
            field: string;
            fieldtype: string;
            from?: string;
            fromString?: string;
            to?: string;
            toString?: string;
        }[];
    };
}
//# sourceMappingURL=JiraTypes.d.ts.map