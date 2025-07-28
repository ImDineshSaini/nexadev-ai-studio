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
exports.GitHubTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SimpleSettingsManager_1 = require("../../settings/SimpleSettingsManager");
const GitHubService_1 = require("../../services/github/GitHubService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class GitHubTool {
    id = 'github';
    displayName = 'GitHub';
    description = 'Search GitHub repositories, issues, and pull requests';
    tags = ['git', 'repository', 'issues', 'devops'];
    githubService;
    async initialize() {
        const config = await SimpleSettingsManager_1.SimpleSettingsManager.getGitHubConfig();
        if (config) {
            this.githubService = new GitHubService_1.GitHubService(config);
        }
    }
    dispose() {
        this.githubService = undefined;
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
        if (input.type && !['repositories', 'issues', 'pull_requests', 'all'].includes(input.type)) {
            return {
                isValid: false,
                errors: [{
                        field: 'type',
                        message: 'Type must be one of: repositories, issues, pull_requests, all',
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
            userDescription: 'Search and browse GitHub repositories, issues, and pull requests',
            modelDescription: 'Tool for searching GitHub content including repositories, issues, and pull requests. Can filter by type and repository scope.',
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
                        description: 'Keywords to search for in GitHub'
                    },
                    type: {
                        type: 'string',
                        enum: ['repositories', 'issues', 'pull_requests', 'all'],
                        description: 'Type of GitHub content to search (default: all)'
                    },
                    owner: {
                        type: 'string',
                        description: 'Repository owner to limit search scope'
                    },
                    repo: {
                        type: 'string',
                        description: 'Repository name to limit search scope (requires owner)'
                    },
                    detailed: {
                        type: 'boolean',
                        description: 'Fetch detailed information including descriptions, file changes, and workflow status (default: true for pull_requests)'
                    }
                },
                required: ['keywords'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Search for React repositories',
                    description: 'Find all repositories related to React',
                    input: { keywords: ['React'], type: 'repositories' },
                    command: '#github search React repositories'
                },
                {
                    title: 'Search for authentication issues',
                    description: 'Find issues related to authentication',
                    input: { keywords: ['authentication', 'login'], type: 'issues' },
                    command: '#github search authentication login issues'
                },
                {
                    title: 'Search pull requests in repository',
                    description: 'Find pull requests in a specific repository with detailed information',
                    input: { keywords: ['feature'], type: 'pull_requests', owner: 'facebook', repo: 'react', detailed: true },
                    command: '#github search feature pull requests in facebook/react with details'
                },
                {
                    title: 'Search for security-related pull requests',
                    description: 'Find pull requests related to security with full details',
                    input: { keywords: ['security', 'vulnerability'], type: 'pull_requests', detailed: true },
                    command: '#github search security vulnerability pull requests with details'
                }
            ],
            requiresConfig: ['github.url', 'github.token'],
            rateLimits: {
                requestsPerMinute: 60,
                requestsPerHour: 5000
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
            const config = await SimpleSettingsManager_1.SimpleSettingsManager.getGitHubConfig();
            if (!config) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ GitHub is not configured. Please run "NexaDev AI Studio: Configure NexaDev AI" to set up your connection.')
                ]);
            }
            // Initialize service if needed
            if (!this.githubService) {
                this.githubService = new GitHubService_1.GitHubService(config);
            }
            const parameters = options.input;
            const keywords = parameters.keywords.join(' ');
            const searchType = parameters.type || 'all';
            let results = '';
            let totalResults = 0;
            // Search repositories
            if (searchType === 'repositories' || searchType === 'all') {
                const repoResults = await this.searchRepositoriesWithService(keywords, parameters.owner, parameters.repo);
                if (repoResults.content) {
                    results += repoResults.content + '\n\n';
                    totalResults += repoResults.count;
                }
            }
            // Search issues
            if (searchType === 'issues' || searchType === 'all') {
                const issueResults = await this.searchIssuesWithService(keywords, parameters.owner, parameters.repo);
                if (issueResults.content) {
                    results += issueResults.content + '\n\n';
                    totalResults += issueResults.count;
                }
            }
            // Search pull requests
            if (searchType === 'pull_requests' || searchType === 'all') {
                // Default to detailed for pull_requests unless explicitly set to false
                const fetchDetailed = parameters.detailed !== false && (searchType === 'pull_requests' || parameters.detailed === true);
                const prResults = await this.searchPullRequestsWithService(keywords, parameters.owner, parameters.repo, fetchDetailed);
                if (prResults.content) {
                    results += prResults.content + '\n\n';
                    totalResults += prResults.count;
                }
            }
            const duration = Date.now() - startTime;
            if (!results.trim()) {
                ToolHelpers_1.ToolHelpers.logToolExecution(this.id, parameters, 'No results found', duration);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(ToolHelpers_1.ToolHelpers.createNoResultsMessage(keywords, 'GitHub'))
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
                new vscode.LanguageModelTextPart(`❌ GitHub tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async searchRepositoriesWithService(keywords, owner, repo) {
        try {
            let query = keywords;
            if (owner && repo) {
                query = `${keywords} repo:${owner}/${repo}`;
            }
            else if (owner) {
                query = `${keywords} user:${owner}`;
            }
            const result = await this.githubService.searchRepositories(query, { per_page: 10, sort: 'updated', order: 'desc' });
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                // Handle access/permission errors gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') ||
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return {
                        content: `⚠️ Some repositories may be hidden due to access permissions. Available results shown below.\n\n`,
                        count: 0
                    };
                }
                return { content: null, count: 0 };
            }
            const repositories = result.data.items;
            if (!repositories || repositories.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 📁 Repositories matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            for (const repository of repositories) {
                const repoName = ToolHelpers_1.ToolHelpers.escapeMarkdown(repository.name);
                const fullName = ToolHelpers_1.ToolHelpers.escapeMarkdown(repository.full_name);
                resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(repoName, repository.html_url)}** (${fullName})\n`;
                if (repository.description) {
                    const truncatedDesc = ToolHelpers_1.ToolHelpers.truncateText(repository.description, 100);
                    resultContent += `Description: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
                }
                if (repository.language) {
                    resultContent += `Language: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(repository.language)} | `;
                }
                resultContent += `Stars: ${repository.stargazers_count || 0} | `;
                resultContent += `Forks: ${repository.forks_count || 0} | `;
                resultContent += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(repository.updated_at)}\n`;
                if (repository.topics && repository.topics.length > 0) {
                    const topics = repository.topics.slice(0, 5).map(topic => ToolHelpers_1.ToolHelpers.escapeMarkdown(topic)).join(', ');
                    resultContent += `Topics: ${topics}\n`;
                }
                resultContent += '\n';
            }
            return { content: resultContent, count: repositories.length };
        }
        catch (error) {
            // Handle network or other general errors gracefully
            return {
                content: `⚠️ Could not access GitHub repositories. This might be due to network issues or server unavailability.\n\n`,
                count: 0
            };
        }
    }
    async searchIssuesWithService(keywords, owner, repo) {
        try {
            let query = `${keywords} is:issue`;
            if (owner && repo) {
                query = `${keywords} is:issue repo:${owner}/${repo}`;
            }
            else if (owner) {
                query = `${keywords} is:issue user:${owner}`;
            }
            const result = await this.githubService.searchIssues(query, { per_page: 10, sort: 'updated', order: 'desc' });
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
            const issues = result.data.items;
            if (!issues || issues.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 🐛 Issues matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            for (const issue of issues) {
                const title = ToolHelpers_1.ToolHelpers.truncateText(issue.title, 80);
                resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(`#${issue.number}: ${title}`, issue.html_url)}**\n`;
                // Extract repository name from repository_url
                const repoMatch = issue.repository_url.match(/\/repos\/(.+)$/);
                const repoName = repoMatch ? repoMatch[1] : 'Unknown';
                resultContent += `Repository: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(repoName)} | `;
                resultContent += `State: ${issue.state} | `;
                resultContent += `Author: ${issue.user?.login || 'Unknown'} | `;
                resultContent += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated_at)}\n`;
                if (issue.labels && issue.labels.length > 0) {
                    const labels = issue.labels.slice(0, 5).map(label => ToolHelpers_1.ToolHelpers.escapeMarkdown(label.name)).join(', ');
                    resultContent += `Labels: ${labels}\n`;
                }
                if (issue.comments > 0) {
                    resultContent += `Comments: ${issue.comments}\n`;
                }
                resultContent += '\n';
            }
            return { content: resultContent, count: issues.length };
        }
        catch (error) {
            // Handle network or other general errors gracefully
            return {
                content: `⚠️ Could not access GitHub issues. This might be due to network issues or server unavailability.\n\n`,
                count: 0
            };
        }
    }
    async searchPullRequestsWithService(keywords, owner, repo, fetchDetailed = true) {
        try {
            let query = `${keywords} is:pr`;
            if (owner && repo) {
                query = `${keywords} is:pr repo:${owner}/${repo}`;
            }
            else if (owner) {
                query = `${keywords} is:pr user:${owner}`;
            }
            const result = await this.githubService.searchPullRequests(query, { per_page: 10, sort: 'updated', order: 'desc' });
            if (!result.success) {
                const errorMessage = result.error?.message || 'Unknown error';
                // Handle access/permission errors gracefully
                if (errorMessage.includes('permission') || errorMessage.includes('access') ||
                    errorMessage.includes('forbidden') || errorMessage.includes('unauthorized') ||
                    result.error?.status === 403 || result.error?.status === 401) {
                    return {
                        content: `⚠️ Some pull requests may be hidden due to access permissions. Available results shown below.\n\n`,
                        count: 0
                    };
                }
                return { content: null, count: 0 };
            }
            const pullRequests = result.data.items;
            if (!pullRequests || pullRequests.length === 0) {
                return { content: null, count: 0 };
            }
            let resultContent = `## 🔄 Pull Requests matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}":\n\n`;
            let processedCount = 0;
            let skippedCount = 0;
            for (const pr of pullRequests) {
                try {
                    let prData = pr; // Start with basic data
                    // Fetch detailed information if requested
                    if (fetchDetailed && pr.pull_request) {
                        // Extract owner and repo from the URL
                        const urlMatch = pr.html_url.match(/github\.com\/([^\/]+)\/([^\/]+)\/pull\/(\d+)/);
                        if (urlMatch) {
                            const [, prOwner, prRepo, prNumber] = urlMatch;
                            const detailedResult = await this.githubService.getPullRequestWithDetails(prOwner, prRepo, parseInt(prNumber));
                            if (detailedResult.success) {
                                prData = { ...prData, ...detailedResult.data.pullRequest };
                                // Add files and workflow info if available
                                if (detailedResult.data.files) {
                                    prData.files = detailedResult.data.files;
                                }
                                if (detailedResult.data.workflowRuns && detailedResult.data.workflowRuns.length > 0) {
                                    prData.workflowRuns = detailedResult.data.workflowRuns;
                                }
                            }
                            else {
                                // If detailed fetch fails, continue with basic data but log it
                                console.log(`Could not fetch detailed info for PR #${prNumber}, using basic data`);
                            }
                        }
                    }
                    const title = ToolHelpers_1.ToolHelpers.truncateText(prData.title, 80);
                    resultContent += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(`#${prData.number}: ${title}`, prData.html_url)}**\n`;
                    // Extract repository name from repository_url or html_url
                    let repoName = 'Unknown';
                    if (prData.repository_url) {
                        const repoMatch = prData.repository_url.match(/\/repos\/(.+)$/);
                        repoName = repoMatch ? repoMatch[1] : 'Unknown';
                    }
                    else if (prData.html_url) {
                        const urlMatch = prData.html_url.match(/github\.com\/([^\/]+\/[^\/]+)\/pull/);
                        repoName = urlMatch ? urlMatch[1] : 'Unknown';
                    }
                    resultContent += `Repository: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(repoName)} | `;
                    resultContent += `State: ${prData.state} | `;
                    resultContent += `Author: ${prData.user?.login || 'Unknown'} | `;
                    resultContent += `Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(prData.updated_at)}\n`;
                    // Add branch information if available
                    if (prData.head && prData.base) {
                        resultContent += `${ToolHelpers_1.ToolHelpers.escapeMarkdown(prData.head.ref)} → ${ToolHelpers_1.ToolHelpers.escapeMarkdown(prData.base.ref)}\n`;
                    }
                    // Add detailed information if available and requested
                    if (fetchDetailed && prData.body && prData.body.trim()) {
                        const truncatedDesc = ToolHelpers_1.ToolHelpers.truncateText(prData.body, 200);
                        resultContent += `**Description:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
                    }
                    // Add changes summary if available
                    if (fetchDetailed && prData.changed_files !== undefined) {
                        resultContent += `**Changes:** ${prData.changed_files} changed files`;
                        if (prData.additions && prData.deletions) {
                            resultContent += ` (+${prData.additions} -${prData.deletions})`;
                        }
                        resultContent += '\n';
                    }
                    // Add merge status if available
                    if (fetchDetailed && prData.mergeable_state) {
                        resultContent += `**Merge Status:** ${prData.mergeable_state}\n`;
                    }
                    // Add workflow status if available
                    if (fetchDetailed && prData.workflowRuns && prData.workflowRuns.length > 0) {
                        const latestRun = prData.workflowRuns[0];
                        resultContent += `**Workflow:** ${latestRun.status}`;
                        if (latestRun.conclusion) {
                            resultContent += ` (${latestRun.conclusion})`;
                        }
                        resultContent += '\n';
                    }
                    if (prData.labels && prData.labels.length > 0) {
                        const labels = prData.labels.slice(0, 5).map((label) => ToolHelpers_1.ToolHelpers.escapeMarkdown(label.name)).join(', ');
                        resultContent += `**Labels:** ${labels}\n`;
                    }
                    // Add file changes summary if detailed info was requested
                    if (fetchDetailed && prData.files && prData.files.length > 0) {
                        resultContent += `**Files Changed:** `;
                        const fileList = prData.files.slice(0, 5).map((file) => {
                            return ToolHelpers_1.ToolHelpers.escapeMarkdown(file.filename || file.name);
                        }).join(', ');
                        resultContent += fileList;
                        if (prData.files.length > 5) {
                            resultContent += ` and ${prData.files.length - 5} more...`;
                        }
                        resultContent += '\n';
                    }
                    if (prData.comments > 0) {
                        resultContent += `**Comments:** ${prData.comments}\n`;
                    }
                    resultContent += '\n';
                    processedCount++;
                }
                catch (error) {
                    // Skip individual PRs that fail due to permissions or other errors
                    skippedCount++;
                    console.log(`Skipped PR #${pr.number} due to access error: ${error instanceof Error ? error.message : String(error)}`);
                }
            }
            // Add informative message if some PRs were skipped due to access issues
            if (skippedCount > 0) {
                resultContent += `\n⚠️ ${skippedCount} pull request${skippedCount === 1 ? '' : 's'} skipped due to access permissions.\n`;
            }
            if (processedCount === 0 && skippedCount > 0) {
                return {
                    content: `⚠️ Found pull requests matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(keywords)}" but cannot access them due to permissions. Please check your GitHub access rights.\n\n`,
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
                    content: `⚠️ Could not access GitHub pull requests. This might be due to network issues or server unavailability.\n\n`,
                    count: 0
                };
            }
            return { content: null, count: 0 };
        }
    }
}
exports.GitHubTool = GitHubTool;
//# sourceMappingURL=GitHubTool.js.map