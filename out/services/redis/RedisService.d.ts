import { ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { RedisConfig } from '../../types/ConfigTypes';
import { RedisKeyInfo, RedisKeyValue, RedisStats } from './RedisTypes';
export declare class RedisService {
    private client?;
    protected config: RedisConfig;
    constructor(config: RedisConfig);
    getServiceName(): string;
    private initializeClient;
    private ensureConnected;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    get(key: string): Promise<ApiResult<RedisKeyValue>>;
    set(key: string, value: string, ttl?: number): Promise<ApiResult<boolean>>;
    delete(key: string): Promise<ApiResult<boolean>>;
    keys(pattern?: string, limit?: number): Promise<ApiResult<RedisKeyInfo[]>>;
    getStats(): Promise<ApiResult<RedisStats>>;
    flushDatabase(): Promise<ApiResult<boolean>>;
    private addKeyPrefix;
    private removeKeyPrefix;
    dispose(): Promise<void>;
}
//# sourceMappingURL=RedisService.d.ts.map