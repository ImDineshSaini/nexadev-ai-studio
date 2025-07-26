import * as vscode from 'vscode';
import { CopilotTool, ToolMetadata, ValidationResult } from '../types/ToolTypes';
import { ToolHelpers } from '../utils/ToolHelpers';
import { SettingsManager } from '../../settings/SettingsManager';
import { GitLabService } from '../../services/gitlab/GitLabService';
import { GitLabProject, GitLabIssue, GitLabMergeRequest } from '../../services/gitlab/GitLabTypes';
import { ChatTokenDetector } from '../../security/ChatTokenDetector';

interface GitLabToolInput {
    keywords: string[];
    type?: 'projects' | 'issues' | 'merge_requests' | 'all';
    projectId?: string;
    detailed?: boolean;
}

export class GitLabTool implements CopilotTool<GitLabToolInput> {
    readonly id = 'gitlab';
    readonly displayName = 'GitLab';
    readonly description = 'Search GitLab projects, issues, and merge requests';
    readonly tags = ['git', 'repository', 'issues', 'devops'];
    
    private gitlabService?: GitLabService;

    async initialize(): Promise<void> {
        const config = SettingsManager.getGitLabConfig();
        if (config) {
            this.gitlabService = new GitLabService(config);
        }
    }

    dispose(): void {
        this.gitlabService = undefined;
    }

    validateInput(input: GitLabToolInput): ValidationResult {
        if (!input.keywords || !Array.isArray(input.keywords) || input.keywords.length === 0) {
            return {
                isValid: false,
                errors: [{
                    field: 'keywords',
                    message: 'Keywords are required and must be a non-empty array of strings',
                    code: 'MISSING_KEYWORDS',
                    severity: 'error'
                }]
            };
        }

        if (input.type && !['projects', 'issues', 'merge_requests', 'all'].includes(input.type)) {
            return {
                isValid: false,
                errors: [{
                    field: 'type',
                    message: 'Type must be one of: projects, issues, merge_requests, all',
                    code: 'INVALID_SEARCH_TYPE',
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
            userDescription: 'Search and browse GitLab repositories, issues, and merge requests',
            modelDescription: 'Tool for searching GitLab content including projects, issues, and merge requests. Can filter by type and project scope.',
            tags: this.tags,
            category: 'development',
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
                        description: 'Keywords to search for in GitLab'
                    },
                    type: {
                        type: 'string',
                        enum: ['projects', 'issues', 'merge_requests', 'all'],
                        description: 'Type of GitLab content to search (default: all)'
                    },
                    projectId: {
                        type: 'string',
                        description: 'Optional project ID to limit search scope'
                    },
                    detailed: {
                        type: 'boolean',
                        description: 'Fetch detailed information including descriptions, file changes, and pipeline status (default: true for merge_requests)'
                    }
                },
                required: ['keywords'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Search for API projects',
                    description: 'Find all projects related to APIs',
                    input: { keywords: ['API'], type: 'projects' },
                    command: '#gitlab search API projects'
                },
                {
                    title: 'Search for authentication issues',
                    description: 'Find issues related to authentication',
                    input: { keywords: ['authentication', 'login'], type: 'issues' },
                    command: '#gitlab search authentication login issues'
                },
                {
                    title: 'Search merge requests in project',
                    description: 'Find merge requests in a specific project with detailed information',
                    input: { keywords: ['feature'], type: 'merge_requests', projectId: '123', detailed: true },
                    command: '#gitlab search feature merge requests in project 123 with details'
                },
                {
                    title: 'Search for security-related merge requests',
                    description: 'Find merge requests related to security with full details',
                    input: { keywords: ['security', 'vulnerability'], type: 'merge_requests', detailed: true },
                    command: '#gitlab search security vulnerability merge requests with details'
                }
            ],
            requiresConfig: ['gitlab.url', 'gitlab.token'],
            rateLimits: {
                requestsPerMinute: 120,
                requestsPerHour: 7200
            }
        };
    }

    async invoke(options: vscode.LanguageModelToolInvocationOptions<GitLabToolInput>): Promise<vscode.LanguageModelToolResult> {
        const startTime = Date.now();
        
        try {
            // SECURITY: Check for credentials in the prompt/input
            const inputText = JSON.stringify(options.input) + ' ' + options.input.keywords.join(' ');
            const detectedTokens = ChatTokenDetector.scanForTokens(inputText);
            
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            
            // Check configuration
            const config = SettingsManager.getGitLabConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ GitLab is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI Studio" to set up your connection.')
                ]);
            }

            // Initialize service if needed
            if (!this.gitlabService) {
                this.gitlabService = new GitLabService(config);
            }

            const parameters = options.input;
            const keywords = parameters.keywords.join(' ');
            const searchType = parameters.type || 'all';

            let results = '';
            let totalResults = 0;

            // Search projects
            if (searchType === 'projects' || searchType === 'all') {
                const projectResults = await this.searchProjectsWithService(keywords, parameters.projectId);
                if (projectResults.content) {
                    results += projectResults.content + '\n\n';
                    totalResults += projectResults.count;
                }
            }

            // Search issues
            if (searchType === 'issues' || searchType === 'all') {
                const issueResults = await this.searchIssuesWithService(keywords, parameters.projectId);
                if (issueResults.content) {
                    results += issueResults.content + '\n\n';
                    totalResults += issueResults.count;
                }
            }

            // Search merge requests
            if (searchType === 'merge_requests' || searchType === 'all') {
                // Default to detailed for merge_requests unless explicitly set to false
                const fetchDetailed = parameters.detailed !== false && (searchType === 'merge_requests' || parameters.detailed === true);
                const mrResults = await this.searchMergeRequestsWithService(keywords, parameters.projectId, fetchDetailed);
                if (mrResults.content) {
                    results += mrResults.content + '\n\n';
                    totalResults += mrResults.count;
                }
            }

            const duration = Date.now() - startTime;
            
            if (!results.trim()) {
                ToolHelpers.logToolExecution(this.id, parameters, 'No results found', duration);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(
                        ToolHelpers.createNoResultsMessage(keywords, 'GitLab')
                    )
                ]);
            }

            ToolHelpers.logToolExecution(this.id, parameters, `Found ${totalResults} results`, duration);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(results.trim())
            ]);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ GitLab tool execution failed: ${errorMessage}`)
            ]);
        }
    }

    private async searchProjectsWithService(keywords: string, projectId?: string): Promise<{ content: string | null; count: number }> {
        try {
            const result = await this.gitlabService!.searchProjects(keywords, { per_page: 10, order_by: 'last_activity_at' });
            
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                
                // Handle access/permission errors gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') || 
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return { 
                        content: `⚠️ Some projects may be hidden due to access permissions. Available results shown below.\n\n`, 
                        count: 0 
                    };
                }
                return { content: null, count: 0 };
            }

            const projects = result.data!;
            
            if (!projects || projects.length === 0) {
                return { content: null, count: 0 };
            }

            let resultContent = `## 📁 Projects matching "${ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            
            for (const project of projects) {
                const projectName = ToolHelpers.escapeMarkdown(project.name);
                const projectPath = ToolHelpers.escapeMarkdown(project.path_with_namespace);
                
                resultContent += `**${ToolHelpers.buildMarkdownLink(projectName, project.web_url)}** (${projectPath})\n`;
                
                if (project.description) {
                    const truncatedDesc = ToolHelpers.truncateText(project.description, 100);
                    resultContent += `Description: ${ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
                }
                
                resultContent += `Stars: ${project.star_count || 0} | `;
                resultContent += `Activity: ${ToolHelpers.formatRelativeDate(project.last_activity_at)}\n\n`;
            }

            return { content: resultContent, count: projects.length };
        } catch (error) {
            // Handle network or other general errors gracefully
            return { 
                content: `⚠️ Could not access GitLab projects. This might be due to network issues or server unavailability.\n\n`, 
                count: 0 
            };
        }
    }

    private async searchIssuesWithService(keywords: string, projectId?: string): Promise<{ content: string | null; count: number }> {
        try {
            const options = {
                project_id: projectId ? parseInt(projectId) : undefined,
                per_page: 10,
                order_by: 'updated_at'
            };
            
            const result = await this.gitlabService!.searchIssues(keywords, options);
            
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                
                // Handle access/permission errors gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') || 
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return { 
                        content: `⚠️ Some issues may be hidden due to access permissions. Available results shown below.\n\n`, 
                        count: 0 
                    };
                }
                return { content: null, count: 0 };
            }

            const issues = result.data!;
            
            if (!issues || issues.length === 0) {
                return { content: null, count: 0 };
            }

            let resultContent = `## 🐛 Issues matching "${ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            
            for (const issue of issues) {
                const title = ToolHelpers.truncateText(issue.title, 80);
                resultContent += `**${ToolHelpers.buildMarkdownLink(`#${issue.iid}: ${title}`, issue.web_url)}**\n`;
                resultContent += `State: ${issue.state} | `;
                resultContent += `Author: ${issue.author?.name || 'Unknown'} | `;
                resultContent += `Updated: ${ToolHelpers.formatRelativeDate(issue.updated_at)}\n`;
                
                if (issue.labels && issue.labels.length > 0) {
                    const labels = issue.labels.slice(0, 5).map((label: string) => ToolHelpers.escapeMarkdown(label)).join(', ');
                    resultContent += `Labels: ${labels}\n`;
                }
                resultContent += '\n';
            }

            return { content: resultContent, count: issues.length };
        } catch (error) {
            // Handle network or other general errors gracefully
            return { 
                content: `⚠️ Could not access GitLab issues. This might be due to network issues or server unavailability.\n\n`, 
                count: 0 
            };
        }
    }

    private async searchMergeRequestsWithService(keywords: string, projectId?: string, fetchDetailed: boolean = true): Promise<{ content: string | null; count: number }> {
        try {
            const options = {
                project_id: projectId ? parseInt(projectId) : undefined,
                per_page: 10,
                order_by: 'updated_at'
            };
            
            const result = await this.gitlabService!.searchMergeRequests(keywords, options);
            
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                
                // Handle access/permission errors gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') || 
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return { 
                        content: `⚠️ Some merge requests may be hidden due to access permissions. Available results shown below.\n\n`, 
                        count: 0 
                    };
                }
                return { content: null, count: 0 };
            }

            const mergeRequests = result.data!;
            
            if (!mergeRequests || mergeRequests.length === 0) {
                return { content: null, count: 0 };
            }

            let resultContent = `## 🔄 Merge Requests matching "${ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            let processedCount = 0;
            let skippedCount = 0;
            
            for (const mr of mergeRequests) {
                try {
                    let mrData: any = mr; // Start with basic data
                    
                    // Fetch detailed information if requested
                    if (fetchDetailed) {
                        const detailedResult = await this.gitlabService!.getMergeRequestWithDetails(mr.project_id, mr.iid);
                        if (detailedResult.success) {
                            mrData = { ...mrData, ...detailedResult.data!.mergeRequest };
                            // Add changes and pipeline info if available
                            if (detailedResult.data!.changes) {
                                mrData.file_changes = detailedResult.data!.changes;
                            }
                            if (detailedResult.data!.pipelines && detailedResult.data!.pipelines.length > 0) {
                                mrData.pipeline = detailedResult.data!.pipelines[0];
                            }
                        } else {
                            // If detailed fetch fails, continue with basic data but log it
                            console.log(`Could not fetch detailed info for MR !${mr.iid}, using basic data`);
                        }
                    }
                    
                    const title = ToolHelpers.truncateText(mrData.title, 80);
                    resultContent += `**${ToolHelpers.buildMarkdownLink(`!${mrData.iid}: ${title}`, mrData.web_url)}**\n`;
                    resultContent += `State: ${mrData.state} | `;
                    resultContent += `Author: ${mrData.author?.name || 'Unknown'} | `;
                    resultContent += `Updated: ${ToolHelpers.formatRelativeDate(mrData.updated_at)}\n`;
                    resultContent += `${ToolHelpers.escapeMarkdown(mrData.source_branch)} → ${ToolHelpers.escapeMarkdown(mrData.target_branch)}\n`;
                    
                    // Add detailed information if available and requested
                    if (fetchDetailed && mrData.description && mrData.description.trim()) {
                        const truncatedDesc = ToolHelpers.truncateText(mrData.description, 200);
                        resultContent += `**Description:** ${ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
                    }
                    
                    // Add changes summary if available
                    if (fetchDetailed && mrData.changes_count !== undefined) {
                        resultContent += `**Changes:** ${mrData.changes_count} changed files`;
                        if (mrData.additions && mrData.deletions) {
                            resultContent += ` (+${mrData.additions} -${mrData.deletions})`;
                        }
                        resultContent += '\n';
                    }
                    
                    // Add approval status if available
                    if (fetchDetailed && mrData.merge_status) {
                        resultContent += `**Merge Status:** ${mrData.merge_status}\n`;
                    }
                    
                    // Add pipeline status if available
                    if (fetchDetailed && mrData.pipeline?.status) {
                        resultContent += `**Pipeline:** ${mrData.pipeline.status}\n`;
                    }
                    
                    if (mrData.labels && mrData.labels.length > 0) {
                        const labels = mrData.labels.slice(0, 5).map((label: string) => ToolHelpers.escapeMarkdown(label)).join(', ');
                        resultContent += `**Labels:** ${labels}\n`;
                    }
                    
                    // Add file changes summary if detailed info was requested
                    if (fetchDetailed && mrData.file_changes && mrData.file_changes.length > 0) {
                        resultContent += `**Files Changed:** `;
                        const fileList = mrData.file_changes.slice(0, 5).map((change: any) => {
                            const fileName = change.new_path || change.old_path;
                            return ToolHelpers.escapeMarkdown(fileName);
                        }).join(', ');
                        resultContent += fileList;
                        if (mrData.file_changes.length > 5) {
                            resultContent += ` and ${mrData.file_changes.length - 5} more...`;
                        }
                        resultContent += '\n';
                    }
                    
                    resultContent += '\n';
                    processedCount++;
                } catch (error) {
                    // Skip individual MRs that fail due to permissions or other errors
                    skippedCount++;
                    console.log(`Skipped MR !${mr.iid} due to access error: ${error instanceof Error ? error.message : String(error)}`);
                }
            }
            
            // Add informative message if some MRs were skipped due to access issues
            if (skippedCount > 0) {
                resultContent += `\n⚠️ ${skippedCount} merge request${skippedCount === 1 ? '' : 's'} skipped due to access permissions.\n`;
            }
            
            if (processedCount === 0 && skippedCount > 0) {
                return { 
                    content: `⚠️ Found merge requests matching "${ToolHelpers.escapeMarkdown(keywords)}" but cannot access them due to permissions. Please check your GitLab access rights.\n\n`, 
                    count: 0 
                };
            }
            
            if (processedCount === 0) {
                return { content: null, count: 0 };
            }

            return { content: resultContent, count: processedCount };
        } catch (error) {
            // Handle network or other general errors gracefully
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (errorMessage.includes('fetch') || errorMessage.includes('network') || errorMessage.includes('timeout')) {
                return { 
                    content: `⚠️ Could not access GitLab merge requests. This might be due to network issues or server unavailability.\n\n`, 
                    count: 0 
                };
            }
            return { content: null, count: 0 };
        }
    }

}

export class InnerSourceTool implements CopilotTool<GitLabToolInput> {
    readonly id = 'innersource';
    readonly displayName = 'InnerSource';
    readonly description = 'Search internal GitLab repositories and resources (alias for GitLab)';
    readonly tags = ['git', 'repository', 'innersource', 'internal'];

    private gitlabTool = new GitLabTool();

    validateInput(input: GitLabToolInput): ValidationResult {
        return this.gitlabTool.validateInput(input);
    }

    getMetadata(): ToolMetadata {
        const gitlabMetadata = this.gitlabTool.getMetadata();
        return {
            ...gitlabMetadata,
            id: this.id,
            name: this.id,
            displayName: this.displayName,
            description: this.description,
            userDescription: 'Search internal GitLab repositories and resources (InnerSource)',
            tags: this.tags,
            examples: [
                {
                    title: 'Search internal APIs',
                    description: 'Find internal API projects',
                    input: { keywords: ['internal', 'API'], type: 'projects' },
                    command: '#innersource search internal API projects'
                },
                {
                    title: 'Find internal documentation',
                    description: 'Search for internal documentation issues',
                    input: { keywords: ['documentation', 'internal'], type: 'issues' },
                    command: '#innersource search documentation internal issues'
                }
            ]
        };
    }

    async initialize(): Promise<void> {
        await this.gitlabTool.initialize();
    }

    dispose(): void {
        this.gitlabTool.dispose();
    }

    async invoke(options: vscode.LanguageModelToolInvocationOptions<GitLabToolInput>): Promise<vscode.LanguageModelToolResult> {
        return this.gitlabTool.invoke(options);
    }
}