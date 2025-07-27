import * as vscode from 'vscode';
import { JiraConfig, ConfluenceConfig, GitLabConfig, MongoDBConfig, ConnectionTestResult } from '../types/ConfigTypes';
import { MongoClient } from 'mongodb';
import { JiraService } from '../services/jira/JiraService';

export class ConfigValidator {
    
    /**
     * Test MongoDB connection
     */
    static async testMongoDBConnection(config: MongoDBConfig): Promise<ConnectionTestResult> {
        try {
            // Debug log to check what config is received
            console.log('MongoDB config received:', config);

            if (!config.uri || !config.dbName) {
                return {
                    success: false,
                    message: 'Incomplete MongoDB configuration',
                    details: 'URI and database name are required'
                };
            }
            const client = new MongoClient(config.uri, { connectTimeoutMS: 5000 });
            await client.connect();
            const db = client.db(config.dbName);
            // Try to list collections as a simple test
            await db.listCollections().toArray();
            await client.close();
            return {
                success: true,
                message: 'MongoDB connection successful',
                details: `Connected to database: ${config.dbName}`
            };
        } catch (error: any) {
            return {
                success: false,
                message: 'MongoDB connection failed',
                details: error.message || String(error)
            };
        }
    }

    /**
     * Test Jira connection
     */
    static async testJiraConnection(config: JiraConfig): Promise<ConnectionTestResult> {
        try {
            // Validate config first
            if (!config.url || !config.email || !config.token) {
                return {
                    success: false,
                    message: 'Incomplete Jira configuration',
                    details: 'URL, email, and token are all required'
                };
            }

            // Use JiraService for connection testing
            const jiraService = new JiraService(config);
            const result = await jiraService.testConnection();

            if (result.success) {
                return {
                    success: true,
                    message: 'Jira connection successful',
                    details: result.data?.serverInfo 
                        ? `Connected to ${result.data.serverInfo.name} (${result.data.serverInfo.version})`
                        : 'Connection verified'
                };
            } else {
                return {
                    success: false,
                    message: result.error?.message || 'Jira connection failed',
                    details: result.error?.details || 'Unable to connect to Jira instance'
                };
            }

        } catch (error) {
            return this.handleConnectionError(error, 'Jira');
        }
    }

    /**
     * Test Confluence connection
     */
    static async testConfluenceConnection(config: ConfluenceConfig): Promise<ConnectionTestResult> {
        try {
            // Validate config first
            if (!config.url || !config.email || !config.token) {
                return {
                    success: false,
                    message: 'Incomplete Confluence configuration',
                    details: 'URL, email, and token are all required'
                };
            }

            // Create authentication headers
            const auth = Buffer.from(`${config.email}:${config.token}`).toString('base64');
            const headers = {
                'Authorization': `Basic ${auth}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            };

            // Test with a simple API call to get current user
            const testUrl = `${config.url}/rest/api/user/current`;
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // Reduced timeout to 5 seconds
            
            const response = await fetch(testUrl, {
                method: 'GET',
                headers: headers,
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);

            if (!response.ok) {
                return this.handleApiError(response, 'Confluence');
            }

            const userInfo = await response.json() as any;
            return {
                success: true,
                message: 'Confluence connection successful',
                details: `Connected as ${userInfo.displayName || userInfo.username || 'user'}`
            };

        } catch (error) {
            return this.handleConnectionError(error, 'Confluence');
        }
    }

    /**
     * Test GitLab connection
     */
    static async testGitLabConnection(config: GitLabConfig): Promise<ConnectionTestResult> {
        try {
            // Validate config first
            if (!config.url || !config.token) {
                return {
                    success: false,
                    message: 'Incomplete GitLab configuration',
                    details: 'URL and token are required'
                };
            }

            // Create authentication headers
            const headers = {
                'Authorization': `Bearer ${config.token}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            };

            // Test with a simple API call to get current user
            const testUrl = `${config.url}/api/v4/user`;
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            
            const response = await fetch(testUrl, {
                method: 'GET',
                headers: headers,
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);

            if (!response.ok) {
                return this.handleApiError(response, 'GitLab');
            }

            const userInfo = await response.json() as any;
            return {
                success: true,
                message: 'GitLab connection successful',
                details: `Connected as ${userInfo.name || userInfo.username || 'user'}`
            };

        } catch (error) {
            return this.handleConnectionError(error, 'GitLab');
        }
    }

    /**
     * Test all connections if configured
     */
    static async testAllConnections(): Promise<{ jira?: ConnectionTestResult; confluence?: ConnectionTestResult; gitlab?: ConnectionTestResult }> {
        const results: { jira?: ConnectionTestResult; confluence?: ConnectionTestResult; gitlab?: ConnectionTestResult } = {};

        // Get configurations
        const jiraConfig = this.getJiraConfig();
        const confluenceConfig = this.getConfluenceConfig();
        const gitlabConfig = this.getGitLabConfig();

        // Test Jira if configured
        if (jiraConfig) {
            results.jira = await this.testJiraConnection(jiraConfig);
        }

        // Test Confluence if configured
        if (confluenceConfig) {
            results.confluence = await this.testConfluenceConnection(confluenceConfig);
        }

        // Test GitLab if configured
        if (gitlabConfig) {
            results.gitlab = await this.testGitLabConnection(gitlabConfig);
        }

        return results;
    }

    /**
     * Get Jira configuration from VS Code settings
     */
    private static getJiraConfig(): JiraConfig | null {
        const config = vscode.workspace.getConfiguration('dev-ai-studio');
        const url = config.get<string>('jira.url', '').trim();
        const email = config.get<string>('jira.email', '').trim();
        const token = config.get<string>('jira.token', '').trim();

        if (!url || !email || !token) {
            return null;
        }

        return { url, email, token };
    }

    /**
     * Get Confluence configuration from VS Code settings
     */
    private static getConfluenceConfig(): ConfluenceConfig | null {
        const config = vscode.workspace.getConfiguration('dev-ai-studio');
        const url = config.get<string>('confluence.url', '').trim();
        const email = config.get<string>('confluence.email', '').trim();
        const token = config.get<string>('confluence.token', '').trim();
        const defaultSpace = config.get<string>('confluence.defaultSpace', '').trim();

        if (!url || !email || !token) {
            return null;
        }

        return { url, email, token, defaultSpace: defaultSpace || undefined };
    }

    /**
     * Get GitLab configuration from VS Code settings
     */
    private static getGitLabConfig(): GitLabConfig | null {
        const config = vscode.workspace.getConfiguration('dev-ai-studio');
        const url = config.get<string>('gitlab.url', '').trim();
        const token = config.get<string>('gitlab.token', '').trim();

        if (!url || !token) {
            return null;
        }

        return { url, token };
    }

    /**
     * Handle API errors with detailed messages
     */
    private static async handleApiError(response: Response, service: string): Promise<ConnectionTestResult> {
        let details = '';
        
        try {
            const errorData = await response.json();
            details = this.extractErrorMessage(errorData);
        } catch {
            details = response.statusText;
        }

        switch (response.status) {
            case 401:
                return {
                    success: false,
                    message: `${service} authentication failed`,
                    details: 'Please check your email and API token. Make sure the token has not expired.'
                };
            case 403:
                return {
                    success: false,
                    message: `${service} access denied`,
                    details: 'Your API token does not have sufficient permissions to access this resource.'
                };
            case 404:
                return {
                    success: false,
                    message: `${service} not found`,
                    details: 'Please check your instance URL. Make sure it points to a valid Atlassian instance.'
                };
            case 429:
                return {
                    success: false,
                    message: `${service} rate limit exceeded`,
                    details: 'Too many requests. Please wait a moment before trying again.'
                };
            default:
                return {
                    success: false,
                    message: `${service} connection failed`,
                    details: `HTTP ${response.status}: ${details}`
                };
        }
    }

    /**
     * Handle connection errors (network, timeout, etc.)
     */
    private static handleConnectionError(error: any, service: string): ConnectionTestResult {
        if (error instanceof TypeError && error.message.includes('fetch')) {
            return {
                success: false,
                message: `${service} network error`,
                details: 'Please check your internet connection and instance URL.'
            };
        }

        if (error.name === 'AbortError' || error.message.includes('timeout')) {
            return {
                success: false,
                message: `${service} connection timeout`,
                details: 'The request timed out. Please check your instance URL and network connection.'
            };
        }

        return {
            success: false,
            message: `${service} connection failed`,
            details: error instanceof Error ? error.message : String(error)
        };
    }

    /**
     * Extract meaningful error message from API response
     */
    private static extractErrorMessage(errorData: any): string {
        if (errorData.errorMessages && Array.isArray(errorData.errorMessages)) {
            return errorData.errorMessages.join(', ');
        }
        
        if (errorData.message) {
            return errorData.message;
        }

        if (errorData.errors) {
            const errors = Object.values(errorData.errors);
            return errors.join(', ');
        }

        return 'Unknown error occurred';
    }
}