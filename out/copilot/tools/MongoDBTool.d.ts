import * as vscode from 'vscode';
import { Sort } from 'mongodb';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
interface MongoDBToolInput {
    action: 'find' | 'count' | 'collections' | 'describe';
    collection?: string;
    query?: object;
    limit?: number;
    sort?: Sort;
}
export declare class MongoDBTool implements CopilotTool<MongoDBToolInput> {
    readonly id = "mongodb";
    readonly displayName = "MongoDB";
    readonly description = "Query MongoDB collections, count documents, and explore database structure";
    readonly tags: string[];
    private mongoService?;
    initialize(): Promise<void>;
    dispose(): void;
    validateInput(input: MongoDBToolInput): ValidationResult;
    getMetadata(): ToolMetadata;
    invoke(options: vscode.LanguageModelToolInvocationOptions<MongoDBToolInput>): Promise<vscode.LanguageModelToolResult>;
    private findDocuments;
    private countDocuments;
    private listCollections;
    private describeCollection;
    private formatFindResult;
    private formatCollectionList;
    private formatCollectionInfo;
}
export {};
//# sourceMappingURL=MongoDBTool.d.ts.map