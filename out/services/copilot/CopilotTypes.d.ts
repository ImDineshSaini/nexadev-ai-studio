export interface CopilotCompletionRequest {
    code: string;
    language?: string;
    maxTokens?: number;
    temperature?: number;
    suffix?: string;
    stopSequences?: string[];
}
export interface CopilotCompletionResponse {
    completions: Array<{
        text: string;
        confidence: number;
    }>;
    tokensUsed: number;
    model: string;
}
export interface CopilotChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export interface CopilotChatRequest {
    messages: CopilotChatMessage[];
    maxTokens?: number;
    temperature?: number;
}
export interface CopilotChatResponse {
    message: string;
    tokensUsed: number;
    model: string;
    finishReason: string;
}
export interface CopilotExplanationRequest {
    code: string;
    language?: string;
    maxTokens?: number;
}
export interface CopilotExplanationResponse {
    explanation: string;
    language?: string;
    tokensUsed: number;
    confidence: number;
}
export interface CopilotReviewRequest {
    code: string;
    language?: string;
    maxTokens?: number;
}
export interface CopilotReviewResponse {
    overallScore: number;
    summary: string;
    issues: Array<{
        severity: 'low' | 'medium' | 'high';
        description: string;
        line?: number;
    }>;
    suggestions: string[];
    tokensUsed: number;
    language?: string;
}
//# sourceMappingURL=CopilotTypes.d.ts.map