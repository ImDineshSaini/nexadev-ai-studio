import { ValidationResult, ToolExecutionContext, CopilotToolResult } from '../types/ToolTypes';
export declare class ToolHelpers {
    static validateRequiredFields(input: any, requiredFields: string[]): ValidationResult;
    static validateFieldTypes(input: any, fieldTypes: Record<string, string>): ValidationResult;
    static validateArrayField(input: any, field: string, minLength?: number, maxLength?: number): ValidationResult;
    static formatValidationErrors(validationResult: ValidationResult): string;
    static createErrorResult(message: string, details?: string): CopilotToolResult;
    static createNotConfiguredResult(serviceName: string, commandName: string): CopilotToolResult;
    static truncateText(text: string, maxLength: number, suffix?: string): string;
    static cleanAndNormalizeText(text: string): string;
    static extractKeywords(text: string, minLength?: number): string[];
    static validateUrl(url: string): boolean;
    static buildMarkdownLink(text: string, url: string): string;
    static escapeMarkdown(text: string): string;
    static formatRelativeDate(date: string | Date): string;
    static formatDate(date: string | Date, format?: 'short' | 'long' | 'iso'): string;
    static createSuccessResult(content: string, metadata?: Partial<CopilotToolResult['metadata']>): CopilotToolResult;
    static createNoResultsMessage(searchTerm: string, service: string): string;
    static createExecutionContext(requestId?: string): ToolExecutionContext;
    private static generateSessionId;
    private static generateRequestId;
    static measureExecutionTime<T>(operation: () => Promise<T>): Promise<{
        result: T;
        duration: number;
    }>;
    static withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T>;
    static logToolExecution(toolId: string, input: any, output: any, duration: number): void;
    static sanitizeForLogging(data: any): any;
}
//# sourceMappingURL=ToolHelpers.d.ts.map