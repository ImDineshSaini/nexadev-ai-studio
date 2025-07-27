import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface GitHubToolInput {
    keywords: string[];
    type?: 'repositories' | 'issues' | 'pull_requests' | 'all';
    owner?: string;
    repo?: string;
    detailed?: boolean;
}
export declare class GitHubTool implements CopilotTool<GitHubToolInput> {
    readonly id = "github";
    readonly displayName = "GitHub";
    readonly description = "Search GitHub repositories, issues, and pull requests";
    readonly tags: string[];
    private githubService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: GitHubToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<GitHubToolInput>): Promise<vscode.LanguageModelToolResult>;
    private searchRepositoriesWithService;
    private searchIssuesWithService;
    private searchPullRequestsWithService;
}
export {};
//# sourceMappingURL=GitHubTool.d.ts.map