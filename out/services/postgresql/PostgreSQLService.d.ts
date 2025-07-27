import { ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { PostgreSQLConfig } from '../../types/ConfigTypes';
import { PostgreSQLQueryResult, PostgreSQLTableInfo, PostgreSQLSchemaInfo } from './PostgreSQLTypes';
export declare class PostgreSQLService {
    private pool?;
    protected config: PostgreSQLConfig;
    constructor(config: PostgreSQLConfig);
    getServiceName(): string;
    private initializePool;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    executeQuery(query: string, params?: any[]): Promise<ApiResult<PostgreSQLQueryResult>>;
    getTables(schema?: string): Promise<ApiResult<PostgreSQLTableInfo[]>>;
    getTableSchema(tableName: string, schema?: string): Promise<ApiResult<PostgreSQLSchemaInfo>>;
    dispose(): Promise<void>;
}
//# sourceMappingURL=PostgreSQLService.d.ts.map