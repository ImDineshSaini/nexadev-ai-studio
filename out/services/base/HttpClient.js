"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpClient = void 0;
class HttpClient {
    config;
    constructor(config) {
        this.config = {
            timeout: 10000,
            retries: 3,
            ...config
        };
    }
    async get(path, headers) {
        return this.request('GET', path, undefined, headers);
    }
    async post(path, data, headers) {
        return this.request('POST', path, data, headers);
    }
    async put(path, data, headers) {
        return this.request('PUT', path, data, headers);
    }
    async delete(path, headers) {
        return this.request('DELETE', path, undefined, headers);
    }
    async request(method, path, data, headers) {
        const url = `${this.config.baseUrl}${path}`;
        const requestHeaders = {
            'Content-Type': 'application/json',
            ...this.config.headers,
            ...headers
        };
        let lastError;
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
                const responseData = await response.json();
                return {
                    data: responseData,
                    status: response.status,
                    statusText: response.statusText,
                    headers: this.responseHeadersToObject(response.headers)
                };
            }
            catch (error) {
                if (error instanceof TypeError && error.message.includes('fetch')) {
                    lastError = {
                        status: 0,
                        statusText: 'Network Error',
                        message: 'Network request failed',
                        details: 'Please check your internet connection and server URL'
                    };
                }
                else if (error instanceof Error && error.name === 'AbortError') {
                    lastError = {
                        status: 0,
                        statusText: 'Timeout',
                        message: 'Request timeout',
                        details: `Request timed out after ${this.config.timeout}ms`
                    };
                }
                else if (this.isHttpError(error)) {
                    lastError = error;
                }
                else {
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
    async createHttpError(response) {
        let details = response.statusText;
        try {
            const errorData = await response.json();
            details = this.extractErrorMessage(errorData);
        }
        catch {
            // If we can't parse the error response, use the status text
        }
        return {
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
            details
        };
    }
    extractErrorMessage(errorData) {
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
    responseHeadersToObject(headers) {
        const result = {};
        headers.forEach((value, key) => {
            result[key] = value;
        });
        return result;
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    isHttpError(error) {
        return error !== null &&
            typeof error === 'object' &&
            'status' in error &&
            'statusText' in error &&
            'message' in error;
    }
    // Update configuration
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    // Add authentication header
    setAuthHeader(headerValue, headerName = 'Authorization') {
        this.config.headers = {
            ...this.config.headers,
            [headerName]: headerValue
        };
    }
    // Remove authentication header
    clearAuthHeader(headerName = 'Authorization') {
        if (this.config.headers) {
            delete this.config.headers[headerName];
        }
    }
}
exports.HttpClient = HttpClient;
//# sourceMappingURL=HttpClient.js.map