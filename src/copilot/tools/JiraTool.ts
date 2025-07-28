import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult, CopilotToolResult } from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';
import { SimpleSettingsManager } from '../../settings/SimpleSettingsManager';
import { JiraService } from '../../services/jira/JiraService';
import { JiraIssue, JiraContent } from '../../services/jira/JiraTypes';
import { ChatTokenDetector } from '../../security/ChatTokenDetector';

interface JiraToolInput {
    keywords?: string[];
    issueKey?: string;
}

export class JiraTool implements CopilotTool<JiraToolInput> {
    readonly id = 'jira';
    readonly displayName = 'Jira';
    readonly description = 'Search Jira issues, get issue details, and interact with your Jira instance';
    readonly tags = ['productivity', 'tracking', 'issues', 'atlassian'];
    
    private jiraService?: JiraService;

    async initialize(): Promise<void> {
        const config = await SimpleSettingsManager.getJiraConfig();
        if (config) {
            this.jiraService = new JiraService(config);
        }
    }

    dispose(): void {
        this.jiraService = undefined;
    }

    validateInput(input: JiraToolInput): ValidationResult {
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

    getMetadata(): ToolMetadata {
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

    async invoke(options: vscode.LanguageModelToolInvocationOptions<JiraToolInput>): Promise<vscode.LanguageModelToolResult> {
        const startTime = Date.now();
        
        try {
            // SECURITY: Check for credentials in the prompt/input
            const inputText = JSON.stringify(options.input) + ' ' + (options.input.keywords?.join(' ') || '') + ' ' + (options.input.issueKey || '');
            const detectedTokens = ChatTokenDetector.scanForTokens(inputText);
            
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            
            // Check configuration
            const config = await SimpleSettingsManager.getJiraConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ Jira is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }

            // Initialize service if needed
            if (!this.jiraService) {
                this.jiraService = new JiraService(config);
            }

            const parameters = options.input;
            
            if (parameters.issueKey) {
                return await this.getSpecificIssue(parameters.issueKey, startTime);
            } else if (parameters.keywords) {
                return await this.searchIssues(parameters.keywords, startTime);
            } else {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('❌ Invalid input: Please provide keywords to search for or a specific issue key.')
                ]);
            }

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Jira tool execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async getSpecificIssue(issueKey: string, startTime: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const result = await this.jiraService!.getIssueByKey(issueKey);
            
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                
                // Check for access/permission errors and handle gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') || 
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(
                            `⚠️ Issue ${issueKey} exists but you don't have permission to view it. Please check your Jira access rights.`
                        )
                    ]);
                }
                
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(
                        `❌ Failed to fetch issue ${issueKey}: ${errorMessage}`
                    )
                ]);
            }

            const formattedResult = this.formatIssue(result.data!);
            const duration = Date.now() - startTime;
            
            ToolHelpers.logToolExecution(this.id, { issueKey }, 'Issue retrieved', duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        } catch (error) {
            // Handle network or other errors gracefully
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(
                    `⚠️ Could not access issue ${issueKey}. This might be due to network issues or insufficient permissions.`
                )
            ]);
        }
    }

    private async searchIssues(keywords: string[], startTime: number): Promise<vscode.LanguageModelToolResult> {
        try {
            const searchText = keywords.join(' ');
            const result = await this.jiraService!.simpleSearch(searchText, 10);
            
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                
                // Check for access/permission errors and handle gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') || 
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(
                            `⚠️ Search completed but some results may be filtered due to access permissions. Please check your Jira access rights for full results.`
                        )
                    ]);
                }
                
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(
                        `❌ Jira search failed: ${errorMessage}`
                    )
                ]);
            }

            const formattedResult = this.formatSearchResults(result.data!, searchText);
            const duration = Date.now() - startTime;
            
            ToolHelpers.logToolExecution(this.id, { keywords }, `Found ${result.data!.length} issues`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        } catch (error) {
            // Handle network or other errors gracefully
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(
                    `⚠️ Could not complete Jira search. This might be due to network issues or insufficient permissions.`
                )
            ]);
        }
    }

    private formatIssue(issue: JiraIssue): string {
        const description = this.extractTextFromContent(issue.description);
        const truncatedDescription = ToolHelpers.truncateText(description || 'No description available', 500);
        
        return `**${issue.key}: ${ToolHelpers.escapeMarkdown(issue.summary)}**

**Status:** ${issue.status?.name || 'Unknown'}
**Priority:** ${issue.priority?.name || 'Unknown'}
**Assignee:** ${issue.assignee?.displayName || 'Unassigned'}
**Reporter:** ${issue.reporter?.displayName || 'Unknown'}
**Created:** ${ToolHelpers.formatRelativeDate(issue.created)}
**Updated:** ${ToolHelpers.formatRelativeDate(issue.updated)}
**Project:** ${issue.project?.name || 'Unknown'}

**Description:**
${ToolHelpers.escapeMarkdown(truncatedDescription)}

**Link:** ${ToolHelpers.buildMarkdownLink(issue.key, issue.url)}`;
    }

    private formatSearchResults(issues: JiraIssue[], keywords: string): string {
        if (!issues || issues.length === 0) {
            return ToolHelpers.createNoResultsMessage(keywords, 'Jira');
        }

        let result = `Found ${issues.length} Jira issue${issues.length === 1 ? '' : 's'} matching "${ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
        
        for (const issue of issues) {
            const truncatedSummary = ToolHelpers.truncateText(issue.summary, 100);
            result += `**${ToolHelpers.buildMarkdownLink(issue.key, issue.url)}**: ${ToolHelpers.escapeMarkdown(truncatedSummary)}\n`;
            result += `Status: ${issue.status?.name || 'Unknown'} | `;
            result += `Assignee: ${issue.assignee?.displayName || 'Unassigned'} | `;
            result += `Updated: ${ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        }

        return result.trim();
    }

    private extractTextFromContent(content?: JiraContent): string {
        if (!content || !content.content) {
            return '';
        }

        const extractText = (nodes: any[]): string => {
            let text = '';
            for (const node of nodes) {
                if (node.text) {
                    text += node.text;
                } else if (node.content) {
                    text += extractText(node.content);
                }
                if (node.type === 'paragraph' || node.type === 'heading') {
                    text += '\n';
                }
            }
            return text;
        };

        return ToolHelpers.cleanAndNormalizeText(extractText(content.content));
    }
}