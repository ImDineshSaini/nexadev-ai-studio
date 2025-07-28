"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.JiraTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SimpleSettingsManager_1 = require("../../settings/SimpleSettingsManager");
const JiraService_1 = require("../../services/jira/JiraService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class JiraTool {
    id = 'jira';
    displayName = 'Jira';
    description = 'Search Jira issues, get issue details, and interact with your Jira instance';
    tags = ['productivity', 'tracking', 'issues', 'atlassian'];
    jiraService;
    async initialize() {
        const config = await SimpleSettingsManager_1.SimpleSettingsManager.getJiraConfig();
        if (config) {
            this.jiraService = new JiraService_1.JiraService(config);
        }
    }
    dispose() {
        this.jiraService = undefined;
    }
    validateInput(input) {
        if (!input.keywords && !input.issueKey) {
            return {
                isValid: false,
                errors: [{
                        field: 'keywords|issueKey',
                        message: 'Either keywords for search or a specific issueKey must be provided',
                        code: 'MISSING_SEARCH_CRITERIA',
                        severity: 'error'
                    }]
            };
        }
        if (input.keywords && (!Array.isArray(input.keywords) || input.keywords.length === 0)) {
            return {
                isValid: false,
                errors: [{
                        field: 'keywords',
                        message: 'Keywords must be a non-empty array of strings',
                        code: 'INVALID_KEYWORDS',
                        severity: 'error'
                    }]
            };
        }
        if (input.issueKey && (typeof input.issueKey !== 'string' || input.issueKey.trim().length === 0)) {
            return {
                isValid: false,
                errors: [{
                        field: 'issueKey',
                        message: 'Issue key must be a non-empty string',
                        code: 'INVALID_ISSUE_KEY',
                        severity: 'error'
                    }]
            };
        }
        return { isValid: true, errors: [] };
    }
    getMetadata() {
        return {
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Search and retrieve information from Jira issues and projects',
            modelDescription: 'Tool for searching Jira issues by keywords or retrieving specific issues by key. Returns formatted issue information including status, assignee, description, and links.',
            tags: this.tags,
            category: 'productivity',
            version: '1.0.0',
            author: 'NexaDev AI Studio',
            capabilities: {
                search: true,
                create: false,
                update: false,
                delete: false,
                export: false,
                realtime: false
            },
            inputSchema: {
                type: 'object',
                properties: {
                    keywords: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Keywords to search for in Jira issues'
                    },
                    issueKey: {
                        type: 'string',
                        description: 'Specific Jira issue key (e.g., PROJ-123)'
                    }
                },
                required: [],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Search for authentication issues',
                    description: 'Find all issues related to authentication problems',
                    input: { keywords: ['authentication', 'login', 'issues'] },
                    command: '#jira search authentication login issues'
                },
                {
                    title: 'Get specific issue details',
                    description: 'Retrieve detailed information about a specific issue',
                    input: { issueKey: 'PROJ-123' },
                    command: '#jira get issue PROJ-123'
                }
            ],
            requiresConfig: ['jira.url', 'jira.email', 'jira.token'],
            rateLimits: {
                requestsPerMinute: 60,
                requestsPerHour: 3600
            }
        };
    }
    async invoke(options) {
        const startTime = Date.now();
        try {
            // SECURITY: Check for credentials in the prompt/input
            const inputText = JSON.stringify(options.input) + ' ' + (options.input.keywords?.join(' ') || '') + ' ' + (options.input.issueKey || '');
            const detectedTokens = ChatTokenDetector_1.ChatTokenDetector.scanForTokens(inputText);
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector_1.ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            // Check configuration
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getJiraConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ Jira is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }
            // Initialize service if needed
            if (!this.jiraService) {
                this.jiraService = new JiraService_1.JiraService(config);
            }
            const parameters = options.input;
            if (parameters.issueKey) {
                return await this.getSpecificIssue(parameters.issueKey, startTime);
            }
            else if (parameters.keywords) {
                return await this.searchIssues(parameters.keywords, startTime);
            }
            else {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('❌ Invalid input: Please provide keywords to search for or a specific issue key.')
                ]);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Jira tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async getSpecificIssue(issueKey, startTime) {
        try {
            const result = await this.jiraService.getIssueByKey(issueKey);
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                // Check for access/permission errors and handle gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') ||
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(`⚠️ Issue ${issueKey} exists but you don't have permission to view it. Please check your Jira access rights.`)
                    ]);
                }
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Failed to fetch issue ${issueKey}: ${errorMessage}`)
                ]);
            }
            const formattedResult = this.formatIssue(result.data);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { issueKey }, 'Issue retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            // Handle network or other errors gracefully
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Could not access issue ${issueKey}. This might be due to network issues or insufficient permissions.`)
            ]);
        }
    }
    async searchIssues(keywords, startTime) {
        try {
            const searchText = keywords.join(' ');
            const result = await this.jiraService.simpleSearch(searchText, 10);
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                // Check for access/permission errors and handle gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') ||
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(`⚠️ Search completed but some results may be filtered due to access permissions. Please check your Jira access rights for full results.`)
                    ]);
                }
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Jira search failed: ${errorMessage}`)
                ]);
            }
            const formattedResult = this.formatSearchResults(result.data, searchText);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { keywords }, `Found ${result.data.length} issues`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            // Handle network or other errors gracefully
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Could not complete Jira search. This might be due to network issues or insufficient permissions.`)
            ]);
        }
    }
    formatIssue(issue) {
        const description = this.extractTextFromContent(issue.description);
        const truncatedDescription = ToolHelpers_1.ToolHelpers.truncateText(description || 'No description available', 500);
        return `**${issue.key}: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(issue.summary)}**

**Status:** ${issue.status?.name || 'Unknown'}
**Priority:** ${issue.priority?.name || 'Unknown'}
**Assignee:** ${issue.assignee?.displayName || 'Unassigned'}
**Reporter:** ${issue.reporter?.displayName || 'Unknown'}
**Created:** ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.created)}
**Updated:** ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated)}
**Project:** ${issue.project?.name || 'Unknown'}

**Description:**
${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDescription)}

**Link:** ${ToolHelpers_1.ToolHelpers.buildMarkdownLink(issue.key, issue.url)}`;
    }
    formatSearchResults(issues, keywords) {
        if (!issues || issues.length === 0) {
            return ToolHelpers_1.ToolHelpers.createNoResultsMessage(keywords, 'Jira');
        }
        let result = `Found ${issues.length} Jira issue${issues.length === 1 ? '' : 's'} matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
        for (const issue of issues) {
            const truncatedSummary = ToolHelpers_1.ToolHelpers.truncateText(issue.summary, 100);
            result += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(issue.key, issue.url)}**: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedSummary)}\n`;
            result += `Status: ${issue.status?.name || 'Unknown'} | `;
            result += `Assignee: ${issue.assignee?.displayName || 'Unassigned'} | `;
            result += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        }
        return result.trim();
    }
    extractTextFromContent(content) {
        if (!content || !content.content) {
            return '';
        }
        const extractText = (nodes) => {
            let text = '';
            for (const node of nodes) {
                if (node.text) {
                    text += node.text;
                }
                else if (node.content) {
                    text += extractText(node.content);
                }
                if (node.type === 'paragraph' || node.type === 'heading') {
                    text += '\n';
                }
            }
            return text;
        };
        return ToolHelpers_1.ToolHelpers.cleanAndNormalizeText(extractText(content.content));
    }
}
exports.JiraTool = JiraTool;
//# sourceMappingURL=JiraTool.js.map