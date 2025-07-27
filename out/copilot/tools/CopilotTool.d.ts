import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface CopilotToolInput {
    action: 'complete' | 'explain' | 'review' | 'chat' | 'usage';
    code?: string;
    message?: string;
    language?: string;
    maxTokens?: number;
    temperature?: number;
}
export declare class CopilotAssistantTool implements CopilotTool<CopilotToolInput> {
    readonly id = "copilot";
    readonly displayName = "GitHub Copilot";
    readonly description = "AI-powered code completion, explanation, review, and chat assistance";
    readonly tags: string[];
    private copilotService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: CopilotToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<CopilotToolInput>): Promise<vscode.LanguageModelToolResult>;
    private getCodeCompletion;
    private explainCode;
    private reviewCode;
    private chatAssistance;
    private getTokenUsage;
    private formatCodeCompletion;
    private formatCodeExplanation;
    private formatCodeReview;
    private formatChatResponse;
    private formatTokenUsage;
}
export {};
//# sourceMappingURL=CopilotTool.d.ts.map