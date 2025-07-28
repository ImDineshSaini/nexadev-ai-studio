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
exports.PostgreSQLTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SimpleSettingsManager_1 = require("../../settings/SimpleSettingsManager");
const PostgreSQLService_1 = require("../../services/postgresql/PostgreSQLService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class PostgreSQLTool {
    id = 'pg';
    displayName = 'PostgreSQL';
    description = 'Execute queries, explore tables, and interact with PostgreSQL databases';
    tags = ['database', 'sql', 'postgresql', 'query'];
    pgService;
    async initialize() {
        try {
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getPostgreSQLConfig();
            if (config) {
                this.pgService = new PostgreSQLService_1.PostgreSQLService(config);
            }
        }
        catch (error) {
            console.error('Failed to load PostgreSQL configuration:', error);
        }
    }
    dispose() {
        if (this.pgService) {
            this.pgService.dispose();
            this.pgService = undefined;
        }
    }
    validateInput(input) {
        if (!input.action) {
            return {
                isValid: false,
                errors: [{
                        field: 'action',
                        message: 'Action is required (query, describe, or tables)',
                        code: 'MISSING_ACTION',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'query' && !input.query) {
            return {
                isValid: false,
                errors: [{
                        field: 'query',
                        message: 'Query is required when action is "query"',
                        code: 'MISSING_QUERY',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'describe' && !input.table) {
            return {
                isValid: false,
                errors: [{
                        field: 'table',
                        message: 'Table name is required when action is "describe"',
                        code: 'MISSING_TABLE',
                        severity: 'error'
                    }]
            };
        }
        if (input.query && input.query.toLowerCase().includes('drop')) {
            return {
                isValid: false,
                errors: [{
                        field: 'query',
                        message: 'DROP statements are not allowed for security reasons',
                        code: 'UNSAFE_QUERY',
                        severity: 'error'
                    }]
            };
        }
        return { isValid: true, errors: [] };
    }
    getMetadata() {
        return {
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Execute SQL queries and explore PostgreSQL database structure',
            modelDescription: 'Tool for executing SELECT queries, describing table schemas, and listing tables in PostgreSQL databases. Supports SSL connections and schema-specific operations.',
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
                        enum: ['query', 'describe', 'tables'],
                        description: 'Action to perform: query (execute SQL), describe (table schema), tables (list tables)'
                    },
                    query: {
                        type: 'string',
                        description: 'SQL query to execute (for action: query)'
                    },
                    table: {
                        type: 'string',
                        description: 'Table name to describe (for action: describe)'
                    },
                    schema: {
                        type: 'string',
                        description: 'Database schema name (optional, defaults to public)'
                    },
                    limit: {
                        type: 'number',
                        description: 'Maximum number of rows to return (default: 100)'
                    }
                },
                required: ['action'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'List all tables',
                    description: 'Get all tables in the database',
                    input: { action: 'tables' },
                    command: '#pg tables'
                },
                {
                    title: 'Execute SELECT query',
                    description: 'Run a SELECT query with optional limit',
                    input: { action: 'query', query: 'SELECT * FROM users', limit: 10 },
                    command: '#pg query "SELECT * FROM users" limit 10'
                },
                {
                    title: 'Describe table structure',
                    description: 'Get detailed schema information for a table',
                    input: { action: 'describe', table: 'users', schema: 'public' },
                    command: '#pg describe users'
                }
            ],
            requiresConfig: ['postgresql.host', 'postgresql.port', 'postgresql.database', 'postgresql.username', 'postgresql.password'],
            rateLimits: {
                requestsPerMinute: 10,
                requestsPerHour: 100
            }
        };
    }
    async invoke(options) {
        const startTime = Date.now();
        try {
            const inputText = JSON.stringify(options.input);
            const detectedTokens = ChatTokenDetector_1.ChatTokenDetector.scanForTokens(inputText);
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector_1.ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getPostgreSQLConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ PostgreSQL is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }
            if (!this.pgService) {
                this.pgService = new PostgreSQLService_1.PostgreSQLService(config);
            }
            const parameters = options.input;
            switch (parameters.action) {
                case 'query':
                    return await this.executeQuery(parameters.query, parameters.limit, startTime);
                case 'describe':
                    return await this.describeTable(parameters.table, parameters.schema, startTime);
                case 'tables':
                    return await this.listTables(parameters.schema, startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: query, describe, or tables')
                    ]);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ PostgreSQL tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async executeQuery(query, limit, startTime) {
        try {
            let finalQuery = query.trim();
            if (limit && !finalQuery.toLowerCase().includes('limit')) {
                if (finalQuery.toLowerCase().startsWith('select')) {
                    finalQuery += ` LIMIT ${limit}`;
                }
            }
            const result = await this.pgService.executeQuery(finalQuery);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Query failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatQueryResult(result.data);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { query }, `Query executed - ${result.data.rowCount} rows`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Query execution failed: ${errorMessage}`)
            ]);
        }
    }
    async describeTable(tableName, schema, startTime) {
        try {
            const result = await this.pgService.getTableSchema(tableName, schema);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to describe table: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatTableSchema(result.data);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { table: tableName }, 'Table schema retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to describe table: ${errorMessage}`)
            ]);
        }
    }
    async listTables(schema, startTime) {
        try {
            const result = await this.pgService.getTables(schema);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to list tables: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatTableList(result.data);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { schema }, `Listed ${result.data.length} tables`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to list tables: ${errorMessage}`)
            ]);
        }
    }
    formatQueryResult(result) {
        if (result.rowCount === 0) {
            return `**Query executed successfully**\n\nNo rows returned.\n\n**Execution time:** ${result.executionTime}ms`;
        }
        let output = `**Query Results** (${result.rowCount} row${result.rowCount === 1 ? '' : 's'})\n\n`;
        if (result.rows.length > 0) {
            const columns = Object.keys(result.rows[0]);
            output += '| ' + columns.map(col => ToolHelpers_1.ToolHelpers.escapeMarkdown(col)).join(' | ') + ' |\n';
            output += '| ' + columns.map(() => '---').join(' | ') + ' |\n';
            const maxRows = Math.min(result.rows.length, 50);
            for (let i = 0; i < maxRows; i++) {
                const row = result.rows[i];
                output += '| ' + columns.map(col => {
                    const value = row[col];
                    const displayValue = value === null ? 'NULL' : String(value);
                    return ToolHelpers_1.ToolHelpers.escapeMarkdown(ToolHelpers_1.ToolHelpers.truncateText(displayValue, 50));
                }).join(' | ') + ' |\n';
            }
            if (result.rows.length > maxRows) {
                output += `\n*... ${result.rows.length - maxRows} more rows*\n`;
            }
        }
        output += `\n**Execution time:** ${result.executionTime}ms`;
        return output;
    }
    formatTableSchema(schema) {
        let output = `**Table: ${schema.schema}.${schema.tableName}**\n\n`;
        output += '| Column | Type | Nullable | Default | Constraints |\n';
        output += '| --- | --- | --- | --- | --- |\n';
        for (const column of schema.columns) {
            const constraints = [];
            if (column.isPrimaryKey)
                constraints.push('PK');
            if (column.isForeignKey)
                constraints.push('FK');
            if (column.isUnique)
                constraints.push('UNIQUE');
            output += `| ${ToolHelpers_1.ToolHelpers.escapeMarkdown(column.name)} `;
            output += `| ${ToolHelpers_1.ToolHelpers.escapeMarkdown(column.dataType)} `;
            output += `| ${column.nullable ? 'YES' : 'NO'} `;
            output += `| ${column.defaultValue ? ToolHelpers_1.ToolHelpers.escapeMarkdown(String(column.defaultValue)) : '-'} `;
            output += `| ${constraints.join(', ') || '-'} |\n`;
        }
        return output;
    }
    formatTableList(tables) {
        if (tables.length === 0) {
            return 'No tables found in the specified schema.';
        }
        let output = `**Database Tables** (${tables.length} table${tables.length === 1 ? '' : 's'})\n\n`;
        output += '| Table | Type | Size | Comment |\n';
        output += '| --- | --- | --- | --- |\n';
        for (const table of tables) {
            output += `| ${ToolHelpers_1.ToolHelpers.escapeMarkdown(table.name)} `;
            output += `| ${ToolHelpers_1.ToolHelpers.escapeMarkdown(table.type)} `;
            output += `| ${table.size || '-'} `;
            output += `| ${table.comment ? ToolHelpers_1.ToolHelpers.escapeMarkdown(table.comment) : '-'} |\n`;
        }
        return output;
    }
}
exports.PostgreSQLTool = PostgreSQLTool;
//# sourceMappingURL=PostgreSQLTool.js.map