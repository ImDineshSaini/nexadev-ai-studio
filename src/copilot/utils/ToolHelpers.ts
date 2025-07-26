import * as vscode from 'vscode';
import { ValidationResult, ValidationError, ToolExecutionContext, CopilotToolResult } from '../types/ToolTypes';

export class ToolHelpers {
    
    // Input validation utilities
    static validateRequiredFields(input: any, requiredFields: string[]): ValidationResult {
        const errors: ValidationError[] = [];
        
        for (const field of requiredFields) {
            if (!input || input[field] === undefined || input[field] === null) {
                errors.push({
                    field,
                    message: `Field '${field}' is required`,
                    code: 'REQUIRED_FIELD_MISSING',
                    severity: 'error'
                });
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    static validateFieldTypes(input: any, fieldTypes: Record<string, string>): ValidationResult {
        const errors: ValidationError[] = [];
        
        for (const [field, expectedType] of Object.entries(fieldTypes)) {
            if (input[field] !== undefined && input[field] !== null) {
                const actualType = Array.isArray(input[field]) ? 'array' : typeof input[field];
                
                if (actualType !== expectedType) {
                    errors.push({
                        field,
                        message: `Field '${field}' must be of type ${expectedType}, got ${actualType}`,
                        code: 'INVALID_FIELD_TYPE',
                        severity: 'error'
                    });
                }
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    static validateArrayField(input: any, field: string, minLength?: number, maxLength?: number): ValidationResult {
        const errors: ValidationError[] = [];
        
        if (input[field] !== undefined) {
            if (!Array.isArray(input[field])) {
                errors.push({
                    field,
                    message: `Field '${field}' must be an array`,
                    code: 'INVALID_ARRAY_FIELD',
                    severity: 'error'
                });
            } else {
                const array = input[field] as any[];
                
                if (minLength !== undefined && array.length < minLength) {
                    errors.push({
                        field,
                        message: `Field '${field}' must have at least ${minLength} items`,
                        code: 'ARRAY_TOO_SHORT',
                        severity: 'error'
                    });
                }
                
                if (maxLength !== undefined && array.length > maxLength) {
                    errors.push({
                        field,
                        message: `Field '${field}' must have at most ${maxLength} items`,
                        code: 'ARRAY_TOO_LONG',
                        severity: 'error'
                    });
                }
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    // Error message formatting
    static formatValidationErrors(validationResult: ValidationResult): string {
        if (validationResult.isValid) {
            return '';
        }
        
        const errorMessages = validationResult.errors.map(error => {
            return `• ${error.message}`;
        });
        
        return `Invalid input:\n${errorMessages.join('\n')}`;
    }
    
    static createErrorResult(message: string, details?: string): CopilotToolResult {
        const fullMessage = details ? `${message}\n\nDetails: ${details}` : message;
        
        return {
            parts: [new vscode.LanguageModelTextPart(`❌ ${fullMessage}`)],
            metadata: {
                executionTime: 0,
                fromCache: false,
                resultCount: 0,
                hasMore: false
            }
        };
    }
    
    static createNotConfiguredResult(serviceName: string, commandName: string): CopilotToolResult {
        return {
            parts: [new vscode.LanguageModelTextPart(
                `⚠️ ${serviceName} is not configured. Please run "${commandName}" first to set up your connection.`
            )],
            metadata: {
                executionTime: 0,
                fromCache: false,
                resultCount: 0,
                hasMore: false
            }
        };
    }
    
    // Text processing utilities
    static truncateText(text: string, maxLength: number, suffix: string = '...'): string {
        if (text.length <= maxLength) {
            return text;
        }
        
        return text.substring(0, maxLength - suffix.length) + suffix;
    }
    
    static cleanAndNormalizeText(text: string): string {
        return text
            .replace(/\s+/g, ' ')  // Normalize whitespace
            .replace(/[\r\n]+/g, '\n')  // Normalize line breaks
            .trim();
    }
    
    static extractKeywords(text: string, minLength: number = 3): string[] {
        return text
            .toLowerCase()
            .split(/\s+/)
            .filter(word => word.length >= minLength)
            .filter(word => /^[a-zA-Z0-9]+$/.test(word))  // Only alphanumeric
            .filter((word, index, array) => array.indexOf(word) === index);  // Unique
    }
    
    // URL and link utilities
    static validateUrl(url: string): boolean {
        try {
            new URL(url);
            return url.startsWith('http://') || url.startsWith('https://');
        } catch {
            return false;
        }
    }
    
    static buildMarkdownLink(text: string, url: string): string {
        return `[${text}](${url})`;
    }
    
    static escapeMarkdown(text: string): string {
        return text.replace(/[\\`*_{}[\]()#+\-.!]/g, '\\$&');
    }
    
    // Date formatting utilities
    static formatRelativeDate(date: string | Date): string {
        const now = new Date();
        const targetDate = new Date(date);
        const diffMs = now.getTime() - targetDate.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) {
            return 'Today';
        } else if (diffDays === 1) {
            return 'Yesterday';
        } else if (diffDays < 7) {
            return `${diffDays} days ago`;
        } else if (diffDays < 30) {
            const weeks = Math.floor(diffDays / 7);
            return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
        } else if (diffDays < 365) {
            const months = Math.floor(diffDays / 30);
            return months === 1 ? '1 month ago' : `${months} months ago`;
        } else {
            const years = Math.floor(diffDays / 365);
            return years === 1 ? '1 year ago' : `${years} years ago`;
        }
    }
    
    static formatDate(date: string | Date, format: 'short' | 'long' | 'iso' = 'short'): string {
        const d = new Date(date);
        
        switch (format) {
            case 'short':
                return d.toLocaleDateString();
            case 'long':
                return d.toLocaleDateString(undefined, { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                });
            case 'iso':
                return d.toISOString().split('T')[0];
            default:
                return d.toLocaleDateString();
        }
    }
    
    // Result formatting utilities
    static createSuccessResult(content: string, metadata?: Partial<CopilotToolResult['metadata']>): CopilotToolResult {
        return {
            parts: [new vscode.LanguageModelTextPart(content)],
            metadata: {
                executionTime: 0,
                fromCache: false,
                resultCount: 0,
                hasMore: false,
                ...metadata
            }
        };
    }
    
    static createNoResultsMessage(searchTerm: string, service: string): string {
        return `No results found in ${service} for "${searchTerm}". Try:\n` +
               `• Different keywords or terms\n` +
               `• Broader search criteria\n` +
               `• Checking your ${service} permissions`;
    }
    
    // Context utilities
    static createExecutionContext(requestId?: string): ToolExecutionContext {
        return {
            sessionId: this.generateSessionId(),
            requestId: requestId || this.generateRequestId(),
            timestamp: Date.now(),
            source: 'chat'
        };
    }
    
    private static generateSessionId(): string {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    private static generateRequestId(): string {
        return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    // Performance utilities
    static measureExecutionTime<T>(operation: () => Promise<T>): Promise<{ result: T; duration: number }> {
        const start = Date.now();
        return operation().then(result => ({
            result,
            duration: Date.now() - start
        }));
    }
    
    static async withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
        const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error(`Operation timed out after ${timeoutMs}ms`)), timeoutMs);
        });
        
        return Promise.race([operation, timeoutPromise]);
    }
    
    // Debug utilities
    static logToolExecution(toolId: string, input: any, output: any, duration: number): void {
        if (process.env.NODE_ENV === 'development') {
            console.log(`[Tool Execution] ${toolId}`, {
                input,
                output: typeof output === 'string' ? output.substring(0, 200) + '...' : output,
                duration: `${duration}ms`
            });
        }
    }
    
    static sanitizeForLogging(data: any): any {
        if (typeof data !== 'object' || data === null) {
            return data;
        }
        
        const sanitized = { ...data };
        
        // Remove sensitive fields
        const sensitiveFields = ['token', 'password', 'apiKey', 'secret', 'credential'];
        for (const field of sensitiveFields) {
            if (sanitized[field]) {
                sanitized[field] = '[REDACTED]';
            }
        }
        
        return sanitized;
    }
}