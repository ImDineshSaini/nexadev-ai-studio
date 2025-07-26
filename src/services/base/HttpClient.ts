import * as vscode from 'vscode';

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

export class HttpClient {
    private config: HttpClientConfig;

    constructor(config: HttpClientConfig) {
        this.config = {
            timeout: 10000,
            retries: 3,
            ...config
        };
    }

    async get<T = any>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
        return this.request<T>('GET', path, undefined, headers);
    }

    async post<T = any>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>> {
        return this.request<T>('POST', path, data, headers);
    }

    async put<T = any>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>> {
        return this.request<T>('PUT', path, data, headers);
    }

    async delete<T = any>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
        return this.request<T>('DELETE', path, undefined, headers);
    }

    private async request<T>(
        method: string,
        path: string,
        data?: any,
        headers?: Record<string, string>
    ): Promise<HttpResponse<T>> {
        const url = `${this.config.baseUrl}${path}`;
        const requestHeaders = {
            'Content-Type': 'application/json',
            ...this.config.headers,
            ...headers
        };

        let lastError: HttpError | undefined;

        for (let attempt = 0; attempt <= (this.config.retries || 0); attempt++) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

                const response = await fetch(url, {
                    method,
                    headers: requestHeaders,
                    body: data ? JSON.stringify(data) : undefined,
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (!response.ok) {
                    lastError = await this.createHttpError(response);
                    
                    // Don't retry on client errors (4xx)
                    if (response.status >= 400 && response.status < 500) {
                        throw lastError;
                    }
                    
                    // Retry on server errors (5xx) and network issues
                    continue;
                }

                const responseData = await response.json() as T;
                return {
                    data: responseData,
                    status: response.status,
                    statusText: response.statusText,
                    headers: this.responseHeadersToObject(response.headers)
                };

            } catch (error: unknown) {
                if (error instanceof TypeError && error.message.includes('fetch')) {
                    lastError = {
                        status: 0,
                        statusText: 'Network Error',
                        message: 'Network request failed',
                        details: 'Please check your internet connection and server URL'
                    };
                } else if (error instanceof Error && error.name === 'AbortError') {
                    lastError = {
                        status: 0,
                        statusText: 'Timeout',
                        message: 'Request timeout',
                        details: `Request timed out after ${this.config.timeout}ms`
                    };
                } else if (this.isHttpError(error)) {
                    lastError = error;
                } else {
                    lastError = {
                        status: 0,
                        statusText: 'Unknown Error',
                        message: error instanceof Error ? error.message : String(error),
                        details: 'An unexpected error occurred'
                    };
                }

                // Don't retry on client errors
                if (lastError.status >= 400 && lastError.status < 500) {
                    break;
                }

                // Wait before retry (exponential backoff)
                if (attempt < (this.config.retries || 0)) {
                    await this.sleep(Math.pow(2, attempt) * 1000);
                }
            }
        }

        throw lastError;
    }

    private async createHttpError(response: Response): Promise<HttpError> {
        let details = response.statusText;
        
        try {
            const errorData = await response.json();
            details = this.extractErrorMessage(errorData);
        } catch {
            // If we can't parse the error response, use the status text
        }

        return {
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
            details
        };
    }

    private extractErrorMessage(errorData: any): string {
        // Handle common error response formats
        if (errorData.errorMessages && Array.isArray(errorData.errorMessages)) {
            return errorData.errorMessages.join(', ');
        }
        
        if (errorData.message) {
            return errorData.message;
        }

        if (errorData.error) {
            return typeof errorData.error === 'string' ? errorData.error : JSON.stringify(errorData.error);
        }

        if (errorData.errors) {
            const errors = Object.values(errorData.errors);
            return errors.join(', ');
        }

        return 'Unknown error occurred';
    }

    private responseHeadersToObject(headers: Headers): Record<string, string> {
        const result: Record<string, string> = {};
        headers.forEach((value, key) => {
            result[key] = value;
        });
        return result;
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private isHttpError(error: unknown): error is HttpError {
        return error !== null && 
               typeof error === 'object' && 
               'status' in error && 
               'statusText' in error && 
               'message' in error;
    }

    // Update configuration
    updateConfig(config: Partial<HttpClientConfig>): void {
        this.config = { ...this.config, ...config };
    }

    // Add authentication header
    setAuthHeader(headerValue: string, headerName: string = 'Authorization'): void {
        this.config.headers = {
            ...this.config.headers,
            [headerName]: headerValue
        };
    }

    // Remove authentication header
    clearAuthHeader(headerName: string = 'Authorization'): void {
        if (this.config.headers) {
            delete this.config.headers[headerName];
        }
    }
}