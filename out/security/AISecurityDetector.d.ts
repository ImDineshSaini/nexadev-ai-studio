import * as vscode from 'vscode';
import { RiskLevel } from './AuditLogger';
export interface TokenPattern {
    name: string;
    pattern: RegExp;
    description: string;
    riskLevel: RiskLevel;
    recommendation: string;
}
export interface DetectedToken {
    id: string;
    type: string;
    content: string;
    location: {
        document: string;
        line: number;
        column: number;
    };
    detectedAt: Date;
    riskLevel: RiskLevel;
    confidence: number;
    recommendation: string;
    hasBeenReported: boolean;
}
export declare class AISecurityDetector {
    private static readonly TOKEN_PATTERNS;
    private static _context;
    private static _detectedTokens;
    private static _isMonitoring;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Start token detection monitoring
     */
    private static startTokenDetection;
    /**
     * Analyze text for potential tokens
     */
    private static analyzeTextForTokens;
    /**
     * Scan entire document for tokens
     */
    private static scanDocumentForTokens;
    /**
     * Handle detected tokens
     */
    private static handleDetectedTokens;
    /**
     * Show token warning to user
     */
    private static showTokenWarning;
    /**
     * Show detailed token information
     */
    private static showTokenDetails;
    /**
     * Show token change guidance
     */
    private static showTokenChangeGuidance;
    /**
     * Create security incident for detected token
     */
    private static createSecurityIncident;
    /**
     * Get token change guidance
     */
    private static getTokenChangeGuidance;
    /**
     * Calculate detection confidence
     */
    private static calculateConfidence;
    /**
     * Mask token for display
     */
    private static maskToken;
    /**
     * Get risk level color for display
     */
    private static getRiskColor;
    /**
     * Get all detected tokens
     */
    static getDetectedTokens(): DetectedToken[];
    /**
     * Get detection statistics
     */
    static getDetectionStatistics(): {
        totalDetected: number;
        criticalTokens: number;
        highRiskTokens: number;
        tokensToday: number;
        mostCommonType: string;
    };
    /**
     * Clear detected tokens (for testing/reset)
     */
    static clearDetectedTokens(): void;
    /**
     * Cleanup resources
     */
    static dispose(): void;
}
//# sourceMappingURL=AISecurityDetector.d.ts.map