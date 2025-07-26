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
exports.InnerSourceTool = exports.GitLabTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SettingsManager_1 = require("../../settings/SettingsManager");
const GitLabService_1 = require("../../services/gitlab/GitLabService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class GitLabTool {
    id = 'gitlab';
    displayName = 'GitLab';
    description = 'Search GitLab projects, issues, and merge requests';
    tags = ['git', 'repository', 'issues', 'devops'];
    gitlabService;
    async initialize() {
        const config = SettingsManager_1.SettingsManager.getGitLabConfig();
        if (config) {
            this.gitlabService = new GitLabService_1.GitLabService(config);
        }
    }
    dispose() {
        this.gitlabService = undefined;
    }
    validateInput(input) {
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
    getMetadata() {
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
    async invoke(options) {
        const startTime = Date.now();
        try {
            // SECURITY: Check for credentials in the prompt/input
            const inputText = JSON.stringify(options.input) + ' ' + options.input.keywords.join(' ');
            const detectedTokens = ChatTokenDetector_1.ChatTokenDetector.scanForTokens(inputText);
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector_1.ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            // Check configuration
            const config = SettingsManager_1.SettingsManager.getGitLabConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ GitLab is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI Studio" to set up your connection.')
                ]);
            }
            // Initialize service if needed
            if (!this.gitlabService) {
                this.gitlabService = new GitLabService_1.GitLabService(config);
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
                ToolHelpers_1.ToolHelpers.logToolExecution(this.id, parameters, 'No results found', duration);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(ToolHelpers_1.ToolHelpers.createNoResultsMessage(keywords, 'GitLab'))
                ]);
            }
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, parameters, `Found ${totalResults} results`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(results.trim())
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ GitLab tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async searchProjectsWithService(keywords, projectId) {
        try {
            const result = await this.gitlabService.searchProjects(keywords, { per_page: 10, order_by: 'last_activity_at' });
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
            const projects = result.data;
            if (!projects || projects.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 📁 Projects matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            for (const project of projects) {
                const projectName = ToolHelpers_1.ToolHelpers.escapeMarkdown(project.name);
                const projectPath = ToolHelpers_1.ToolHelpers.escapeMarkdown(project.path_with_namespace);
                resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(projectName, project.web_url)}** (${projectPath})\n`;
                if (project.description) {
                    const truncatedDesc = ToolHelpers_1.ToolHelpers.truncateText(project.description, 100);
                    resultContent += `Description: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
                }
                resultContent += `Stars: ${project.star_count || 0} | `;
                resultContent += `Activity: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(project.last_activity_at)}\n\n`;
            }
            return { content: resultContent, count: projects.length };
        }
        catch (error) {
            // Handle network or other general errors gracefully
            return {
                content: `⚠️ Could not access GitLab projects. This might be due to network issues or server unavailability.\n\n`,
                count: 0
            };
        }
    }
    async searchIssuesWithService(keywords, projectId) {
        try {
            const options = {
                project_id: projectId ? parseInt(projectId) : undefined,
                per_page: 10,
                order_by: 'updated_at'
            };
            const result = await this.gitlabService.searchIssues(keywords, options);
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
            const issues = result.data;
            if (!issues || issues.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 🐛 Issues matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            for (const issue of issues) {
                const title = ToolHelpers_1.ToolHelpers.truncateText(issue.title, 80);
                resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(`#${issue.iid}: ${title}`, issue.web_url)}**\n`;
                resultContent += `State: ${issue.state} | `;
                resultContent += `Author: ${issue.author?.name || 'Unknown'} | `;
                resultContent += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated_at)}\n`;
                if (issue.labels && issue.labels.length > 0) {
                    const labels = issue.labels.slice(0, 5).map((label) => ToolHelpers_1.ToolHelpers.escapeMarkdown(label)).join(', ');
                    resultContent += `Labels: ${labels}\n`;
                }
                resultContent += '\n';
            }
            return { content: resultContent, count: issues.length };
        }
        catch (error) {
            // Handle network or other general errors gracefully
            return {
                content: `⚠️ Could not access GitLab issues. This might be due to network issues or server unavailability.\n\n`,
                count: 0
            };
        }
    }
    async searchMergeRequestsWithService(keywords, projectId, fetchDetailed = true) {
        try {
            const options = {
                project_id: projectId ? parseInt(projectId) : undefined,
                per_page: 10,
                order_by: 'updated_at'
            };
            const result = await this.gitlabService.searchMergeRequests(keywords, options);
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
            const mergeRequests = result.data;
            if (!mergeRequests || mergeRequests.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 🔄 Merge Requests matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            let processedCount = 0;
            let skippedCount = 0;
            for (const mr of mergeRequests) {
                try {
                    let mrData = mr; // Start with basic data
                    // Fetch detailed information if requested
                    if (fetchDetailed) {
                        const detailedResult = await this.gitlabService.getMergeRequestWithDetails(mr.project_id, mr.iid);
                        if (detailedResult.success) {
                            mrData = { ...mrData, ...detailedResult.data.mergeRequest };
                            // Add changes and pipeline info if available
                            if (detailedResult.data.changes) {
                                mrData.file_changes = detailedResult.data.changes;
                            }
                            if (detailedResult.data.pipelines && detailedResult.data.pipelines.length > 0) {
                                mrData.pipeline = detailedResult.data.pipelines[0];
                            }
                        }
                        else {
                            // If detailed fetch fails, continue with basic data but log it
                            console.log(`Could not fetch detailed info for MR !${mr.iid}, using basic data`);
                        }
                    }
                    const title = ToolHelpers_1.ToolHelpers.truncateText(mrData.title, 80);
                    resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(`!${mrData.iid}: ${title}`, mrData.web_url)}**\n`;
                    resultContent += `State: ${mrData.state} | `;
                    resultContent += `Author: ${mrData.author?.name || 'Unknown'} | `;
                    resultContent += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(mrData.updated_at)}\n`;
                    resultContent += `${ToolHelpers_1.ToolHelpers.escapeMarkdown(mrData.source_branch)} → ${ToolHelpers_1.ToolHelpers.escapeMarkdown(mrData.target_branch)}\n`;
                    // Add detailed information if available and requested
                    if (fetchDetailed && mrData.description && mrData.description.trim()) {
                        const truncatedDesc = ToolHelpers_1.ToolHelpers.truncateText(mrData.description, 200);
                        resultContent += `**Description:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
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
                        const labels = mrData.labels.slice(0, 5).map((label) => ToolHelpers_1.ToolHelpers.escapeMarkdown(label)).join(', ');
                        resultContent += `**Labels:** ${labels}\n`;
                    }
                    // Add file changes summary if detailed info was requested
                    if (fetchDetailed && mrData.file_changes && mrData.file_changes.length > 0) {
                        resultContent += `**Files Changed:** `;
                        const fileList = mrData.file_changes.slice(0, 5).map((change) => {
                            const fileName = change.new_path || change.old_path;
                            return ToolHelpers_1.ToolHelpers.escapeMarkdown(fileName);
                        }).join(', ');
                        resultContent += fileList;
                        if (mrData.file_changes.length > 5) {
                            resultContent += ` and ${mrData.file_changes.length - 5} more...`;
                        }
                        resultContent += '\n';
                    }
                    resultContent += '\n';
                    processedCount++;
                }
                catch (error) {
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
                    content: `⚠️ Found merge requests matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}" but cannot access them due to permissions. Please check your GitLab access rights.\n\n`,
                    count: 0
                };
            }
            if (processedCount === 0) {
                return { content: null, count: 0 };
            }
            return { content: resultContent, count: processedCount };
        }
        catch (error) {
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
exports.GitLabTool = GitLabTool;
class InnerSourceTool {
    id = 'innersource';
    displayName = 'InnerSource';
    description = 'Search internal GitLab repositories and resources (alias for GitLab)';
    tags = ['git', 'repository', 'innersource', 'internal'];
    gitlabTool = new GitLabTool();
    validateInput(input) {
        return this.gitlabTool.validateInput(input);
    }
    getMetadata() {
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
    async initialize() {
        await this.gitlabTool.initialize();
    }
    dispose() {
        this.gitlabTool.dispose();
    }
    async invoke(options) {
        return this.gitlabTool.invoke(options);
    }
}
exports.InnerSourceTool = InnerSourceTool;
//# sourceMappingURL=GitLabTool.js.map