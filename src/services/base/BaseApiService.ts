import { HttpClient, HttpClientConfig, HttpResponse, HttpError } from './HttpClient';

export interface ServiceConfig {
    url: string;
    timeout?: number;
    retries?: number;
}

export interface ApiResult<T = any> {
    success: boolean;
    data?: T;
    error?: {
        message: string;
        details?: string;
        status?: number;
    };
}

export abstract class BaseApiService {
    protected client: HttpClient;
    protected config: ServiceConfig;

    constructor(config: ServiceConfig) {
        this.config = config;
        this.client = new HttpClient({
            baseUrl: config.url,
            timeout: config.timeout || 10000,
            retries: config.retries || 2
        });
    }

    // Abstract methods that must be implemented by subclasses
    abstract testConnection(): Promise<ApiResult<any>>;
    abstract getServiceName(): string;

    // Common utility methods
    protected async executeRequest<T>(
        operation: () => Promise<HttpResponse<T>>,
        errorContext?: string
    ): Promise<ApiResult<T>> {
        try {
            const response = await operation();
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return this.handleError(error, errorContext);
        }
    }

    protected handleError(error: any, context?: string): ApiResult<never> {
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

    private isHttpError(error: any): error is HttpError {
        return error && typeof error.status === 'number' && typeof error.message === 'string';
    }

    // Update service configuration
    updateConfig(config: Partial<ServiceConfig>): void {
        this.config = { ...this.config, ...config };
        this.client.updateConfig({
            baseUrl: config.url || this.config.url,
            timeout: config.timeout || this.config.timeout,
            retries: config.retries || this.config.retries
        });
    }

    // Set authentication
    protected setAuthentication(token: string, type: 'Bearer' | 'Basic' = 'Bearer'): void {
        this.client.setAuthHeader(`${type} ${token}`);
    }

    protected setBasicAuth(username: string, password: string): void {
        const token = Buffer.from(`${username}:${password}`).toString('base64');
        this.client.setAuthHeader(`Basic ${token}`);
    }

    // Clear authentication
    protected clearAuthentication(): void {
        this.client.clearAuthHeader();
    }

    // Helper for paginated requests
    protected async *paginatedRequest<T>(
        getPage: (offset: number, limit: number) => Promise<HttpResponse<{ results?: T[], total?: number }>>,
        limit: number = 50
    ): AsyncGenerator<T[], void, unknown> {
        let offset = 0;
        let hasMore = true;

        while (hasMore) {
            try {
                const response = await getPage(offset, limit);
                const results = response.data.results || [];
                
                if (results.length === 0) {
                    hasMore = false;
                } else {
                    yield results;
                    offset += results.length;
                    
                    // Check if we have more data based on total count
                    if (response.data.total && offset >= response.data.total) {
                        hasMore = false;
                    }
                }
            } catch (error) {
                // Stop pagination on error
                hasMore = false;
                throw error;
            }
        }
    }

    // Cache management (simple in-memory cache)
    private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

    protected getCached<T>(key: string): T | undefined {
        const cached = this.cache.get(key);
        if (cached && Date.now() - cached.timestamp < cached.ttl) {
            return cached.data;
        }
        this.cache.delete(key);
        return undefined;
    }

    protected setCached<T>(key: string, data: T, ttlMs: number = 300000): void {
        this.cache.set(key, {
            data,
            timestamp: Date.now(),
            ttl: ttlMs
        });
    }

    protected clearCache(): void {
        this.cache.clear();
    }

    // Logging helper
    protected log(level: 'info' | 'warn' | 'error', message: string, data?: any): void {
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