"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseApiService = void 0;
const HttpClient_1 = require("./HttpClient");
class BaseApiService {
    client;
    config;
    constructor(config) {
        this.config = config;
        this.client = new HttpClient_1.HttpClient({
            baseUrl: config.url,
            timeout: config.timeout || 10000,
            retries: config.retries || 2
        });
    }
    // Common utility methods
    async executeRequest(operation, errorContext) {
        try {
            const response = await operation();
            return {
                success: true,
                data: response.data
            };
        }
        catch (error) {
            return this.handleError(error, errorContext);
        }
    }
    handleError(error, context) {
        const serviceName = this.getServiceName();
        if (this.isHttpError(error)) {
            return {
                success: false,
                error: {
                    message: context ? `${serviceName} ${context} failed` : `${serviceName} request failed`,
                    details: error.details || error.message,
                    status: error.status
                }
            };
        }
        return {
            success: false,
            error: {
                message: context ? `${serviceName} ${context} failed` : `${serviceName} request failed`,
                details: error instanceof Error ? error.message : String(error)
            }
        };
    }
    isHttpError(error) {
        return error && typeof error.status === 'number' && typeof error.message === 'string';
    }
    // Update service configuration
    updateConfig(config) {
        this.config = { ...this.config, ...config };
        this.client.updateConfig({
            baseUrl: config.url || this.config.url,
            timeout: config.timeout || this.config.timeout,
            retries: config.retries || this.config.retries
        });
    }
    // Set authentication
    setAuthentication(token, type = 'Bearer') {
        this.client.setAuthHeader(`${type} ${token}`);
    }
    setBasicAuth(username, password) {
        const token = Buffer.from(`${username}:${password}`).toString('base64');
        this.client.setAuthHeader(`Basic ${token}`);
    }
    // Clear authentication
    clearAuthentication() {
        this.client.clearAuthHeader();
    }
    // Helper for paginated requests
    async *paginatedRequest(getPage, limit = 50) {
        let offset = 0;
        let hasMore = true;
        while (hasMore) {
            try {
                const response = await getPage(offset, limit);
                const results = response.data.results || [];
                if (results.length === 0) {
                    hasMore = false;
                }
                else {
                    yield results;
                    offset += results.length;
                    // Check if we have more data based on total count
                    if (response.data.total && offset >= response.data.total) {
                        hasMore = false;
                    }
                }
            }
            catch (error) {
                // Stop pagination on error
                hasMore = false;
                throw error;
            }
        }
    }
    // Cache management (simple in-memory cache)
    cache = new Map();
    getCached(key) {
        const cached = this.cache.get(key);
        if (cached && Date.now() - cached.timestamp < cached.ttl) {
            return cached.data;
        }
        this.cache.delete(key);
        return undefined;
    }
    setCached(key, data, ttlMs = 300000) {
        this.cache.set(key, {
            data,
            timestamp: Date.now(),
            ttl: ttlMs
        });
    }
    clearCache() {
        this.cache.clear();
    }
    // Logging helper
    log(level, message, data) {
        const serviceName = this.getServiceName();
        const logMessage = `[${serviceName}] ${message}`;
        switch (level) {
            case 'info':
                console.log(logMessage, data);
                break;
            case 'warn':
                console.warn(logMessage, data);
                break;
            case 'error':
                console.error(logMessage, data);
                break;
        }
    }
}
exports.BaseApiService = BaseApiService;
//# sourceMappingURL=BaseApiService.js.map