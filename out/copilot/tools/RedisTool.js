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
exports.RedisTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SimpleSettingsManager_1 = require("../../settings/SimpleSettingsManager");
const RedisService_1 = require("../../services/redis/RedisService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class RedisTool {
    id = 'redis';
    displayName = 'Redis';
    description = 'Manage Redis cache data, keys, and perform cache operations';
    tags = ['cache', 'redis', 'key-value', 'memory'];
    redisService;
    async initialize() {
        try {
            // Try secure storage first, fallback to legacy
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getRedisConfig();
            if (config) {
                this.redisService = new RedisService_1.RedisService(config);
            }
        }
        catch (error) {
            console.error('Failed to load Redis configuration:', error);
        }
    }
    dispose() {
        if (this.redisService) {
            this.redisService.dispose();
            this.redisService = undefined;
        }
    }
    validateInput(input) {
        if (!input.action) {
            return {
                isValid: false,
                errors: [{
                        field: 'action',
                        message: 'Action is required (get, set, delete, keys, or stats)',
                        code: 'MISSING_ACTION',
                        severity: 'error'
                    }]
            };
        }
        if (['get', 'delete'].includes(input.action) && !input.key) {
            return {
                isValid: false,
                errors: [{
                        field: 'key',
                        message: `Key is required for action "${input.action}"`,
                        code: 'MISSING_KEY',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'set' && (!input.key || !input.value)) {
            return {
                isValid: false,
                errors: [{
                        field: input.key ? 'value' : 'key',
                        message: 'Both key and value are required for set action',
                        code: 'MISSING_SET_PARAMS',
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
            userDescription: 'Manage Redis cache data, retrieve keys, and monitor cache statistics',
            modelDescription: 'Tool for interacting with Redis cache: get/set/delete keys, list keys with patterns, and retrieve server statistics. Supports SSL connections and key prefixes.',
            tags: this.tags,
            category: 'database',
            version: '1.0.0',
            author: 'NexaDev AI Studio',
            capabilities: {
                search: true,
                create: true,
                update: true,
                delete: true,
                export: false,
                realtime: true
            },
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['get', 'set', 'delete', 'keys', 'stats'],
                        description: 'Action to perform: get (retrieve value), set (store value), delete (remove key), keys (list keys), stats (server info)'
                    },
                    key: {
                        type: 'string',
                        description: 'Redis key name (for get, set, delete actions)'
                    },
                    value: {
                        type: 'string',
                        description: 'Value to store (for set action)'
                    },
                    pattern: {
                        type: 'string',
                        description: 'Key pattern for listing (for keys action, default: *)'
                    },
                    ttl: {
                        type: 'number',
                        description: 'Time to live in seconds (for set action)'
                    },
                    limit: {
                        type: 'number',
                        description: 'Maximum number of keys to return (default: 100)'
                    }
                },
                required: ['action'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Get cache value',
                    description: 'Retrieve a value from Redis cache',
                    input: { action: 'get', key: 'user:123' },
                    command: '#redis get user:123'
                },
                {
                    title: 'Set cache value with TTL',
                    description: 'Store a value in cache with expiration',
                    input: { action: 'set', key: 'session:abc', value: 'active', ttl: 3600 },
                    command: '#redis set session:abc "active" ttl 3600'
                },
                {
                    title: 'List keys by pattern',
                    description: 'Find keys matching a pattern',
                    input: { action: 'keys', pattern: 'user:*', limit: 50 },
                    command: '#redis keys "user:*" limit 50'
                },
                {
                    title: 'Redis server stats',
                    description: 'Get Redis server statistics and info',
                    input: { action: 'stats' },
                    command: '#redis stats'
                }
            ],
            requiresConfig: ['redis.host', 'redis.port'],
            rateLimits: {
                requestsPerMinute: 60,
                requestsPerHour: 1000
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
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getRedisConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ Redis is not configured. Please configure your connection in settings.')
                ]);
            }
            if (!this.redisService) {
                this.redisService = new RedisService_1.RedisService(config);
            }
            const parameters = options.input;
            switch (parameters.action) {
                case 'get':
                    return await this.getValue(parameters.key, startTime);
                case 'set':
                    return await this.setValue(parameters.key, parameters.value, parameters.ttl, startTime);
                case 'delete':
                    return await this.deleteKey(parameters.key, startTime);
                case 'keys':
                    return await this.listKeys(parameters.pattern || '*', parameters.limit || 100, startTime);
                case 'stats':
                    return await this.getStats(startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: get, set, delete, keys, or stats')
                    ]);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Redis tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async getValue(key, startTime) {
        try {
            const result = await this.redisService.get(key);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get key: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatKeyValue(result.data);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { key }, result.data.exists ? 'Key retrieved' : 'Key not found', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get key: ${errorMessage}`)
            ]);
        }
    }
    async setValue(key, value, ttl, startTime) {
        try {
            const result = await this.redisService.set(key, value, ttl);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to set key: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            let message = `✅ **Key set successfully**\n\n**Key:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(key)}\n**Value:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(value)}`;
            if (ttl) {
                message += `\n**TTL:** ${ttl} seconds`;
            }
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { key, ttl }, 'Key set', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(message)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to set key: ${errorMessage}`)
            ]);
        }
    }
    async deleteKey(key, startTime) {
        try {
            const result = await this.redisService.delete(key);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to delete key: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const message = result.data
                ? `✅ **Key deleted successfully:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(key)}`
                : `ℹ️ **Key not found:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(key)}`;
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { key }, result.data ? 'Key deleted' : 'Key not found', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(message)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to delete key: ${errorMessage}`)
            ]);
        }
    }
    async listKeys(pattern, limit, startTime) {
        try {
            const result = await this.redisService.keys(pattern, limit);
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to list keys: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatKeyList(result.data, pattern);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { pattern, limit }, `Found ${result.data.length} keys`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to list keys: ${errorMessage}`)
            ]);
        }
    }
    async getStats(startTime) {
        try {
            const result = await this.redisService.getStats();
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to get stats: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatStats(result.data);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, {}, 'Stats retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get stats: ${errorMessage}`)
            ]);
        }
    }
    formatKeyValue(keyValue) {
        if (!keyValue.exists) {
            return `❌ **Key not found:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(keyValue.originalKey)}`;
        }
        let output = `**Key:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(keyValue.originalKey)}\n`;
        output += `**Type:** ${keyValue.type}\n`;
        if (keyValue.ttl !== null) {
            output += `**TTL:** ${keyValue.ttl} seconds\n`;
        }
        output += `**Value:**\n`;
        if (keyValue.type === 'string') {
            output += `\`\`\`\n${keyValue.value}\n\`\`\``;
        }
        else {
            output += `\`\`\`json\n${JSON.stringify(keyValue.value, null, 2)}\n\`\`\``;
        }
        return output;
    }
    formatKeyList(keys, pattern) {
        if (keys.length === 0) {
            return `No keys found matching pattern: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(pattern)}`;
        }
        let output = `**Keys matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(pattern)}"** (${keys.length} key${keys.length === 1 ? '' : 's'})\n\n`;
        output += '| Key | Type | TTL |\n';
        output += '| --- | --- | --- |\n';
        for (const keyInfo of keys) {
            const ttlDisplay = keyInfo.ttl !== null ? `${keyInfo.ttl}s` : 'No expiry';
            output += `| ${ToolHelpers_1.ToolHelpers.escapeMarkdown(keyInfo.originalKey)} | ${keyInfo.type} | ${ttlDisplay} |\n`;
        }
        return output;
    }
    formatStats(stats) {
        const uptimeHours = Math.floor(stats.uptime / 3600);
        const uptimeDays = Math.floor(uptimeHours / 24);
        let output = `**Redis Server Statistics**\n\n`;
        output += `**Version:** ${stats.version}\n`;
        output += `**Role:** ${stats.role}\n`;
        output += `**Uptime:** ${uptimeDays} days, ${uptimeHours % 24} hours\n`;
        output += `**Connected Clients:** ${stats.connectedClients}\n`;
        output += `**Used Memory:** ${stats.usedMemory}\n`;
        output += `**Total Keys:** ${stats.totalKeys}\n`;
        if (stats.keyspaceHits + stats.keyspaceMisses > 0) {
            const hitRate = ((stats.keyspaceHits / (stats.keyspaceHits + stats.keyspaceMisses)) * 100).toFixed(2);
            output += `**Cache Hit Rate:** ${hitRate}% (${stats.keyspaceHits} hits, ${stats.keyspaceMisses} misses)\n`;
        }
        return output;
    }
}
exports.RedisTool = RedisTool;
//# sourceMappingURL=RedisTool.js.map