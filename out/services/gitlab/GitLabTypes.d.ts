import { ServiceConfig } from '../base/BaseApiService';
export interface GitLabConfig extends ServiceConfig {
    token: string;
}
export interface GitLabUser {
    id: number;
    username: string;
    name: string;
    email?: string;
    avatar_url?: string;
    web_url: string;
}
export interface GitLabProject {
    id: number;
    name: string;
    description?: string;
    path: string;
    path_with_namespace: string;
    web_url: string;
    star_count: number;
    forks_count: number;
    last_activity_at: string;
    created_at: string;
    visibility: 'private' | 'internal' | 'public';
    namespace: {
        id: number;
        name: string;
        path: string;
        kind: string;
    };
}
export interface GitLabIssue {
    id: number;
    iid: number;
    title: string;
    description?: string;
    state: 'opened' | 'closed';
    created_at: string;
    updated_at: string;
    closed_at?: string;
    labels: string[];
    milestone?: {
        id: number;
        title: string;
        description?: string;
        state: string;
        due_date?: string;
    };
    assignees: GitLabUser[];
    assignee?: GitLabUser;
    author: GitLabUser;
    web_url: string;
    project_id: number;
    weight?: number;
    confidential: boolean;
}
export interface GitLabMergeRequest {
    id: number;
    iid: number;
    title: string;
    description?: string;
    state: 'opened' | 'closed' | 'merged';
    created_at: string;
    updated_at: string;
    merged_at?: string;
    closed_at?: string;
    source_branch: string;
    target_branch: string;
    labels: string[];
    assignees: GitLabUser[];
    assignee?: GitLabUser;
    author: GitLabUser;
    reviewer?: GitLabUser;
    reviewers: GitLabUser[];
    web_url: string;
    project_id: number;
    merge_status: string;
    pipeline?: {
        id: number;
        status: string;
        ref: string;
        sha: string;
        web_url: string;
    };
    changes_count?: number;
    additions?: number;
    deletions?: number;
    work_in_progress: boolean;
    draft: boolean;
    has_conflicts: boolean;
    blocking_discussions_resolved: boolean;
    approvals_before_merge?: number;
}
export interface GitLabMergeRequestChange {
    old_path: string;
    new_path: string;
    a_mode: string;
    b_mode: string;
    new_file: boolean;
    renamed_file: boolean;
    deleted_file: boolean;
    diff?: string;
}
export interface GitLabSearchOptions {
    scope?: 'projects' | 'issues' | 'merge_requests' | 'milestones' | 'wiki_blobs' | 'commits' | 'blobs' | 'users';
    search: string;
    per_page?: number;
    page?: number;
    order_by?: string;
    sort?: 'asc' | 'desc';
    project_id?: number;
    group_id?: number;
}
export interface GitLabSearchResult<T> {
    items: T[];
    total_count?: number;
    page: number;
    per_page: number;
    has_more: boolean;
}
export interface GitLabPipeline {
    id: number;
    status: 'created' | 'waiting_for_resource' | 'preparing' | 'pending' | 'running' | 'success' | 'failed' | 'canceled' | 'skipped' | 'manual' | 'scheduled';
    ref: string;
    sha: string;
    web_url: string;
    created_at: string;
    updated_at: string;
    started_at?: string;
    finished_at?: string;
    duration?: number;
    queued_duration?: number;
}
export interface GitLabCommit {
    id: string;
    short_id: string;
    title: string;
    message: string;
    author_name: string;
    author_email: string;
    authored_date: string;
    committer_name: string;
    committer_email: string;
    committed_date: string;
    created_at: string;
    web_url: string;
}
//# sourceMappingURL=GitLabTypes.d.ts.map