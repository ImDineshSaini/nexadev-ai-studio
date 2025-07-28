"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MongoDBService = void 0;
const mongodb_1 = require("mongodb");
class MongoDBService {
    client;
    db;
    config;
    constructor(config) {
        this.config = config;
    }
    getServiceName() {
        return 'MongoDB';
    }
    async connect() {
        if (this.client && this.db) {
            try {
                await this.db.admin().ping();
                return; // Already connected
            }
            catch (error) {
                // Connection lost, reconnect
            }
        }
        this.client = new mongodb_1.MongoClient(this.config.uri);
        await this.client.connect();
        this.db = this.client.db(this.config.dbName);
    }
    async testConnection() {
        try {
            await this.connect();
            // Test the connection by pinging the database
            await this.db.admin().ping();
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
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }
    async find(collectionName, query, options) {
        try {
            await this.connect();
            const collection = this.db.collection(collectionName);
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
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }
    async count(collectionName, query) {
        try {
            await this.connect();
            const collection = this.db.collection(collectionName);
            const count = await collection.countDocuments(query);
            return {
                success: true,
                data: count
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }
    async getCollections() {
        try {
            await this.connect();
            const collections = await this.db.listCollections().toArray();
            const collectionInfos = [];
            for (const collection of collections) {
                try {
                    const coll = this.db.collection(collection.name);
                    const count = await coll.countDocuments();
                    collectionInfos.push({
                        name: collection.name,
                        type: collection.type || 'collection',
                        count: count
                    });
                }
                catch (error) {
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
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }
    async getCollectionInfo(collectionName) {
        try {
            await this.connect();
            const collection = this.db.collection(collectionName);
            // Get collection stats
            let stats;
            try {
                const count = await collection.countDocuments();
                stats = { count };
            }
            catch (error) {
                stats = null;
            }
            // Get indexes
            let indexes = [];
            try {
                indexes = await collection.indexes();
            }
            catch (error) {
                indexes = [];
            }
            // Get sample documents
            let sampleDocuments = [];
            try {
                sampleDocuments = await collection.find({}).limit(3).toArray();
            }
            catch (error) {
                sampleDocuments = [];
            }
            const info = {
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
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : String(error),
                    details: error instanceof Error ? error.stack : String(error)
                }
            };
        }
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    dispose() {
        if (this.client) {
            this.client.close().catch(console.error);
            this.client = undefined;
            this.db = undefined;
        }
    }
}
exports.MongoDBService = MongoDBService;
//# sourceMappingURL=MongoDBService.js.map