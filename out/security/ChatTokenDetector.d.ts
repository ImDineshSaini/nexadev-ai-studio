/**
 * Lightweight token detector for chat inputs
 * Protects users from accidentally pasting credentials in chat prompts
 */
export interface DetectedChatToken {
    type: string;
    maskedToken: string;
    recommendation: string;
    riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM';
}
export declare class ChatTokenDetector {
    private static readonly CHAT_TOKEN_PATTERNS;
    /**
     * Scan text for potential tokens and return warnings
     */
    static scanForTokens(text: string): DetectedChatToken[];
    /**
     * Generate security warning message for detected tokens
     */
    static generateSecurityWarning(detectedTokens: DetectedChatToken[]): string;
    /**
     * Mask token for display (show first 4 and last 4 characters)
     */
    private static maskToken;
    /**
     * Quick check if text contains any potential tokens
     */
    static hasTokens(text: string): boolean;
    /**
     * Get safe example for documentation
     */
    static getSafeExample(service: string): string;
}
//# sourceMappingURL=ChatTokenDetector.d.ts.map