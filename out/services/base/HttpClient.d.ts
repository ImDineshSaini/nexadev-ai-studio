export interface HttpClientConfig {
    baseUrl: string;
    timeout?: number;
    retries?: number;
    headers?: Record<string, string>;
}
export interface HttpResponse<T = any> {
    data: T;
    status: number;
    statusText: string;
    headers: Record<string, string>;
}
export interface HttpError {
    status: number;
    statusText: string;
    message: string;
    details?: string;
}
export declare class HttpClient {
    private config;
    constructor(config: HttpClientConfig);
    get<T = any>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    post<T = any>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    put<T = any>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    delete<T = any>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    private request;
    private createHttpError;
    private extractErrorMessage;
    private responseHeadersToObject;
    private sleep;
    private isHttpError;
    updateConfig(config: Partial<HttpClientConfig>): void;
    setAuthHeader(headerValue: string, headerName?: string): void;
    clearAuthHeader(headerName?: string): void;
}
//# sourceMappingURL=HttpClient.d.ts.map