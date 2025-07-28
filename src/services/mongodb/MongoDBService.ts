import { MongoClient, Db, Collection, Sort } from 'mongodb';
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

export class MongoDBService {
    private client?: MongoClient;
    private db?: Db;
    protected config: MongoDBConfig;

    constructor(config: MongoDBConfig) {
        this.config = config;
    }

    getServiceName(): string {
        return 'MongoDB';
    }

    private async connect(): Promise<void> {
        if (this.client && this.db) {
            try {
                await this.db.admin().ping();
                return; // Already connected
            } catch (error) {
                // Connection lost, reconnect
            }
        }

        this.client = new MongoClient(this.config.uri);
        await this.client.connect();
        this.db = this.client.db(this.config.dbName);
    }

    async testConnection(): Promise<ApiResult<ServiceHealth>> {
        try {
            await this.connect();
            
            // Test the connection by pinging the database
            await this.db!.admin().ping();
            
            return {
                success: true,
                data: {
                    status: 'healthy',
                    serverInfo: {
                        name: 'MongoDB',
                        version: 'Unknown',
                        url: this.config.uri
                    }
                }
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }

    async find(collectionName: string, query: object, options?: { limit?: number; sort?: Sort }): Promise<ApiResult<MongoDBDocument[]>> {
        try {
            await this.connect();
            
            const collection = this.db!.collection(collectionName);
            const cursor = collection.find(query);
            
            if (options?.sort) {
                cursor.sort(options.sort);
            }
            
            if (options?.limit) {
                cursor.limit(options.limit);
            }
            
            const documents = await cursor.toArray();
            
            return {
                success: true,
                data: documents
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }

    async count(collectionName: string, query: object): Promise<ApiResult<number>> {
        try {
            await this.connect();
            
            const collection = this.db!.collection(collectionName);
            const count = await collection.countDocuments(query);
            
            return {
                success: true,
                data: count
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }

    async getCollections(): Promise<ApiResult<MongoDBCollectionInfo[]>> {
        try {
            await this.connect();
            
            const collections = await this.db!.listCollections().toArray();
            const collectionInfos: MongoDBCollectionInfo[] = [];
            
            for (const collection of collections) {
                try {
                    const coll = this.db!.collection(collection.name);
                    const count = await coll.countDocuments();
                    collectionInfos.push({
                        name: collection.name,
                        type: collection.type || 'collection',
                        count: count
                    });
                } catch (error) {
                    // If stats fail, just add basic info
                    collectionInfos.push({
                        name: collection.name,
                        type: collection.type || 'collection'
                    });
                }
            }
            
            return {
                success: true,
                data: collectionInfos
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }

    async getCollectionInfo(collectionName: string): Promise<ApiResult<MongoDBCollectionInfo>> {
        try {
            await this.connect();
            
            const collection = this.db!.collection(collectionName);
            
            // Get collection stats
            let stats: any;
            try {
                const count = await collection.countDocuments();
                stats = { count };
            } catch (error) {
                stats = null;
            }
            
            // Get indexes
            let indexes: any[] = [];
            try {
                indexes = await collection.indexes();
            } catch (error) {
                indexes = [];
            }
            
            // Get sample documents
            let sampleDocuments: MongoDBDocument[] = [];
            try {
                sampleDocuments = await collection.find({}).limit(3).toArray();
            } catch (error) {
                sampleDocuments = [];
            }
            
            const info: MongoDBCollectionInfo = {
                name: collectionName,
                type: 'collection',
                stats,
                indexes,
                sampleDocuments
            };
            
            return {
                success: true,
                data: info
            };
        } catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }

    private formatBytes(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    dispose(): void {
        if (this.client) {
            this.client.close().catch(console.error);
            this.client = undefined;
            this.db = undefined;
        }
    }
}