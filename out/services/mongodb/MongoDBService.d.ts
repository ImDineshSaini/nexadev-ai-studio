import { Sort } from 'mongodb';
import { ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { MongoDBConfig } from '../../types/ConfigTypes';
export interface MongoDBDocument {
    [key: string]: any;
}
export interface MongoDBCollectionInfo {
    name: string;
    type: string;
    size?: string;
    count?: number;
    stats?: any;
    indexes?: any[];
    sampleDocuments?: MongoDBDocument[];
}
export declare class MongoDBService {
    private client?;
    private db?;
    protected config: MongoDBConfig;
    constructor(config: MongoDBConfig);
    getServiceName(): string;
    private connect;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    find(collectionName: string, query: object, options?: {
        limit?: number;
        sort?: Sort;
    }): Promise<ApiResult<MongoDBDocument[]>>;
    count(collectionName: string, query: object): Promise<ApiResult<number>>;
    getCollections(): Promise<ApiResult<MongoDBCollectionInfo[]>>;
    getCollectionInfo(collectionName: string): Promise<ApiResult<MongoDBCollectionInfo>>;
    private formatBytes;
    dispose(): void;
}
//# sourceMappingURL=MongoDBService.d.ts.map