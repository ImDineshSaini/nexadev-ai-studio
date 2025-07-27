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
exports.CopilotAssistantTool = void 0;
const vscode = __importStar(require("vscode"));
const ToolHelpers_1 = require("../utils/ToolHelpers");
const SettingsManager_1 = require("../../settings/SettingsManager");
const CopilotService_1 = require("../../services/copilot/CopilotService");
const ChatTokenDetector_1 = require("../../security/ChatTokenDetector");
class CopilotAssistantTool {
    id = 'copilot';
    displayName = 'GitHub Copilot';
    description = 'AI-powered code completion, explanation, review, and chat assistance';
    tags = ['ai', 'copilot', 'code-generation', 'assistance'];
    copilotService;
    async initialize() {
        const config = SettingsManager_1.SettingsManager.getCopilotConfig();
        if (config && config.enabled) {
            this.copilotService = new CopilotService_1.CopilotService(config);
        }
    }
    dispose() {
        this.copilotService = undefined;
    }
    validateInput(input) {
        if (!input.action) {
            return {
                isValid: false,
                errors: [{
                        field: 'action',
                        message: 'Action is required (complete, explain, review, chat, or usage)',
                        code: 'MISSING_ACTION',
                        severity: 'error'
                    }]
            };
        }
        if (['complete', 'explain', 'review'].includes(input.action) && !input.code) {
            return {
                isValid: false,
                errors: [{
                        field: 'code',
                        message: `Code is required for action "${input.action}"`,
                        code: 'MISSING_CODE',
                        severity: 'error'
                    }]
            };
        }
        if (input.action === 'chat' && !input.message) {
            return {
                isValid: false,
                errors: [{
                        field: 'message',
                        message: 'Message is required for chat action',
                        code: 'MISSING_MESSAGE',
                        severity: 'error'
                    }]
            };
        }
        if (input.maxTokens && (input.maxTokens < 1 || input.maxTokens > 4000)) {
            return {
                isValid: false,
                errors: [{
                        field: 'maxTokens',
                        message: 'maxTokens must be between 1 and 4000',
                        code: 'INVALID_MAX_TOKENS',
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
            userDescription: 'AI assistance for code completion, explanation, review, and general programming questions',
            modelDescription: 'Tool for GitHub Copilot AI assistance: code completion, code explanation, code review, chat assistance, and token usage tracking. Optimized for efficient token usage.',
            tags: this.tags,
            category: 'ai-assistance',
            version: '1.0.0',
            author: 'NexaDev AI Studio',
            capabilities: {
                search: false,
                create: true,
                update: false,
                delete: false,
                export: false,
                realtime: true
            },
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['complete', 'explain', 'review', 'chat', 'usage'],
                        description: 'Action: complete (code completion), explain (code explanation), review (code review), chat (general assistance), usage (token usage stats)'
                    },
                    code: {
                        type: 'string',
                        description: 'Code to process (for complete, explain, review actions)'
                    },
                    message: {
                        type: 'string',
                        description: 'Message for chat assistance (for chat action)'
                    },
                    language: {
                        type: 'string',
                        description: 'Programming language (e.g., javascript, python, java)'
                    },
                    maxTokens: {
                        type: 'number',
                        description: 'Maximum tokens to use (1-4000, default varies by action)'
                    },
                    temperature: {
                        type: 'number',
                        description: 'Creativity level 0.0-1.0 (default varies by action)'
                    }
                },
                required: ['action'],
                additionalProperties: false
            },
            examples: [
                {
                    title: 'Code completion',
                    description: 'Get AI-powered code suggestions',
                    input: { action: 'complete', code: 'function fibonacci(n) {', language: 'javascript' },
                    command: '#copilot complete "function fibonacci(n) {" javascript'
                },
                {
                    title: 'Code explanation',
                    description: 'Get detailed explanation of code',
                    input: { action: 'explain', code: 'const result = arr.reduce((acc, item) => acc + item, 0);', language: 'javascript' },
                    command: '#copilot explain code'
                },
                {
                    title: 'Code review',
                    description: 'Get comprehensive code review',
                    input: { action: 'review', code: 'function unsafe() { eval(userInput); }', language: 'javascript' },
                    command: '#copilot review code'
                },
                {
                    title: 'Chat assistance',
                    description: 'Ask programming questions',
                    input: { action: 'chat', message: 'How do I implement authentication in Express.js?' },
                    command: '#copilot chat "How do I implement authentication?"'
                }
            ],
            requiresConfig: ['copilot.apiKey', 'copilot.enabled'],
            rateLimits: {
                requestsPerMinute: 20,
                requestsPerHour: 500
            }
        };
    }
    async invoke(options) {
        const startTime = Date.now();
        try {
            const inputText = JSON.stringify(options.input);
            const detectedTokens = ChatTokenDetector_1.ChatTokenDetector.scanForTokens(inputText);
            if (detectedTokens.length > 0) {
                const securityWarning = ChatTokenDetector_1.ChatTokenDetector.generateSecurityWarning(detectedTokens);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(securityWarning)
                ]);
            }
            const config = SettingsManager_1.SettingsManager.getCopilotConfig();
            if (!config || !config.enabled) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('⚠️ GitHub Copilot is not configured or disabled. Please configure your API key and enable the service in settings.')
                ]);
            }
            if (!this.copilotService) {
                this.copilotService = new CopilotService_1.CopilotService(config);
            }
            const parameters = options.input;
            switch (parameters.action) {
                case 'complete':
                    return await this.getCodeCompletion(parameters.code, parameters.language, parameters.maxTokens, parameters.temperature, startTime);
                case 'explain':
                    return await this.explainCode(parameters.code, parameters.language, parameters.maxTokens, startTime);
                case 'review':
                    return await this.reviewCode(parameters.code, parameters.language, parameters.maxTokens, startTime);
                case 'chat':
                    return await this.chatAssistance(parameters.message, parameters.maxTokens, parameters.temperature, startTime);
                case 'usage':
                    return await this.getTokenUsage(startTime);
                default:
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart('❌ Invalid action. Use: complete, explain, review, chat, or usage')
                    ]);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, options.input, `Error: ${errorMessage}`, Date.now() - startTime);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`❌ Copilot tool execution failed: ${errorMessage}`)
            ]);
        }
    }
    async getCodeCompletion(code, language, maxTokens, temperature, startTime) {
        try {
            const result = await this.copilotService.getCodeCompletion({
                code,
                language,
                maxTokens: maxTokens || 500,
                temperature: temperature ?? 0.2
            });
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Code completion failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatCodeCompletion(result.data, code, language);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'complete' }, `Generated ${result.data.completions.length} completions`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Code completion failed: ${errorMessage}`)
            ]);
        }
    }
    async explainCode(code, language, maxTokens, startTime) {
        try {
            const result = await this.copilotService.explainCode({
                code,
                language,
                maxTokens: maxTokens || 800
            });
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Code explanation failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatCodeExplanation(result.data, code, language);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'explain' }, `Explained code (${result.data.tokensUsed} tokens)`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Code explanation failed: ${errorMessage}`)
            ]);
        }
    }
    async reviewCode(code, language, maxTokens, startTime) {
        try {
            const result = await this.copilotService.reviewCode({
                code,
                language,
                maxTokens: maxTokens || 1200
            });
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Code review failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatCodeReview(result.data, code, language);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'review' }, `Reviewed code (score: ${result.data.overallScore}/10)`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Code review failed: ${errorMessage}`)
            ]);
        }
    }
    async chatAssistance(message, maxTokens, temperature, startTime) {
        try {
            const result = await this.copilotService.getChatResponse({
                messages: [
                    { role: 'user', content: message }
                ],
                maxTokens: maxTokens || 1000,
                temperature: temperature ?? 0.7
            });
            if (!result.success) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`❌ Chat assistance failed: ${result.error?.message || 'Unknown error'}`)
                ]);
            }
            const formattedResult = this.formatChatResponse(result.data, message);
            const duration = Date.now() - (startTime || Date.now());
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'chat' }, `Chat response (${result.data.tokensUsed} tokens)`, duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Chat assistance failed: ${errorMessage}`)
            ]);
        }
    }
    async getTokenUsage(startTime) {
        try {
            const usage = this.copilotService.getTokenUsage();
            const formattedResult = this.formatTokenUsage(usage);
            const duration = Date.now() - startTime;
            ToolHelpers_1.ToolHelpers.logToolExecution(this.id, { action: 'usage' }, 'Token usage retrieved', duration);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(formattedResult)
            ]);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`⚠️ Failed to get token usage: ${errorMessage}`)
            ]);
        }
    }
    formatCodeCompletion(completion, originalCode, language) {
        let output = `**Code Completion** ${language ? `(${language})` : ''}\n\n`;
        output += `**Original:**\n\`\`\`${language || ''}\n${originalCode}\n\`\`\`\n\n`;
        if (completion.completions.length === 0) {
            output += 'No completions generated.';
        }
        else {
            output += `**Suggestions** (${completion.completions.length}):\n\n`;
            completion.completions.forEach((comp, index) => {
                const confidence = Math.round(comp.confidence * 100);
                output += `**${index + 1}.** (${confidence}% confidence)\n\`\`\`${language || ''}\n${originalCode}${comp.text}\n\`\`\`\n\n`;
            });
        }
        output += `**Tokens used:** ${completion.tokensUsed}`;
        return output;
    }
    formatCodeExplanation(explanation, originalCode, language) {
        const confidence = Math.round(explanation.confidence * 100);
        let output = `**Code Explanation** ${language ? `(${language})` : ''} - ${confidence}% confidence\n\n`;
        output += `**Code:**\n\`\`\`${language || ''}\n${originalCode}\n\`\`\`\n\n`;
        output += `**Explanation:**\n${explanation.explanation}\n\n`;
        output += `**Tokens used:** ${explanation.tokensUsed}`;
        return output;
    }
    formatCodeReview(review, originalCode, language) {
        let output = `**Code Review** ${language ? `(${language})` : ''}\n\n`;
        output += `**Overall Score:** ${review.overallScore}/10\n\n`;
        output += `**Summary:** ${review.summary}\n\n`;
        if (review.issues.length > 0) {
            output += `**Issues Found:**\n`;
            review.issues.forEach((issue, index) => {
                const emoji = issue.severity === 'high' ? '🔴' : issue.severity === 'medium' ? '🟡' : '🟢';
                output += `${emoji} **${issue.severity.toUpperCase()}:** ${issue.description}\n`;
            });
            output += '\n';
        }
        if (review.suggestions.length > 0) {
            output += `**Suggestions:**\n`;
            review.suggestions.forEach((suggestion) => {
                output += `💡 ${suggestion}\n`;
            });
            output += '\n';
        }
        output += `**Tokens used:** ${review.tokensUsed}`;
        return output;
    }
    formatChatResponse(response, originalMessage) {
        let output = `**Chat Response**\n\n`;
        output += `**Your question:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(originalMessage)}\n\n`;
        output += `**Response:**\n${response.message}\n\n`;
        output += `**Tokens used:** ${response.tokensUsed}`;
        return output;
    }
    formatTokenUsage(usage) {
        let output = `**Token Usage Statistics**\n\n`;
        output += `**Input tokens:** ${usage.input.toLocaleString()}\n`;
        output += `**Output tokens:** ${usage.output.toLocaleString()}\n`;
        output += `**Total tokens:** ${usage.total.toLocaleString()}\n\n`;
        if (usage.total > 0) {
            const inputPercentage = Math.round((usage.input / usage.total) * 100);
            const outputPercentage = Math.round((usage.output / usage.total) * 100);
            output += `**Distribution:** ${inputPercentage}% input, ${outputPercentage}% output\n`;
        }
        return output;
    }
}
exports.CopilotAssistantTool = CopilotAssistantTool;
//# sourceMappingURL=CopilotTool.js.map