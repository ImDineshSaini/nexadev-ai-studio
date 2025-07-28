import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';
import { SimpleSettingsManager } from '../../settings/SimpleSettingsManager';
import { ChatTokenDetector } from '../../security/ChatTokenDetector';

interface ConfluenceToolInput {
    keywords?: string[];
    pageId?: string;
    spaceKey?: string;
}

export class ConfluenceTool implements CopilotTool<ConfluenceToolInput> {
    readonly id = 'confluence';
    readonly displayName = 'Confluence';
    readonly description = 'Search Confluence pages, get page content, and browse your knowledge base';
    readonly tags = ['documentation', 'knowledge', 'wiki', 'atlassian'];

    validateInput(input: ConfluenceToolInput): ValidationResult {
        if (!input.keywords && !input.pageId) {
            return {
                isValid: false,
                errors: [{
                    field: 'keywords|pageId',
                    message: 'Either keywords for search or a specific pageId must be provided',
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

        if (input.pageId && (typeof input.pageId !== 'string' || input.pageId.trim().length === 0)) {
            return {
                isValid: false,
                errors: [{
                    field: 'pageId',
                    message: 'Page ID must be a non-empty string',
                    code: 'INVALID_PAGE_ID',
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
            userDescription: 'Search and retrieve content from Confluence pages and spaces',
            modelDescription: 'Tool for searching Confluence pages by keywords or retrieving specific pages by ID. Can filter by space and returns formatted page content with links.',
            tags: this.tags,
            category: 'documentation',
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
                        description: 'Keywords to search for in Confluence pages'
                    },
                    pageId: {
                        type: 'string',
                        description: 'Specific Confluence page ID'
                    },
                    spaceKey: {
                        type: 'string',
                        description: 'Optional space key to limit search scope'
                    }
                },
                required: [],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Search for API documentation',
                    description: 'Find pages containing API documentation',
                    input: { keywords: ['API', 'documentation'] },
                    command: '@confluence search API documentation'
                },
                {
                    title: 'Search in specific space',
                    description: 'Find pages about deployment in the DevOps space',
                    input: { keywords: ['deployment'], spaceKey: 'DEVOPS' },
                    command: '@confluence search deployment in space DEVOPS'
                },
                {
                    title: 'Get specific page content',
                    description: 'Retrieve content of a specific page',
                    input: { pageId: '123456789' },
                    command: '@confluence get page 123456789'
                }
            ],
            requiresConfig: ['confluence.url', 'confluence.email', 'confluence.token'],
            rateLimits: {
                requestsPerMinute: 60,
                requestsPerHour: 3600
            }
        };
    }

    async invoke(options: vscode.LanguageModelToolInvocationOptions<ConfluenceToolInput>): Promise<vscode.LanguageModelToolResult> {
        const startTime = Date.now();
        
        try {
            // SECURITY: Check for credentials in the prompt/input
            const inputText = JSON.stringify(options.input) + ' ' + (options.input.keywords?.join(' ') || '') + ' ' + (options.input.pageId || '') + ' ' + (options.input.spaceKey || '');
            const detectedTokens = ChatTokenDetector.scanForTokens(inputText);
            
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            
            // Check configuration
            const config = await SimpleSettingsManager.getConfluenceConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ Confluence is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }

            const parameters = options.input;
            
            // Create authentication headers
            const auth = Buffer.from(`${config.email}:${config.token}`).toString('base64');
            const headers = {
                'Authorization': `Basic ${auth}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            };

            if (parameters.pageId) {
                return await this.getSpecificPage(parameters.pageId, headers, config.url, startTime);
            } else if (parameters.keywords) {
                return await this.searchPages(parameters.keywords, parameters.spaceKey, headers, config.url, startTime);
            } else {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('❌ Invalid input: Please provide keywords to search for or a specific page ID.')
                ]);
            }

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Confluence tool execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async getSpecificPage(
        pageId: string, 
        headers: Record<string, string>, 
        baseUrl: string, 
        startTime: number
    ): Promise<vscode.LanguageModelToolResult> {
        try {
            const pageUrl = `${baseUrl}/rest/api/content/${pageId}?expand=body.storage,space,version`;
            const response = await ToolHelpers.withTimeout(fetch(pageUrl, { headers }), 10000);
            
            if (!response.ok) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(
                        `❌ Failed to fetch page ${pageId}: HTTP ${response.status}: ${response.statusText}`
                    )
                ]);
            }

            const page = await response.json();
            const formattedResult = this.formatPage(page, baseUrl);
            const duration = Date.now() - startTime;
            
            ToolHelpers.logToolExecution(this.id, { pageId }, 'Page retrieved', duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Failed to fetch page ${pageId}: ${errorMessage}`)
            ]);
        }
    }

    private async searchPages(
        keywords: string[], 
        spaceKey: string | undefined, 
        headers: Record<string, string>, 
        baseUrl: string, 
        startTime: number
    ): Promise<vscode.LanguageModelToolResult> {
        try {
            const searchText = keywords.join(' ');
            let searchUrl: string;
            
            if (spaceKey) {
                searchUrl = `${baseUrl}/rest/api/content/search?cql=space="${spaceKey}" AND text~"${encodeURIComponent(searchText)}"&limit=10&expand=space,version`;
            } else {
                searchUrl = `${baseUrl}/rest/api/content/search?cql=text~"${encodeURIComponent(searchText)}"&limit=10&expand=space,version`;
            }

            const response = await ToolHelpers.withTimeout(fetch(searchUrl, { headers }), 15000);

            if (!response.ok) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(
                        `❌ Confluence search failed: HTTP ${response.status}: ${response.statusText}`
                    )
                ]);
            }

            const searchResults = await response.json() as any;
            const formattedResult = this.formatSearchResults(searchResults, searchText, spaceKey, baseUrl);
            const duration = Date.now() - startTime;
            
            ToolHelpers.logToolExecution(this.id, { keywords, spaceKey }, `Found ${searchResults.size || 0} pages`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Confluence search failed: ${errorMessage}`)
            ]);
        }
    }

    private formatPage(page: any, baseUrl: string): string {
        const content = this.extractTextContent(page.body?.storage?.value || '');
        const preview = ToolHelpers.truncateText(content, 500);
        const pageUrl = page._links?.webui ? `${baseUrl}${page._links.webui}` : 'Link not available';

        return `**${ToolHelpers.escapeMarkdown(page.title)}**

**Space:** ${page.space?.name || 'Unknown'}
**Type:** ${page.type}
**Version:** ${page.version?.number || 'Unknown'}
**Last Modified:** ${page.version?.when ? ToolHelpers.formatRelativeDate(page.version.when) : 'Unknown'}

**Content Preview:**
${ToolHelpers.escapeMarkdown(preview)}

**Link:** ${ToolHelpers.buildMarkdownLink(page.title, pageUrl)}`;
    }

    private formatSearchResults(searchResults: any, keywords: string, spaceKey: string | undefined, baseUrl: string): string {
        if (!searchResults.results || searchResults.results.length === 0) {
            const spaceFilter = spaceKey ? ` in space "${spaceKey}"` : '';
            return ToolHelpers.createNoResultsMessage(`${keywords}${spaceFilter}`, 'Confluence');
        }

        const spaceFilter = spaceKey ? ` in space "${spaceKey}"` : '';
        let result = `Found ${searchResults.size} Confluence page${searchResults.size === 1 ? '' : 's'} matching "${ToolHelpers.escapeMarkdown(keywords)}"${spaceFilter}:\n\n`;
        
        for (const page of searchResults.results) {
            const pageUrl = page._links?.webui ? `${baseUrl}${page._links.webui}` : '#';
            const truncatedTitle = ToolHelpers.truncateText(page.title, 80);
            
            result += `**${ToolHelpers.buildMarkdownLink(truncatedTitle, pageUrl)}**\n`;
            result += `Space: ${page.space?.name || 'Unknown'} | `;
            result += `Type: ${page.type} | `;
            
            const lastModified = page.version?.when || page.lastModified;
            result += `Modified: ${lastModified ? ToolHelpers.formatRelativeDate(lastModified) : 'Unknown'}\n\n`;
        }

        return result.trim();
    }

    private extractTextContent(html: string): string {
        if (!html) return '';
        
        // Simple HTML tag removal for content preview
        const textContent = html
            .replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
            
        return ToolHelpers.cleanAndNormalizeText(textContent);
    }
}