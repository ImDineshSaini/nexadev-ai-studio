import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';
import { SimpleSettingsManager } from '../../settings/SimpleSettingsManager';
import { PostgreSQLService } from '../../services/postgresql/PostgreSQLService';
import { ChatTokenDetector } from '../../security/ChatTokenDetector';

interface PostgreSQLToolInput {
    query?: string;
    table?: string;
    action: 'query' | 'describe' | 'tables';
    limit?: number;
    schema?: string;
}

export class PostgreSQLTool implements CopilotTool<PostgreSQLToolInput> {
    readonly id = 'pg';
    readonly displayName = 'PostgreSQL';
    readonly description = 'Execute queries, explore tables, and interact with PostgreSQL databases';
    readonly tags = ['database', 'sql', 'postgresql', 'query'];
    
    private pgService?: PostgreSQLService;

    async initialize(): Promise<void> {
        try {
            const config = await SimpleSettingsManager.getPostgreSQLConfig();
            if (config) {
                this.pgService = new PostgreSQLService(config);
            }
        } catch (error) {
            console.error('Failed to load PostgreSQL configuration:', error);
        }
    }

    dispose(): void {
        if (this.pgService) {
            this.pgService.dispose();
            this.pgService = undefined;
        }
    }

    validateInput(input: PostgreSQLToolInput): ValidationResult {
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

    getMetadata(): ToolMetadata {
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

    async invoke(options: vscode.LanguageModelToolInvocationOptions<PostgreSQLToolInput>): Promise<vscode.LanguageModelToolResult> {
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

            const config = await SimpleSettingsManager.getPostgreSQLConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ PostgreSQL is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }

            if (!this.pgService) {
                this.pgService = new PostgreSQLService(config);
            }

            const parameters = options.input;
            
            switch (parameters.action) {
                case 'query':
                    return await this.executeQuery(parameters.query!, parameters.limit, startTime);
                case 'describe':
                    return await this.describeTable(parameters.table!, parameters.schema, startTime);
                case 'tables':
                    return await this.listTables(parameters.schema, startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: query, describe, or tables')
                    ]);
            }

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ PostgreSQL tool execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async executeQuery(query: string, limit?: number, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            let finalQuery = query.trim();
            
            if (limit && !finalQuery.toLowerCase().includes('limit')) {
                if (finalQuery.toLowerCase().startsWith('select')) {
                    finalQuery += ` LIMIT ${limit}`;
                }
            }

            const result = await this.pgService!.executeQuery(finalQuery);
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Query failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatQueryResult(result.data!);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { query }, `Query executed - ${result.data!.rowCount} rows`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Query execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async describeTable(tableName: string, schema?: string, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.pgService!.getTableSchema(tableName, schema);
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to describe table: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatTableSchema(result.data!);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { table: tableName }, 'Table schema retrieved', duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to describe table: ${errorMessage}`)
            ]);
        }
    }

    private async listTables(schema?: string, startTime?: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.pgService!.getTables(schema);
            
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to list tables: ${result.error?.message || 'Unknown error'}`)
                ]);
            }

            const formattedResult = this.formatTableList(result.data!);
            const duration = Date.now() - (startTime || Date.now());
            
            ToolHelpers.logToolExecution(this.id, { schema }, `Listed ${result.data!.length} tables`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to list tables: ${errorMessage}`)
            ]);
        }
    }

    private formatQueryResult(result: any): string {
        if (result.rowCount === 0) {
            return `**Query executed successfully**\n\nNo rows returned.\n\n**Execution time:** ${result.executionTime}ms`;
        }

        let output = `**Query Results** (${result.rowCount} row${result.rowCount === 1 ? '' : 's'})\n\n`;
        
        if (result.rows.length > 0) {
            const columns = Object.keys(result.rows[0]);
            
            output += '| ' + columns.map(col => ToolHelpers.escapeMarkdown(col)).join(' | ') + ' |\n';
            output += '| ' + columns.map(() => '---').join(' | ') + ' |\n';
            
            const maxRows = Math.min(result.rows.length, 50);
            for (let i = 0; i < maxRows; i++) {
                const row = result.rows[i];
                output += '| ' + columns.map(col => {
                    const value = row[col];
                    const displayValue = value === null ? 'NULL' : String(value);
                    return ToolHelpers.escapeMarkdown(ToolHelpers.truncateText(displayValue, 50));
                }).join(' | ') + ' |\n';
            }
            
            if (result.rows.length > maxRows) {
                output += `\n*... ${result.rows.length - maxRows} more rows*\n`;
            }
        }
        
        output += `\n**Execution time:** ${result.executionTime}ms`;
        return output;
    }

    private formatTableSchema(schema: any): string {
        let output = `**Table: ${schema.schema}.${schema.tableName}**\n\n`;
        
        output += '| Column | Type | Nullable | Default | Constraints |\n';
        output += '| --- | --- | --- | --- | --- |\n';
        
        for (const column of schema.columns) {
            const constraints = [];
            if (column.isPrimaryKey) constraints.push('PK');
            if (column.isForeignKey) constraints.push('FK');
            if (column.isUnique) constraints.push('UNIQUE');
            
            output += `| ${ToolHelpers.escapeMarkdown(column.name)} `;
            output += `| ${ToolHelpers.escapeMarkdown(column.dataType)} `;
            output += `| ${column.nullable ? 'YES' : 'NO'} `;
            output += `| ${column.defaultValue ? ToolHelpers.escapeMarkdown(String(column.defaultValue)) : '-'} `;
            output += `| ${constraints.join(', ') || '-'} |\n`;
        }
        
        return output;
    }

    private formatTableList(tables: any[]): string {
        if (tables.length === 0) {
            return 'No tables found in the specified schema.';
        }

        let output = `**Database Tables** (${tables.length} table${tables.length === 1 ? '' : 's'})\n\n`;
        
        output += '| Table | Type | Size | Comment |\n';
        output += '| --- | --- | --- | --- |\n';
        
        for (const table of tables) {
            output += `| ${ToolHelpers.escapeMarkdown(table.name)} `;
            output += `| ${ToolHelpers.escapeMarkdown(table.type)} `;
            output += `| ${table.size || '-'} `;
            output += `| ${table.comment ? ToolHelpers.escapeMarkdown(table.comment) : '-'} |\n`;
        }
        
        return output;
    }
}