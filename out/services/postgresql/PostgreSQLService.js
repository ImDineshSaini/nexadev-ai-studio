"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostgreSQLService = void 0;
const pg_1 = require("pg");
class PostgreSQLService {
    pool;
    config;
    constructor(config) {
        this.config = config;
        this.initializePool();
    }
    getServiceName() {
        return 'PostgreSQL';
    }
    initializePool() {
        const config = this.config;
        const poolConfig = {
            host: config.host,
            port: config.port,
            database: config.database,
            user: config.username,
            password: config.password,
            connectionTimeoutMillis: config.connectionTimeout || 30000,
            query_timeout: config.queryTimeout || 60000,
            max: 10,
            idleTimeoutMillis: 30000,
        };
        if (config.ssl?.enabled) {
            poolConfig.ssl = {
                rejectUnauthorized: config.ssl.rejectUnauthorized !== false,
                ca: config.ssl.ca,
                cert: config.ssl.cert,
                key: config.ssl.key,
            };
        }
        this.pool = new pg_1.Pool(poolConfig);
    }
    async testConnection() {
        try {
            if (!this.pool) {
                throw new Error('Pool not initialized');
            }
            const client = await this.pool.connect();
            try {
                const result = await client.query('SELECT version()');
                return {
                    success: true,
                    data: {
                        status: 'healthy',
                        serverInfo: {
                            name: 'PostgreSQL',
                            version: result.rows[0]?.version || 'unknown',
                            url: `postgresql://${this.config.host}:${this.config.port}/${this.config.database}`
                        }
                    }
                };
            }
            finally {
                client.release();
            }
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Connection test failed',
                    status: 0
                }
            };
        }
    }
    async executeQuery(query, params = []) {
        try {
            if (!this.pool) {
                throw new Error('Pool not initialized');
            }
            const client = await this.pool.connect();
            try {
                const startTime = Date.now();
                const result = await client.query(query, params);
                const executionTime = Date.now() - startTime;
                return {
                    success: true,
                    data: {
                        rows: result.rows,
                        rowCount: result.rowCount || 0,
                        command: result.command,
                        fields: result.fields?.map(field => ({
                            name: field.name,
                            dataTypeID: field.dataTypeID,
                            format: field.format
                        })) || [],
                        executionTime
                    }
                };
            }
            finally {
                client.release();
            }
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Query execution failed',
                    status: 0
                }
            };
        }
    }
    async getTables(schema) {
        const targetSchema = schema || this.config.schema || 'public';
        const query = `
            SELECT 
                t.table_name,
                t.table_type,
                pg_size_pretty(pg_total_relation_size(c.oid)) as size,
                obj_description(c.oid, 'pg_class') as comment
            FROM information_schema.tables t
            LEFT JOIN pg_class c ON c.relname = t.table_name
            WHERE t.table_schema = $1
            ORDER BY t.table_name;
        `;
        try {
            const result = await this.executeQuery(query, [targetSchema]);
            if (!result.success) {
                throw new Error(result.error?.message || 'Failed to fetch tables');
            }
            return {
                success: true,
                data: result.data.rows.map(row => ({
                    name: row.table_name,
                    type: row.table_type,
                    schema: targetSchema,
                    size: row.size,
                    comment: row.comment
                }))
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Failed to fetch tables',
                    status: 0
                }
            };
        }
    }
    async getTableSchema(tableName, schema) {
        const targetSchema = schema || this.config.schema || 'public';
        const query = `
            SELECT 
                c.column_name,
                c.data_type,
                c.is_nullable,
                c.column_default,
                c.character_maximum_length,
                c.numeric_precision,
                c.numeric_scale,
                tc.constraint_type
            FROM information_schema.columns c
            LEFT JOIN information_schema.key_column_usage kcu 
                ON c.table_name = kcu.table_name 
                AND c.column_name = kcu.column_name 
                AND c.table_schema = kcu.table_schema
            LEFT JOIN information_schema.table_constraints tc 
                ON kcu.constraint_name = tc.constraint_name 
                AND kcu.table_schema = tc.table_schema
            WHERE c.table_name = $1 AND c.table_schema = $2
            ORDER BY c.ordinal_position;
        `;
        try {
            const result = await this.executeQuery(query, [tableName, targetSchema]);
            if (!result.success) {
                throw new Error(result.error?.message || 'Failed to fetch table schema');
            }
            return {
                success: true,
                data: {
                    tableName,
                    schema: targetSchema,
                    columns: result.data.rows.map(row => ({
                        name: row.column_name,
                        dataType: row.data_type,
                        nullable: row.is_nullable === 'YES',
                        defaultValue: row.column_default,
                        maxLength: row.character_maximum_length,
                        precision: row.numeric_precision,
                        scale: row.numeric_scale,
                        isPrimaryKey: row.constraint_type === 'PRIMARY KEY',
                        isForeignKey: row.constraint_type === 'FOREIGN KEY',
                        isUnique: row.constraint_type === 'UNIQUE'
                    }))
                }
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Failed to fetch table schema',
                    status: 0
                }
            };
        }
    }
    async dispose() {
        if (this.pool) {
            await this.pool.end();
            this.pool = undefined;
        }
    }
}
exports.PostgreSQLService = PostgreSQLService;
//# sourceMappingURL=PostgreSQLService.js.map