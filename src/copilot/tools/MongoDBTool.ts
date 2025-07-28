import * as vscode from 'vscode';
import { Sort } from 'mongodb';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';
import { SimpleSettingsManager } from '../../settings/SimpleSettingsManager';
import { MongoDBService } from '../../services/mongodb/MongoDBService';
import { ChatTokenDetector } from '../../security/ChatTokenDetector';

interface MongoDBToolInput {
    action: 'find' | 'count' | 'collections' | 'describe';
    collection?: string;
    query?: object;
    limit?: number;
    sort?: Sort;
}

export class MongoDBTool implements CopilotTool<MongoDBToolInput> {
    readonly id = 'mongodb';
    readonly displayName = 'MongoDB';
    readonly description = 'Query MongoDB collections, count documents, and explore database structure';
    readonly tags = ['database', 'mongodb', 'nosql', 'query'];
    
    private mongoService?: MongoDBService;

    async initialize(): Promise<void> {
        try {
            // Try secure storage first, fallback to legacy
            const config = await SimpleSettingsManager.getMongoDBConfig();
            if (config) {
                this.mongoService = new MongoDBService(config);
            }
        } catch (error) {
            console.error('Failed to load MongoDB configuration:', error);
        }
    }

    dispose(): void {
        if (this.mongoService) {
            this.mongoService.dispose();
            this.mongoService = undefined;
        }
    }

    validateInput(input: MongoDBToolInput): ValidationResult {
        if (!input.action) {
            return {
                isValid: false,
                errors: [{
                    field: 'action',
                    message: 'Action is required (find, count, collections, or describe)',
                    code: 'MISSING_ACTION',
                    severity: 'error'
                }]
            };
        }

        if (['find', 'count', 'describe'].includes(input.action) && !input.collection) {
            return {
                isValid: false,
                errors: [{
                    field: 'collection',
                    message: `Collection name is required for action "${input.action}"`,
                    code: 'MISSING_COLLECTION',
                    severity: 'error'
                }]
            };
        }

        return { isValid: true, errors: [] };
    }

    getMetadata(): ToolMetadata {
        return {
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Query MongoDB collections and explore database structure',
            modelDescription: 'Tool for querying MongoDB collections, counting documents, listing collections, and describing collection schemas. Supports document queries and aggregation operations.',
            tags: this.tags,
            category: 'database',
            version: '1.0.0',
            author: 'NexaDev AI Studio',
            capabilities: {
                search: true,
                create: false,
                update: false,
                delete: false,
                export: true,
                realtime: false
            },
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['find', 'count', 'collections', 'describe'],
                        description: 'Action to perform: find (query documents), count (count documents), collections (list collections), describe (collection schema)'
                    },
                    collection: {
                        type: 'string',
                        description: 'Collection name (for find, count, describe actions)'
                    },
                    query: {
                        type: 'object',
                        description: 'MongoDB query object (for find and count actions, default: {})'
                    },
                    limit: {
                        type: 'number',
                        description: 'Maximum number of documents to return (default: 100)'
                    },
                    sort: {
                        type: 'object',
                        description: 'Sort criteria for find operations (e.g., {createdAt: -1})'
                    }
                },
                required: ['action'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'List all collections',
                    description: 'Get all collections in the database',
                    input: { action: 'collections' },
                    command: '#mongodb collections'
                },
                {
                    title: 'Find documents',
                    description: 'Query documents in a collection',
                    input: { action: 'find', collection: 'users', query: {}, limit: 10 },
                    command: '#mongodb find users limit 10'
                },
                {
                    title: 'Count documents',
                    description: 'Count documents matching a query',
                    input: { action: 'count', collection: 'users', query: { active: true } },
                    command: '#mongodb count users where active=true'
                },
                {
                    title: 'Describe collection',
                    description: 'Get collection schema and sample documents',
                    input: { action: 'describe', collection: 'users' },
                    command: '#mongodb describe users'
                }
            ],
            requiresConfig: ['mongodb.uri', 'mongodb.dbName'],
            rateLimits: {
                requestsPerMinute: 10,
                requestsPerHour: 100
            }
        };
    }

    async invoke(options: vscode.LanguageModelToolInvocationOptions<MongoDBToolInput>): Promise<vscode.LanguageModelToolResult> {
        const startTime = Date.now();
        
        try {
            const inputText = JSON.stringify(options.input);
            const detectedTokens = ChatTokenDetector.scanForTokens(inputText);
            
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }

            const config = await SimpleSettingsManager.getMongoDBConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ MongoDB is not configured. Please configure your connection in settings.')
                ]);
            }

            if (!this.mongoService) {
                this.mongoService = new MongoDBService(config);
            }

            const parameters = options.input;
            
            switch (parameters.action) {
                case 'find':
                    return await this.findDocuments(parameters.collection!, parameters.query || {}, parameters.limit, parameters.sort, startTime);
                case 'count':
                    return await this.countDocuments(parameters.collection!, parameters.query || {}, startTime);
                case 'collections':
                    return await this.listCollections(startTime);
                case 'describe':
                    return await this.describeCollection(parameters.collection!, startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: find, count, collections, or describe')
                    ]);
            }

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ MongoDB tool execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async findDocuments(collection: string, query: object, limit?: number, sort?: Sort, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.mongoService!.find(collection, query, { limit: limit || 100, sort });
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Find operation failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatFindResult(result.data!, collection, query);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { collection, query }, `Found ${result.data!.length} documents`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Find operation failed: ${errorMessage}`)
            ]);
        }
    }

    private async countDocuments(collection: string, query: object, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.mongoService!.count(collection, query);
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Count operation failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const message = `**Document Count**\n\n**Collection:** ${ToolHelpers.escapeMarkdown(collection)}\n**Query:** \`${JSON.stringify(query)}\`\n**Count:** ${result.data} documents`;
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { collection, query }, `Count: ${result.data}`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(message)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Count operation failed: ${errorMessage}`)
            ]);
        }
    }

    private async listCollections(startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.mongoService!.getCollections();
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to list collections: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatCollectionList(result.data!);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, {}, `Listed ${result.data!.length} collections`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to list collections: ${errorMessage}`)
            ]);
        }
    }

    private async describeCollection(collection: string, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.mongoService!.getCollectionInfo(collection);
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to describe collection: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatCollectionInfo(result.data!, collection);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { collection }, 'Collection described', duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to describe collection: ${errorMessage}`)
            ]);
        }
    }

    private formatFindResult(documents: any[], collection: string, query: object): string {
        if (documents.length === 0) {
            return `**Query Results**\n\n**Collection:** ${ToolHelpers.escapeMarkdown(collection)}\n**Query:** \`${JSON.stringify(query)}\`\n\nNo documents found.`;
        }

        let output = `**Query Results** (${documents.length} document${documents.length === 1 ? '' : 's'})\n\n`;
        output += `**Collection:** ${ToolHelpers.escapeMarkdown(collection)}\n`;
        output += `**Query:** \`${JSON.stringify(query)}\`\n\n`;
        
        const maxDocs = Math.min(documents.length, 10);
        for (let i = 0; i < maxDocs; i++) {
            const doc = documents[i];
            output += `**Document ${i + 1}:**\n\`\`\`json\n${JSON.stringify(doc, null, 2)}\n\`\`\`\n\n`;
        }
        
        if (documents.length > maxDocs) {
            output += `*... ${documents.length - maxDocs} more documents*\n`;
        }
        
        return output;
    }

    private formatCollectionList(collections: any[]): string {
        if (collections.length === 0) {
            return 'No collections found in the database.';
        }

        let output = `**Database Collections** (${collections.length} collection${collections.length === 1 ? '' : 's'})\n\n`;
        
        output += '| Collection | Type | Size | Documents |\n';
        output += '| --- | --- | --- | --- |\n';
        
        for (const collection of collections) {
            output += `| ${ToolHelpers.escapeMarkdown(collection.name)} `;
            output += `| ${collection.type || 'collection'} `;
            output += `| ${collection.size || '-'} `;
            output += `| ${collection.count || '-'} |\n`;
        }
        
        return output;
    }

    private formatCollectionInfo(info: any, collection: string): string {
        let output = `**Collection: ${ToolHelpers.escapeMarkdown(collection)}**\n\n`;
        
        if (info.stats) {
            output += `**Statistics:**\n`;
            output += `- Document Count: ${info.stats.count || 0}\n`;
            output += `- Average Document Size: ${info.stats.avgObjSize || 0} bytes\n`;
            output += `- Total Size: ${info.stats.size || 0} bytes\n`;
            output += `- Storage Size: ${info.stats.storageSize || 0} bytes\n\n`;
        }
        
        if (info.indexes && info.indexes.length > 0) {
            output += `**Indexes:**\n`;
            for (const index of info.indexes) {
                output += `- ${ToolHelpers.escapeMarkdown(index.name)}: \`${JSON.stringify(index.key)}\`\n`;
            }
            output += '\n';
        }
        
        if (info.sampleDocuments && info.sampleDocuments.length > 0) {
            output += `**Sample Documents:**\n`;
            const maxSamples = Math.min(info.sampleDocuments.length, 3);
            for (let i = 0; i < maxSamples; i++) {
                const doc = info.sampleDocuments[i];
                output += `**Sample ${i + 1}:**\n\`\`\`json\n${JSON.stringify(doc, null, 2)}\n\`\`\`\n\n`;
            }
        }
        
        return output;
    }
}