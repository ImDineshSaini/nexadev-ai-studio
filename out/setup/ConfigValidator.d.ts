import { JiraConfig, ConfluenceConfig, GitLabConfig, MongoDBConfig, ConnectionTestResult } from '../types/ConfigTypes';
export declare class ConfigValidator {
    /**
     * Test MongoDB connection
     */
    static testMongoDBConnection(config: MongoDBConfig): Promise<ConnectionTestResult>;
    /**
     * Test Jira connection
     */
    static testJiraConnection(config: JiraConfig): Promise<ConnectionTestResult>;
    /**
     * Test Confluence connection
     */
    static testConfluenceConnection(config: ConfluenceConfig): Promise<ConnectionTestResult>;
    /**
     * Test GitLab connection
     */
    static testGitLabConnection(config: GitLabConfig): Promise<ConnectionTestResult>;
    /**
     * Test all connections if configured
     */
    static testAllConnections(): Promise<{
        jira?: ConnectionTestResult;
        confluence?: ConnectionTestResult;
        gitlab?: ConnectionTestResult;
    }>;
    /**
     * Get Jira configuration from VS Code settings
     */
    private static getJiraConfig;
    /**
     * Get Confluence configuration from VS Code settings
     */
    private static getConfluenceConfig;
    /**
     * Get GitLab configuration from VS Code settings
     */
    private static getGitLabConfig;
    /**
     * Handle API errors with detailed messages
     */
    private static handleApiError;
    /**
     * Handle connection errors (network, timeout, etc.)
     */
    private static handleConnectionError;
    /**
     * Extract meaningful error message from API response
     */
    private static extractErrorMessage;
}
//# sourceMappingURL=ConfigValidator.d.ts.map