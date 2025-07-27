export interface MongoDBConfig {
    uri: string;
    dbName: string;
    user?: string;
    password?: string;
}
export interface JiraConfig {
    url: string;
    email: string;
    token: string;
}
export interface ConfluenceConfig {
    url: string;
    email: string;
    token: string;
    defaultSpace?: string;
}
export interface GitLabConfig {
    url: string;
    token: string;
}
export interface GitHubConfig {
    url: string;
    token: string;
}
export interface GeneralConfig {
    enableLogging: boolean;
    cacheTimeout: number;
}
export interface NexadevConfig {
    jira: JiraConfig;
    confluence: ConfluenceConfig;
    gitlab: GitLabConfig;
    github: GitHubConfig;
    mongodb: MongoDBConfig;
    general: GeneralConfig;
}
export interface ConnectionTestResult {
    success: boolean;
    message: string;
    details?: string;
}
export interface ValidationError {
    field: string;
    message: string;
    code: string;
    severity?: 'error' | 'warning' | 'info';
}
export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}
//# sourceMappingURL=ConfigTypes.d.ts.map