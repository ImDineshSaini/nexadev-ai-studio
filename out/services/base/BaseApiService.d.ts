import { HttpClient, HttpResponse } from './HttpClient';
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
export declare abstract class BaseApiService {
    protected client: HttpClient;
    protected config: ServiceConfig;
    constructor(config: ServiceConfig);
    abstract testConnection(): Promise<ApiResult<any>>;
    abstract getServiceName(): string;
    protected executeRequest<T>(operation: () => Promise<HttpResponse<T>>, errorContext?: string): Promise<ApiResult<T>>;
    protected handleError(error: any, context?: string): ApiResult<never>;
    private isHttpError;
    updateConfig(config: Partial<ServiceConfig>): void;
    protected setAuthentication(token: string, type?: 'Bearer' | 'Basic'): void;
    protected setBasicAuth(username: string, password: string): void;
    protected clearAuthentication(): void;
    protected paginatedRequest<T>(getPage: (offset: number, limit: number) => Promise<HttpResponse<{
        results?: T[];
        total?: number;
    }>>, limit?: number): AsyncGenerator<T[], void, unknown>;
    private cache;
    protected getCached<T>(key: string): T | undefined;
    protected setCached<T>(key: string, data: T, ttlMs?: number): void;
    protected clearCache(): void;
    protected log(level: 'info' | 'warn' | 'error', message: string, data?: any): void;
}
//# sourceMappingURL=BaseApiService.d.ts.map