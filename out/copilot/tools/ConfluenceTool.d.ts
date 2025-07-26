import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface ConfluenceToolInput {
    keywords?: string[];
    pageId?: string;
    spaceKey?: string;
}
export declare class ConfluenceTool implements CopilotTool<ConfluenceToolInput> {
    readonly id = "confluence";
    readonly displayName = "Confluence";
    readonly description = "Search Confluence pages, get page content, and browse your knowledge base";
    readonly tags: string[];
    validateInput(input: ConfluenceToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<ConfluenceToolInput>): Promise<vscode.LanguageModelToolResult>;
    private getSpecificPage;
    private searchPages;
    private formatPage;
    private formatSearchResults;
    private extractTextContent;
}
export {};
//# sourceMappingURL=ConfluenceTool.d.ts.map