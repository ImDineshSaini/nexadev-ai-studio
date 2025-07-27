import { BaseApiService, ApiResult } from '../base/BaseApiService';
import { ServiceHealth } from '../base/ApiTypes';
import { CopilotConfig } from '../../types/ConfigTypes';
import { CopilotCompletionRequest, CopilotCompletionResponse, CopilotChatRequest, CopilotChatResponse, CopilotExplanationRequest, CopilotExplanationResponse, CopilotReviewRequest, CopilotReviewResponse } from './CopilotTypes';
export declare class CopilotService extends BaseApiService {
    private tokenUsage;
    private copilotConfig;
    constructor(config: CopilotConfig);
    getServiceName(): string;
    testConnection(): Promise<ApiResult<ServiceHealth>>;
    getCodeCompletion(request: CopilotCompletionRequest): Promise<ApiResult<CopilotCompletionResponse>>;
    getChatResponse(request: CopilotChatRequest): Promise<ApiResult<CopilotChatResponse>>;
    explainCode(request: CopilotExplanationRequest): Promise<ApiResult<CopilotExplanationResponse>>;
    reviewCode(request: CopilotReviewRequest): Promise<ApiResult<CopilotReviewResponse>>;
    getTokenUsage(): {
        input: number;
        output: number;
        total: number;
    };
    resetTokenUsage(): void;
    private updateTokenUsage;
    private calculateExplanationConfidence;
    private parseCodeReview;
}
//# sourceMappingURL=CopilotService.d.ts.map