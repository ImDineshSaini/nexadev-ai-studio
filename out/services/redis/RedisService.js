"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisService = void 0;
const redis_1 = require("redis");
class RedisService {
    client;
    config;
    constructor(config) {
        this.config = config;
        this.initializeClient();
    }
    getServiceName() {
        return 'Redis';
    }
    initializeClient() {
        const clientConfig = {
            socket: {
                host: this.config.host,
                port: this.config.port,
                connectTimeout: this.config.connectionTimeout || 30000,
            },
            database: this.config.database || 0,
        };
        if (this.config.password) {
            clientConfig.password = this.config.password;
        }
        if (this.config.ssl?.enabled) {
            clientConfig.socket.tls = true;
            clientConfig.socket.rejectUnauthorized = this.config.ssl.rejectUnauthorized !== false;
            if (this.config.ssl.ca)
                clientConfig.socket.ca = this.config.ssl.ca;
            if (this.config.ssl.cert)
                clientConfig.socket.cert = this.config.ssl.cert;
            if (this.config.ssl.key)
                clientConfig.socket.key = this.config.ssl.key;
        }
        this.client = (0, redis_1.createClient)(clientConfig);
        this.client.on('error', (err) => {
            console.error('Redis client error:', err);
        });
    }
    async ensureConnected() {
        if (!this.client) {
            throw new Error('Redis client not initialized');
        }
        if (!this.client.isOpen) {
            await this.client.connect();
        }
    }
    async testConnection() {
        try {
            await this.ensureConnected();
            const info = await this.client.info('server');
            const version = info.match(/redis_version:([^\r\n]+)/)?.[1] || 'unknown';
            return {
                success: true,
                data: {
                    status: 'healthy',
                    serverInfo: {
                        name: 'Redis',
                        version,
                        url: `redis://${this.config.host}:${this.config.port}`
                    }
                }
            };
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
    async get(key) {
        try {
            await this.ensureConnected();
            const fullKey = this.addKeyPrefix(key);
            const type = await this.client.type(fullKey);
            let value;
            let ttl = null;
            const ttlResult = await this.client.ttl(fullKey);
            if (ttlResult > 0) {
                ttl = ttlResult;
            }
            switch (type) {
                case 'string':
                    value = await this.client.get(fullKey);
                    break;
                case 'hash':
                    value = await this.client.hGetAll(fullKey);
                    break;
                case 'list':
                    value = await this.client.lRange(fullKey, 0, -1);
                    break;
                case 'set':
                    value = await this.client.sMembers(fullKey);
                    break;
                case 'zset':
                    value = await this.client.zRangeWithScores(fullKey, 0, -1);
                    break;
                default:
                    value = null;
            }
            return {
                success: true,
                data: {
                    key: fullKey,
                    originalKey: key,
                    type,
                    value,
                    ttl,
                    exists: value !== null
                }
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Get operation failed',
                    status: 0
                }
            };
        }
    }
    async set(key, value, ttl) {
        try {
            await this.ensureConnected();
            const fullKey = this.addKeyPrefix(key);
            if (ttl && ttl > 0) {
                await this.client.setEx(fullKey, ttl, value);
            }
            else {
                await this.client.set(fullKey, value);
            }
            return { success: true, data: true };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Set operation failed',
                    status: 0
                }
            };
        }
    }
    async delete(key) {
        try {
            await this.ensureConnected();
            const fullKey = this.addKeyPrefix(key);
            const deleted = await this.client.del(fullKey);
            return { success: true, data: deleted > 0 };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Delete operation failed',
                    status: 0
                }
            };
        }
    }
    async keys(pattern = '*', limit = 100) {
        try {
            await this.ensureConnected();
            const fullPattern = this.addKeyPrefix(pattern);
            const keys = await this.client.keys(fullPattern);
            const limitedKeys = keys.slice(0, limit);
            const keyInfos = [];
            for (const key of limitedKeys) {
                const type = await this.client.type(key);
                const ttl = await this.client.ttl(key);
                keyInfos.push({
                    key,
                    originalKey: this.removeKeyPrefix(key),
                    type,
                    ttl: ttl > 0 ? ttl : null
                });
            }
            return {
                success: true,
                data: keyInfos
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Keys operation failed',
                    status: 0
                }
            };
        }
    }
    async getStats() {
        try {
            await this.ensureConnected();
            const info = await this.client.info();
            const dbSize = await this.client.dbSize();
            const parseInfo = (infoStr) => {
                const result = {};
                const lines = infoStr.split('\r\n');
                for (const line of lines) {
                    if (line.includes(':')) {
                        const [key, value] = line.split(':');
                        result[key] = value;
                    }
                }
                return result;
            };
            const parsedInfo = parseInfo(info);
            return {
                success: true,
                data: {
                    version: parsedInfo.redis_version || 'unknown',
                    uptime: parseInt(parsedInfo.uptime_in_seconds || '0'),
                    connectedClients: parseInt(parsedInfo.connected_clients || '0'),
                    usedMemory: parsedInfo.used_memory_human || '0B',
                    totalKeys: dbSize,
                    keyspaceHits: parseInt(parsedInfo.keyspace_hits || '0'),
                    keyspaceMisses: parseInt(parsedInfo.keyspace_misses || '0'),
                    role: parsedInfo.role || 'unknown'
                }
            };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Stats operation failed',
                    status: 0
                }
            };
        }
    }
    async flushDatabase() {
        try {
            await this.ensureConnected();
            await this.client.flushDb();
            return { success: true, data: true };
        }
        catch (error) {
            return {
                success: false,
                error: {
                    message: error instanceof Error ? error.message : 'Flush operation failed',
                    status: 0
                }
            };
        }
    }
    addKeyPrefix(key) {
        return this.config.keyPrefix ? `${this.config.keyPrefix}${key}` : key;
    }
    removeKeyPrefix(key) {
        if (this.config.keyPrefix && key.startsWith(this.config.keyPrefix)) {
            return key.substring(this.config.keyPrefix.length);
        }
        return key;
    }
    async dispose() {
        if (this.client && this.client.isOpen) {
            await this.client.quit();
        }
        this.client = undefined;
    }
}
exports.RedisService = RedisService;
//# sourceMappingURL=RedisService.js.map