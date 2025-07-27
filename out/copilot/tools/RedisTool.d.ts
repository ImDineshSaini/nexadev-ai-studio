import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface RedisToolInput {
    action: 'get' | 'set' | 'delete' | 'keys' | 'stats';
    key?: string;
    value?: string;
    pattern?: string;
    ttl?: number;
    limit?: number;
}
export declare class RedisTool implements CopilotTool<RedisToolInput> {
    readonly id = "redis";
    readonly displayName = "Redis";
    readonly description = "Manage Redis cache data, keys, and perform cache operations";
    readonly tags: string[];
    private redisService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: RedisToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<RedisToolInput>): Promise<vscode.LanguageModelToolResult>;
    private getValue;
    private setValue;
    private deleteKey;
    private listKeys;
    private getStats;
    private formatKeyValue;
    private formatKeyList;
    private formatStats;
}
export {};
//# sourceMappingURL=RedisTool.d.ts.map