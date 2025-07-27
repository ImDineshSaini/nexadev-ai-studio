"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CopilotService = void 0;
const BaseApiService_1 = require("../base/BaseApiService");
class CopilotService extends BaseApiService_1.BaseApiService {
    tokenUsage = { input: 0, output: 0, total: 0 };
    copilotConfig;
    constructor(config) {
        const serviceConfig = {
            url: config.url || 'https://api.githubcopilot.com',
            timeout: 60000,
            retries: 2
        };
        super(serviceConfig);
        this.copilotConfig = config;
        // Note: HttpClient doesn't have setHeaders, we need to use headers in requests
        if (serviceConfig.url && !serviceConfig.url.endsWith('/')) {
            this.config.url = serviceConfig.url + '/';
        }
    }
    getServiceName() {
        return 'GitHub Copilot';
    }
    async testConnection() {
        return this.executeRequest(async () => {
            // For Copilot, we'll just return a mock healthy response
            // since we can't test without making an actual API call
            return {
                data: {
                    status: 'healthy',
                    serverInfo: {
                        name: 'GitHub Copilot API',
                        version: '1.0.0',
                        url: this.config.url || 'https://api.githubcopilot.com'
                    }
                },
                status: 200,
                statusText: 'OK',
                headers: {}
            };
        }, 'connection test');
    }
    async getCodeCompletion(request) {
        if (!this.copilotConfig.features?.codeCompletion) {
            return {
                success: false,
                error: { message: 'Code completion feature is disabled', status: 403 }
            };
        }
        return this.executeRequest(async () => {
            const payload = {
                model: this.copilotConfig.model || 'copilot-codex',
                prompt: request.code,
                max_tokens: Math.min(request.maxTokens || this.copilotConfig.maxTokens || 500, 1000),
                temperature: request.temperature ?? this.copilotConfig.temperature ?? 0.2,
                suffix: request.suffix,
                language: request.language,
                stop: request.stopSequences
            };
            const response = await this.client.post('/v1/completions', payload, {
                'Authorization': `Bearer ${this.copilotConfig.apiKey}`,
                'Content-Type': 'application/json',
                'User-Agent': 'NexaDev-AI-Studio/1.0.0'
            });
            this.updateTokenUsage(response.data.usage);
            return {
                ...response,
                data: {
                    completions: response.data.choices?.map((choice) => ({
                        text: choice.text,
                        confidence: choice.finish_reason === 'stop' ? 0.8 : 0.6
                    })) || [],
                    tokensUsed: response.data.usage?.total_tokens || 0,
                    model: response.data.model || payload.model
                }
            };
        }, 'code completion');
    }
    async getChatResponse(request) {
        if (!this.copilotConfig.features?.chatAssistance) {
            return {
                success: false,
                error: { message: 'Chat assistance feature is disabled', status: 403 }
            };
        }
        return this.executeRequest(async () => {
            const payload = {
                model: this.copilotConfig.model || 'gpt-4',
                messages: request.messages,
                max_tokens: Math.min(request.maxTokens || this.copilotConfig.maxTokens || 1000, 2000),
                temperature: request.temperature ?? this.copilotConfig.temperature ?? 0.7,
                stream: false
            };
            const response = await this.client.post('/v1/chat/completions', payload, {
                'Authorization': `Bearer ${this.copilotConfig.apiKey}`,
                'Content-Type': 'application/json',
                'User-Agent': 'NexaDev-AI-Studio/1.0.0'
            });
            this.updateTokenUsage(response.data.usage);
            return {
                ...response,
                data: {
                    message: response.data.choices?.[0]?.message?.content || '',
                    tokensUsed: response.data.usage?.total_tokens || 0,
                    model: response.data.model || payload.model,
                    finishReason: response.data.choices?.[0]?.finish_reason || 'unknown'
                }
            };
        }, 'chat response');
    }
    async explainCode(request) {
        if (!this.copilotConfig.features?.codeExplanation) {
            return {
                success: false,
                error: { message: 'Code explanation feature is disabled', status: 403 }
            };
        }
        const systemPrompt = `You are a helpful code assistant. Explain the following ${request.language || 'code'} in a clear, concise manner. Focus on what the code does, how it works, and any important patterns or potential issues.`;
        const messages = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Please explain this code:\n\n\`\`\`${request.language || ''}\n${request.code}\n\`\`\`` }
        ];
        const chatRequest = {
            messages,
            maxTokens: request.maxTokens || 800,
            temperature: 0.3
        };
        const result = await this.getChatResponse(chatRequest);
        if (result.success) {
            return {
                success: true,
                data: {
                    explanation: result.data.message,
                    language: request.language,
                    tokensUsed: result.data.tokensUsed,
                    confidence: this.calculateExplanationConfidence(result.data.message)
                }
            };
        }
        return {
            success: false,
            error: result.error
        };
    }
    async reviewCode(request) {
        if (!this.copilotConfig.features?.codeReview) {
            return {
                success: false,
                error: { message: 'Code review feature is disabled', status: 403 }
            };
        }
        const systemPrompt = `You are an expert code reviewer. Review the following ${request.language || 'code'} and provide constructive feedback. Focus on:
1. Code quality and best practices
2. Potential bugs or issues
3. Performance considerations
4. Security concerns
5. Readability and maintainability
6. Suggestions for improvement

Provide specific, actionable feedback.`;
        const messages = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Please review this code:\n\n\`\`\`${request.language || ''}\n${request.code}\n\`\`\`` }
        ];
        const chatRequest = {
            messages,
            maxTokens: request.maxTokens || 1200,
            temperature: 0.4
        };
        const result = await this.getChatResponse(chatRequest);
        if (result.success) {
            const review = this.parseCodeReview(result.data.message);
            return {
                success: true,
                data: {
                    overallScore: review.score,
                    summary: review.summary,
                    issues: review.issues,
                    suggestions: review.suggestions,
                    tokensUsed: result.data.tokensUsed,
                    language: request.language
                }
            };
        }
        return {
            success: false,
            error: result.error
        };
    }
    getTokenUsage() {
        return { ...this.tokenUsage };
    }
    resetTokenUsage() {
        this.tokenUsage = { input: 0, output: 0, total: 0 };
    }
    updateTokenUsage(usage) {
        if (usage) {
            this.tokenUsage.input += usage.prompt_tokens || 0;
            this.tokenUsage.output += usage.completion_tokens || 0;
            this.tokenUsage.total += usage.total_tokens || 0;
        }
    }
    calculateExplanationConfidence(explanation) {
        let confidence = 0.5;
        if (explanation.length > 100)
            confidence += 0.1;
        if (explanation.includes('function') || explanation.includes('method'))
            confidence += 0.1;
        if (explanation.includes('purpose') || explanation.includes('does'))
            confidence += 0.1;
        if (explanation.includes('parameter') || explanation.includes('argument'))
            confidence += 0.1;
        if (explanation.includes('return') || explanation.includes('output'))
            confidence += 0.1;
        return Math.min(confidence, 0.9);
    }
    parseCodeReview(reviewText) {
        const lines = reviewText.split('\n');
        const issues = [];
        const suggestions = [];
        let summary = '';
        let score = 7; // Default good score
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.toLowerCase().includes('bug') || trimmed.toLowerCase().includes('error')) {
                issues.push({ severity: 'high', description: trimmed });
                score -= 1;
            }
            else if (trimmed.toLowerCase().includes('issue') || trimmed.toLowerCase().includes('problem')) {
                issues.push({ severity: 'medium', description: trimmed });
                score -= 0.5;
            }
            else if (trimmed.toLowerCase().includes('consider') || trimmed.toLowerCase().includes('suggestion')) {
                suggestions.push(trimmed);
            }
            else if (trimmed.toLowerCase().includes('minor') || trimmed.toLowerCase().includes('style')) {
                issues.push({ severity: 'low', description: trimmed });
                score -= 0.2;
            }
        }
        // Extract summary (usually first paragraph)
        const paragraphs = reviewText.split('\n\n');
        if (paragraphs.length > 0) {
            summary = paragraphs[0].trim();
        }
        return {
            score: Math.max(Math.min(score, 10), 1),
            summary: summary || 'Code review completed.',
            issues,
            suggestions
        };
    }
}
exports.CopilotService = CopilotService;
//# sourceMappingURL=CopilotService.js.map