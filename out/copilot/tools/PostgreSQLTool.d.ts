import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface PostgreSQLToolInput {
    query?: string;
    table?: string;
    action: 'query' | 'describe' | 'tables';
    limit?: number;
    schema?: string;
}
export declare class PostgreSQLTool implements CopilotTool<PostgreSQLToolInput> {
    readonly id = "postgresql";
    readonly displayName = "PostgreSQL";
    readonly description = "Execute queries, explore tables, and interact with PostgreSQL databases";
    readonly tags: string[];
    private pgService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: PostgreSQLToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<PostgreSQLToolInput>): Promise<vscode.LanguageModelToolResult>;
    private executeQuery;
    private describeTable;
    private listTables;
    private formatQueryResult;
    private formatTableSchema;
    private formatTableList;
}
export {};
//# sourceMappingURL=PostgreSQLTool.d.ts.map