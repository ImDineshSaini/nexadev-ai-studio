import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface JiraToolInput {
    keywords?: string[];
    issueKey?: string;
}
export declare class JiraTool implements CopilotTool<JiraToolInput> {
    readonly id = "jira";
    readonly displayName = "Jira";
    readonly description = "Search Jira issues, get issue details, and interact with your Jira instance";
    readonly tags: string[];
    private jiraService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: JiraToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<JiraToolInput>): Promise<vscode.LanguageModelToolResult>;
    private getSpecificIssue;
    private searchIssues;
    private formatIssue;
    private formatSearchResults;
    private extractTextFromContent;
}
export {};
//# sourceMappingURL=JiraTool.d.ts.map