import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface GitLabToolInput {
    keywords: string[];
    type?: 'projects' | 'issues' | 'merge_requests' | 'all';
    projectId?: string;
    detailed?: boolean;
}
export declare class GitLabTool implements CopilotTool<GitLabToolInput> {
    readonly id = "gitlab";
    readonly displayName = "GitLab";
    readonly description = "Search GitLab projects, issues, and merge requests";
    readonly tags: string[];
    private gitlabService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: GitLabToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<GitLabToolInput>): Promise<vscode.LanguageModelToolResult>;
    private searchProjectsWithService;
    private searchIssuesWithService;
    private searchMergeRequestsWithService;
}
export declare class InnerSourceTool implements CopilotTool<GitLabToolInput> {
    readonly id = "innersource";
    readonly displayName = "InnerSource";
    readonly description = "Search internal GitLab repositories and resources (alias for GitLab)";
    readonly tags: string[];
    private gitlabTool;
    validateInput(input: GitLabToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    initialize(): Promise<void>;
    dispose(): void;
    invoke(options: vscode.LanguageModelToolInvocationOptions<GitLabToolInput>): Promise<vscode.LanguageModelToolResult>;
}
export {};
//# sourceMappingURL=GitLabTool.d.ts.map