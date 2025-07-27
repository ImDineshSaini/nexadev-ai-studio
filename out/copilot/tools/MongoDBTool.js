"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MongoDBTool = void 0;
const vscode = __importStar(require("vscode"));
const mongodb_1 = require("mongodb");
class MongoDBTool {
    id = 'mongodb';
    displayName = 'MongoDB';
    description = 'Connects to MongoDB and runs basic queries.';
    tags = ['database', 'mongodb', 'query'];
    client = null;
    db = null;
    async initialize() { }
    dispose() { this.disconnect(); }
    validateInput(input) {
        const errors = [];
        if (!input.uri)
            errors.push({ field: 'uri', message: 'MongoDB URI required', code: 'MISSING_URI', severity: 'error' });
        if (!input.dbName)
            errors.push({ field: 'dbName', message: 'Database name required', code: 'MISSING_DB', severity: 'error' });
        if (!input.collection)
            errors.push({ field: 'collection', message: 'Collection required', code: 'MISSING_COLLECTION', severity: 'error' });
        if (!input.query)
            errors.push({ field: 'query', message: 'Query object required', code: 'MISSING_QUERY', severity: 'error' });
        return { isValid: errors.length === 0, errors };
    }
    getMetadata() {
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
    async connect(input) {
        this.client = new mongodb_1.MongoClient(input.uri);
        await this.client.connect();
        this.db = this.client.db(input.dbName);
    }
    async disconnect() {
        if (this.client) {
            await this.client.close();
            this.client = null;
            this.db = null;
        }
    }
    async runQuery(collection, query) {
        if (!this.db)
            throw new Error('Not connected to MongoDB');
        return this.db.collection(collection).find(query).toArray();
    }
    async invoke(options) {
        try {
            const input = options.input;
            await this.connect(input);
            const result = await this.runQuery(input.collection, input.query);
            await this.disconnect();
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Query result from collection \"${input.collection}\":\n\n` + JSON.stringify(result, null, 2))
            ]);
        }
        catch (error) {
            await this.disconnect();
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ MongoDB query failed: ${error.message}`)
            ]);
        }
    }
}
exports.MongoDBTool = MongoDBTool;
//# sourceMappingURL=MongoDBTool.js.map