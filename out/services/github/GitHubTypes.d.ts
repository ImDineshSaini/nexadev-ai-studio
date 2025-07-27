import { ServiceConfig } from '../base/BaseApiService';
export interface GitHubConfig extends ServiceConfig {
    token: string;
}
export interface GitHubUser {
    id: number;
    login: string;
    name?: string;
    email?: string;
    avatar_url?: string;
    html_url: string;
    type: 'User' | 'Organization';
    company?: string;
    location?: string;
    bio?: string;
}
export interface GitHubRepository {
    id: number;
    name: string;
    full_name: string;
    description?: string;
    html_url: string;
    clone_url: string;
    ssh_url: string;
    homepage?: string;
    language?: string;
    stargazers_count: number;
    watchers_count: number;
    forks_count: number;
    open_issues_count: number;
    size: number;
    default_branch: string;
    created_at: string;
    updated_at: string;
    pushed_at: string;
    private: boolean;
    archived: boolean;
    disabled: boolean;
    fork: boolean;
    topics: string[];
    visibility: 'public' | 'private' | 'internal';
    owner: GitHubUser;
    license?: {
        key: string;
        name: string;
        spdx_id: string;
        url?: string;
    };
}
export interface GitHubIssue {
    id: number;
    number: number;
    title: string;
    body?: string;
    state: 'open' | 'closed';
    state_reason?: 'completed' | 'not_planned' | 'reopened';
    created_at: string;
    updated_at: string;
    closed_at?: string;
    labels: GitHubLabel[];
    milestone?: GitHubMilestone;
    assignees: GitHubUser[];
    assignee?: GitHubUser;
    user: GitHubUser;
    html_url: string;
    repository_url: string;
    comments: number;
    pull_request?: {
        url: string;
        html_url: string;
        diff_url: string;
        patch_url: string;
    };
    locked: boolean;
    reactions: {
        total_count: number;
        '+1': number;
        '-1': number;
        laugh: number;
        hooray: number;
        confused: number;
        heart: number;
        rocket: number;
        eyes: number;
    };
}
export interface GitHubPullRequest {
    id: number;
    number: number;
    title: string;
    body?: string;
    state: 'open' | 'closed';
    created_at: string;
    updated_at: string;
    closed_at?: string;
    merged_at?: string;
    head: {
        label: string;
        ref: string;
        sha: string;
        user: GitHubUser;
        repo: GitHubRepository;
    };
    base: {
        label: string;
        ref: string;
        sha: string;
        user: GitHubUser;
        repo: GitHubRepository;
    };
    labels: GitHubLabel[];
    milestone?: GitHubMilestone;
    assignees: GitHubUser[];
    assignee?: GitHubUser;
    user: GitHubUser;
    html_url: string;
    diff_url: string;
    patch_url: string;
    issue_url: string;
    commits_url: string;
    review_comments_url: string;
    comments_url: string;
    statuses_url: string;
    mergeable?: boolean;
    mergeable_state: string;
    merged?: boolean;
    merged_by?: GitHubUser;
    comments: number;
    review_comments: number;
    commits: number;
    additions: number;
    deletions: number;
    changed_files: number;
    draft: boolean;
    requested_reviewers: GitHubUser[];
    requested_teams: GitHubTeam[];
    locked: boolean;
    auto_merge?: any;
}
export interface GitHubLabel {
    id: number;
    name: string;
    color: string;
    description?: string;
    default: boolean;
}
export interface GitHubMilestone {
    id: number;
    number: number;
    title: string;
    description?: string;
    state: 'open' | 'closed';
    created_at: string;
    updated_at: string;
    due_on?: string;
    closed_at?: string;
    creator: GitHubUser;
    open_issues: number;
    closed_issues: number;
}
export interface GitHubTeam {
    id: number;
    name: string;
    slug: string;
    description?: string;
    permission: string;
    privacy: 'secret' | 'closed';
    members_count: number;
    repos_count: number;
}
export interface GitHubCommit {
    sha: string;
    node_id: string;
    commit: {
        author: {
            name: string;
            email: string;
            date: string;
        };
        committer: {
            name: string;
            email: string;
            date: string;
        };
        message: string;
        tree: {
            sha: string;
            url: string;
        };
        url: string;
        comment_count: number;
        verification: {
            verified: boolean;
            reason: string;
            signature?: string;
            payload?: string;
        };
    };
    url: string;
    html_url: string;
    comments_url: string;
    author?: GitHubUser;
    committer?: GitHubUser;
    parents: Array<{
        sha: string;
        url: string;
        html_url: string;
    }>;
}
export interface GitHubWorkflowRun {
    id: number;
    name?: string;
    node_id: string;
    head_branch: string;
    head_sha: string;
    path: string;
    display_title: string;
    run_number: number;
    event: string;
    status: 'queued' | 'in_progress' | 'completed';
    conclusion?: 'action_required' | 'cancelled' | 'failure' | 'neutral' | 'success' | 'skipped' | 'stale' | 'timed_out';
    workflow_id: number;
    check_suite_id: number;
    check_suite_node_id: string;
    url: string;
    html_url: string;
    pull_requests: Array<{
        url: string;
        id: number;
        number: number;
        head: {
            ref: string;
            sha: string;
            repo: {
                id: number;
                name: string;
                url: string;
            };
        };
        base: {
            ref: string;
            sha: string;
            repo: {
                id: number;
                name: string;
                url: string;
            };
        };
    }>;
    created_at: string;
    updated_at: string;
    actor: GitHubUser;
    run_attempt: number;
    run_started_at: string;
    triggering_actor: GitHubUser;
    jobs_url: string;
    logs_url: string;
    check_suite_url: string;
    artifacts_url: string;
    cancel_url: string;
    rerun_url: string;
    workflow_url: string;
    head_commit: {
        id: string;
        tree_id: string;
        message: string;
        timestamp: string;
        author: {
            name: string;
            email: string;
        };
        committer: {
            name: string;
            email: string;
        };
    };
    repository: GitHubRepository;
    head_repository: GitHubRepository;
}
export interface GitHubSearchOptions {
    q: string;
    sort?: 'updated' | 'created' | 'pushed' | 'full_name' | 'stars' | 'forks' | 'help-wanted-issues' | 'reactions' | 'author-date' | 'committer-date';
    order?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}
export interface GitHubSearchResult<T> {
    total_count: number;
    incomplete_results: boolean;
    items: T[];
}
export interface GitHubFile {
    name: string;
    path: string;
    sha: string;
    size: number;
    url: string;
    html_url: string;
    git_url: string;
    download_url?: string;
    type: 'file' | 'dir';
    content?: string;
    encoding?: string;
    target?: string;
    submodule_git_url?: string;
    _links: {
        self: string;
        git: string;
        html: string;
    };
}
//# sourceMappingURL=GitHubTypes.d.ts.map