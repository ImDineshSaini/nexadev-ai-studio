export interface MongoDBConfig {
    uri: string;
    dbName: string;
    user?: string;
    password?: string;
}
export interface PostgreSQLConfig {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    ssl?: {
        enabled: boolean;
        rejectUnauthorized?: boolean;
        ca?: string;
        cert?: string;
        key?: string;
    };
    schema?: string;
    connectionTimeout?: number;
    queryTimeout?: number;
}
export interface RedisConfig {
    host: string;
    port: number;
    password?: string;
    database?: number;
    ssl?: {
        enabled: boolean;
        rejectUnauthorized?: boolean;
        ca?: string;
        cert?: string;
        key?: string;
    };
    connectionTimeout?: number;
    keyPrefix?: string;
}
export interface CopilotConfig {
    url?: string;
    apiKey: string;
    model?: string;
    maxTokens?: number;
    temperature?: number;
    enabled: boolean;
    features?: {
        codeCompletion: boolean;
        codeExplanation: boolean;
        codeReview: boolean;
        chatAssistance: boolean;
    };
}
export interface KubernetesConfig {
    defaultNamespace?: string;
    kubectlPath?: string;
    context?: string;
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
    postgresql: PostgreSQLConfig;
    redis: RedisConfig;
    copilot: CopilotConfig;
    kubernetes: KubernetesConfig;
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