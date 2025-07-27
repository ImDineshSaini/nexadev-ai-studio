import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface MongoDBToolInput {
    uri: string;
    dbName: string;
    collection: string;
    query: object;
}
export declare class MongoDBTool implements CopilotTool<MongoDBToolInput> {
    readonly id = "mongodb";
    readonly displayName = "MongoDB";
    readonly description = "Connects to MongoDB and runs basic queries.";
    readonly tags: string[];
    private client;
    private db;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: MongoDBToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    private connect;
    private disconnect;
    private runQuery;
    invoke(options: vscode.LanguageModelToolInvocationOptions<MongoDBToolInput>): Promise<vscode.LanguageModelToolResult>;
}
export {};
//# sourceMappingURL=MongoDBTool.d.ts.map