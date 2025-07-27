
import * as vscode from 'vscode';
import { MongoClient, Db } from 'mongodb';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';



interface MongoDBToolInput {
  uri: string;
  dbName: string;
  collection: string;
  query: object;
}

export class MongoDBTool implements CopilotTool<MongoDBToolInput> {
  readonly id = 'mongodb';
  readonly displayName = 'MongoDB';
  readonly description = 'Connects to MongoDB and runs basic queries.';
  readonly tags = ['database', 'mongodb', 'query'];
  private client: MongoClient | null = null;
  private db: Db | null = null;

  async initialize(): Promise<void> {}
  dispose(): void { this.disconnect(); }

  validateInput(input: MongoDBToolInput): ValidationResult {
    const errors = [];
  if (!input.uri) errors.push({ field: 'uri', message: 'MongoDB URI required', code: 'MISSING_URI', severity: 'error' as const });
  if (!input.dbName) errors.push({ field: 'dbName', message: 'Database name required', code: 'MISSING_DB', severity: 'error' as const });
  if (!input.collection) errors.push({ field: 'collection', message: 'Collection required', code: 'MISSING_COLLECTION', severity: 'error' as const });
  if (!input.query) errors.push({ field: 'query', message: 'Query object required', code: 'MISSING_QUERY', severity: 'error' as const });
  return { isValid: errors.length === 0, errors };
  }

  getMetadata(): ToolMetadata {
    return {
      id: this.id,
      name: this.id,
      displayName: this.displayName,
      description: this.description,
      userDescription: 'Query MongoDB collections.',
      modelDescription: 'Allows querying MongoDB collections.',
      tags: this.tags,
      icon: '',
      category: 'database',
      version: '1.0.0',
      capabilities: { search: true, create: false, update: false, delete: false, export: false, realtime: false },
      inputSchema: {
        type: 'object',
        properties: {
          uri: { type: 'string' },
          dbName: { type: 'string' },
          collection: { type: 'string' },
          query: { type: 'object' }
        },
        required: ['uri', 'dbName', 'collection', 'query'],
        additionalProperties: false
      },
      requiresConfig: [],
      examples: [
        {
          title: 'Find all users',
          description: 'Query the users collection for all documents.',
          input: { uri: 'mongodb://localhost:27017', dbName: 'test', collection: 'users', query: {} },
          command: '#mongodb find all users'
        }
      ]
    };
  }

  private async connect(input: MongoDBToolInput): Promise<void> {
    this.client = new MongoClient(input.uri);
    await this.client.connect();
    this.db = this.client.db(input.dbName);
  }

  private async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.db = null;
    }
  }

  private async runQuery(collection: string, query: object): Promise<any[]> {
    if (!this.db) throw new Error('Not connected to MongoDB');
    return this.db.collection(collection).find(query).toArray();
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<MongoDBToolInput>): Promise<vscode.LanguageModelToolResult> {
    try {
      const input = options.input;
      await this.connect(input);
      const result = await this.runQuery(input.collection, input.query);
      await this.disconnect();
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          `Query result from collection \"${input.collection}\":\n\n` + JSON.stringify(result, null, 2)
        )
      ]);
    } catch (error: any) {
      await this.disconnect();
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`❌ MongoDB query failed: ${error.message}`)
      ]);
    }
  }
}
