import * as vscode from 'vscode';
import { AuditLogger, AuditEventType, RiskLevel } from './AuditLogger';
import { IncidentResponseManager } from './IncidentResponseManager';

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
    confidence: number; // 0-100
    recommendation: string;
    hasBeenReported: boolean;
}

export class AISecurityDetector {
    private static readonly TOKEN_PATTERNS: TokenPattern[] = [
        // GitHub tokens
        {
            name: 'GitHub Personal Access Token',
            pattern: /ghp_[a-zA-Z0-9]{36}/g,
            description: 'GitHub Personal Access Token detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'Immediately revoke this token from GitHub Settings > Developer settings > Personal access tokens and generate a new one'
        },
        {
            name: 'GitHub OAuth Token',
            pattern: /gho_[a-zA-Z0-9]{36}/g,
            description: 'GitHub OAuth Token detected',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'Revoke this OAuth token and regenerate it from your GitHub OAuth application settings'
        },
        {
            name: 'GitHub App Token',
            pattern: /ghs_[a-zA-Z0-9]{36}/g,
            description: 'GitHub App Token detected',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'Revoke this GitHub App token and generate a new one from your GitHub App settings'
        },
        
        // GitLab tokens
        {
            name: 'GitLab Personal Access Token',
            pattern: /glpat-[a-zA-Z0-9_\-]{20}/g,
            description: 'GitLab Personal Access Token detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'Immediately revoke this token from GitLab Settings > Access Tokens and create a new one'
        },
        {
            name: 'GitLab Deploy Token',
            pattern: /gldt-[a-zA-Z0-9_\-]{20}/g,
            description: 'GitLab Deploy Token detected',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'Revoke this deploy token from your GitLab project settings and generate a new one'
        },
        
        // Atlassian tokens
        {
            name: 'Atlassian API Token',
            pattern: /ATATT[a-zA-Z0-9+\/=]{60,}/g,
            description: 'Atlassian API Token detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'Revoke this token from Atlassian Account Settings > Security > API tokens and create a new one'
        },
        
        // AWS tokens
        {
            name: 'AWS Access Key',
            pattern: /AKIA[0-9A-Z]{16}/g,
            description: 'AWS Access Key ID detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'URGENT: Immediately disable this AWS access key from IAM console and create a new one. Check CloudTrail for unauthorized usage'
        },
        {
            name: 'AWS Secret Key',
            pattern: /[a-zA-Z0-9+\/]{40}/g,
            description: 'Potential AWS Secret Access Key detected',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'If this is an AWS secret key, immediately rotate it from IAM console and update all applications'
        },
        
        // Generic API keys and tokens
        {
            name: 'Generic API Key',
            pattern: /(?:api[_\-]?key|apikey)["\s]*[:=]["\s]*[a-zA-Z0-9_\-]{20,}/gi,
            description: 'Generic API key detected',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'Change this API key immediately and update it in your service provider settings'
        },
        {
            name: 'Bearer Token',
            pattern: /Bearer\s+[a-zA-Z0-9_\-\.]{20,}/g,
            description: 'Bearer token detected in code',
            riskLevel: RiskLevel.HIGH,
            recommendation: 'Remove this bearer token from code and use environment variables or secure credential storage'
        },
        {
            name: 'JWT Token',
            pattern: /eyJ[a-zA-Z0-9_\-]*\.eyJ[a-zA-Z0-9_\-]*\.[a-zA-Z0-9_\-]*/g,
            description: 'JWT token detected',
            riskLevel: RiskLevel.MEDIUM,
            recommendation: 'Remove this JWT token from code. JWT tokens should not be hardcoded'
        },
        
        // Database connection strings
        {
            name: 'Database Connection String',
            pattern: /(?:mongodb|mysql|postgresql|postgres):\/\/[^\s"']{10,}/gi,
            description: 'Database connection string with credentials detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'URGENT: Change database password immediately and use environment variables for connection strings'
        },
        
        // Private keys
        {
            name: 'Private Key',
            pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
            description: 'Private key detected',
            riskLevel: RiskLevel.CRITICAL,
            recommendation: 'URGENT: Remove this private key from code immediately and generate a new key pair'
        },
        
        // Generic secrets
        {
            name: 'Generic Secret',
            pattern: /(?:secret|password|pwd)["\s]*[:=]["\s]*[a-zA-Z0-9_\-@#$%^&*!]{8,}/gi,
            description: 'Potential secret or password detected',
            riskLevel: RiskLevel.MEDIUM,
            recommendation: 'If this is a real secret, change it immediately and use secure credential storage'
        }
    ];
    
    private static _context: vscode.ExtensionContext | undefined;
    private static _detectedTokens: Map<string, DetectedToken> = new Map();
    private static _isMonitoring = false;
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this.startTokenDetection();
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('AISecurityDetector not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Start token detection monitoring
     */
    private static startTokenDetection(): void {
        if (this._isMonitoring) return;
        
        this._isMonitoring = true;
        
        // Monitor document changes (paste detection)
        const disposable1 = vscode.workspace.onDidChangeTextDocument(async (event) => {
            if (event.contentChanges.length > 0) {
                for (const change of event.contentChanges) {
                    if (change.text.length > 10) { // Only check substantial changes (potential pastes)
                        await this.analyzeTextForTokens(
                            change.text,
                            event.document.uri.fsPath,
                            change.range.start.line,
                            change.range.start.character
                        );
                    }
                }
            }
        });
        
        // Monitor when documents are opened (check existing content)
        const disposable2 = vscode.workspace.onDidOpenTextDocument(async (document) => {
            if (document.uri.scheme === 'file') {
                await this.scanDocumentForTokens(document);
            }
        });
        
        // Monitor clipboard paste events specifically
        const disposable3 = vscode.commands.registerCommand('extension.onPaste', async () => {
            const activeEditor = vscode.window.activeTextEditor;
            if (activeEditor) {
                const clipboardText = await vscode.env.clipboard.readText();
                if (clipboardText.length > 10) {
                    const selection = activeEditor.selection;
                    await this.analyzeTextForTokens(
                        clipboardText,
                        activeEditor.document.uri.fsPath,
                        selection.start.line,
                        selection.start.character
                    );
                }
            }
        });
        
        this.context.subscriptions.push(disposable1, disposable2, disposable3);
        
        // Log initialization
        AuditLogger.logEvent({
            eventType: AuditEventType.SYSTEM_STARTUP,
            action: 'ai_security_detector_initialized',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                patternCount: this.TOKEN_PATTERNS.length,
                metadata: { 
                    component: 'AISecurityDetector',
                    monitoringStarted: true
                }
            }
        });
    }
    
    /**
     * Analyze text for potential tokens
     */
    private static async analyzeTextForTokens(
        text: string,
        documentPath: string,
        line: number,
        column: number
    ): Promise<void> {
        try {
            const detectedTokens: DetectedToken[] = [];
            
            for (const tokenPattern of this.TOKEN_PATTERNS) {
                const matches = text.matchAll(tokenPattern.pattern);
                
                for (const match of matches) {
                    if (match[0] && match.index !== undefined) {
                        const tokenId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                        
                        const detectedToken: DetectedToken = {
                            id: tokenId,
                            type: tokenPattern.name,
                            content: this.maskToken(match[0]),
                            location: {
                                document: documentPath,
                                line: line + (text.substring(0, match.index).split('\n').length - 1),
                                column: column + match.index
                            },
                            detectedAt: new Date(),
                            riskLevel: tokenPattern.riskLevel,
                            confidence: this.calculateConfidence(match[0], tokenPattern),
                            recommendation: tokenPattern.recommendation,
                            hasBeenReported: false
                        };
                        
                        detectedTokens.push(detectedToken);
                        this._detectedTokens.set(tokenId, detectedToken);
                    }
                }
            }
            
            // Process detected tokens
            if (detectedTokens.length > 0) {
                await this.handleDetectedTokens(detectedTokens);
            }
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                action: 'token_detection_analysis',
                result: 'failure',
                riskLevel: RiskLevel.MEDIUM,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    documentPath,
                    metadata: { phase: 'token_analysis' }
                }
            });
        }
    }
    
    /**
     * Scan entire document for tokens
     */
    private static async scanDocumentForTokens(document: vscode.TextDocument): Promise<void> {
        const fullText = document.getText();
        if (fullText.length > 100) { // Only scan substantial documents
            await this.analyzeTextForTokens(fullText, document.uri.fsPath, 0, 0);
        }
    }
    
    /**
     * Handle detected tokens
     */
    private static async handleDetectedTokens(tokens: DetectedToken[]): Promise<void> {
        for (const token of tokens) {
            // Show immediate warning to user
            await this.showTokenWarning(token);
            
            // Log security event
            await AuditLogger.logEvent({
                eventType: AuditEventType.SECURITY_VIOLATION,
                action: 'credential_detected_in_code',
                result: 'failure',
                riskLevel: token.riskLevel,
                details: {
                    tokenType: token.type,
                    location: token.location,
                    confidence: token.confidence,
                    riskLevel: token.riskLevel,
                    recommendation: token.recommendation,
                    metadata: { 
                        component: 'AISecurityDetector',
                        credentialExposure: true
                    }
                }
            });
            
            // Create security incident
            if (token.riskLevel === RiskLevel.CRITICAL || token.riskLevel === RiskLevel.HIGH) {
                await this.createSecurityIncident(token);
            }
            
            // Mark as reported
            token.hasBeenReported = true;
        }
    }
    
    /**
     * Show token warning to user
     */
    private static async showTokenWarning(token: DetectedToken): Promise<void> {
        const severity = token.riskLevel === RiskLevel.CRITICAL ? 'CRITICAL' : 
                        token.riskLevel === RiskLevel.HIGH ? 'HIGH' : 'MEDIUM';
        
        const message = `🚨 ${severity} SECURITY ALERT: ${token.type} detected in code!`;
        
        const action = await vscode.window.showErrorMessage(
            message,
            { modal: true },
            'View Details',
            'Change Token Now',
            'Dismiss'
        );
        
        switch (action) {
            case 'View Details':
                await this.showTokenDetails(token);
                break;
            case 'Change Token Now':
                await this.showTokenChangeGuidance(token);
                break;
        }
    }
    
    /**
     * Show detailed token information
     */
    private static async showTokenDetails(token: DetectedToken): Promise<void> {
        const panel = vscode.window.createWebviewPanel(
            'tokenDetails',
            '🔐 Security Alert: Token Detected',
            vscode.ViewColumn.One,
            { enableScripts: true }
        );
        
        panel.webview.html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Alert</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 20px;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
        }
        .alert-container {
            background: var(--vscode-inputValidation-errorBackground);
            border: 2px solid var(--vscode-inputValidation-errorBorder);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .alert-header {
            display: flex;
            align-items: center;
            font-size: 20px;
            font-weight: bold;
            margin-bottom: 15px;
            color: var(--vscode-errorForeground);
        }
        .alert-icon {
            font-size: 24px;
            margin-right: 10px;
        }
        .details-grid {
            display: grid;
            grid-template-columns: 150px 1fr;
            gap: 10px;
            margin-bottom: 20px;
        }
        .detail-label {
            font-weight: bold;
            color: var(--vscode-textPreformat-foreground);
        }
        .detail-value {
            color: var(--vscode-editor-foreground);
        }
        .recommendation-box {
            background: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textLink-foreground);
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .recommendation-title {
            font-weight: bold;
            font-size: 16px;
            margin-bottom: 10px;
            color: var(--vscode-textLink-foreground);
        }
        .btn {
            padding: 10px 20px;
            margin: 5px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 4px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
            text-decoration: none;
            display: inline-block;
        }
        .btn-danger {
            background: var(--vscode-inputValidation-errorBackground);
            border-color: var(--vscode-inputValidation-errorBorder);
            color: var(--vscode-errorForeground);
        }
        .token-preview {
            font-family: 'Courier New', monospace;
            background: var(--vscode-textCodeBlock-background);
            padding: 10px;
            border-radius: 4px;
            margin: 10px 0;
            border: 1px solid var(--vscode-panel-border);
        }
    </style>
</head>
<body>
    <div class="alert-container">
        <div class="alert-header">
            <span class="alert-icon">🚨</span>
            Security Alert: ${token.type} Detected
        </div>
        
        <div class="details-grid">
            <div class="detail-label">Risk Level:</div>
            <div class="detail-value" style="color: ${this.getRiskColor(token.riskLevel)}; font-weight: bold;">
                ${token.riskLevel.toUpperCase()}
            </div>
            
            <div class="detail-label">Confidence:</div>
            <div class="detail-value">${token.confidence}%</div>
            
            <div class="detail-label">Location:</div>
            <div class="detail-value">${token.location.document}:${token.location.line + 1}:${token.location.column + 1}</div>
            
            <div class="detail-label">Detected:</div>
            <div class="detail-value">${token.detectedAt.toLocaleString()}</div>
        </div>
        
        <div class="detail-label">Token Preview:</div>
        <div class="token-preview">${token.content}</div>
        
        <div class="recommendation-box">
            <div class="recommendation-title">🛡️ Immediate Action Required</div>
            <div>${token.recommendation}</div>
        </div>
        
        <div style="text-align: center; margin-top: 20px;">
            <button class="btn btn-danger" onclick="window.close()">I Will Change This Token Now</button>
        </div>
    </div>
</body>
</html>`;
    }
    
    /**
     * Show token change guidance
     */
    private static async showTokenChangeGuidance(token: DetectedToken): Promise<void> {
        const guidance = this.getTokenChangeGuidance(token.type);
        
        const panel = vscode.window.createWebviewPanel(
            'tokenGuidance',
            '🔄 Token Change Guidance',
            vscode.ViewColumn.One,
            { enableScripts: true }
        );
        
        panel.webview.html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Token Change Guidance</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 20px;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
            line-height: 1.6;
        }
        .guidance-container {
            max-width: 800px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding: 20px;
            background: var(--vscode-textBlockQuote-background);
            border-radius: 8px;
        }
        .steps {
            counter-reset: step-counter;
        }
        .step {
            counter-increment: step-counter;
            margin: 20px 0;
            padding: 20px;
            background: var(--vscode-editor-inactiveSelectionBackground);
            border-radius: 8px;
            border-left: 4px solid var(--vscode-textLink-foreground);
        }
        .step::before {
            content: "Step " counter(step-counter);
            font-weight: bold;
            color: var(--vscode-textLink-foreground);
            font-size: 16px;
            display: block;
            margin-bottom: 10px;
        }
        .warning {
            background: var(--vscode-inputValidation-warningBackground);
            border: 1px solid var(--vscode-inputValidation-warningBorder);
            color: var(--vscode-inputValidation-warningForeground);
            padding: 15px;
            border-radius: 6px;
            margin: 20px 0;
        }
        .code {
            font-family: 'Courier New', monospace;
            background: var(--vscode-textCodeBlock-background);
            padding: 2px 6px;
            border-radius: 3px;
            border: 1px solid var(--vscode-panel-border);
        }
    </style>
</head>
<body>
    <div class="guidance-container">
        <div class="header">
            <h1>🔄 How to Change Your ${token.type}</h1>
            <p>Follow these steps to securely replace the detected token</p>
        </div>
        
        <div class="warning">
            <strong>⚠️ Important:</strong> Complete all steps below to ensure your security. The old token should be considered compromised.
        </div>
        
        <div class="steps">
            ${guidance.steps.map(step => `
                <div class="step">
                    <div>${step}</div>
                </div>
            `).join('')}
        </div>
        
        <div style="text-align: center; margin-top: 30px; padding: 20px; background: var(--vscode-textBlockQuote-background); border-radius: 8px;">
            <h3>✅ After completing these steps:</h3>
            <p>Update your code with the new token and remove the old one from this file.</p>
            <p>Consider using environment variables or VS Code's secure credential storage instead of hardcoding tokens.</p>
        </div>
    </div>
</body>
</html>`;
    }
    
    /**
     * Create security incident for detected token
     */
    private static async createSecurityIncident(token: DetectedToken): Promise<void> {
        try {
            const incidentTitle = `Credential Exposure: ${token.type} Detected in Code`;
            const incidentDescription = `A ${token.type} was detected in source code at ${token.location.document}:${token.location.line + 1}. This poses a ${token.riskLevel} security risk and requires immediate attention.`;
            
            await IncidentResponseManager.createIncident(
                incidentTitle,
                incidentDescription,
                token.riskLevel === RiskLevel.CRITICAL ? 'critical' : 'high',
                undefined,
                {
                    alerts: [],
                    auditEvents: [],
                    metrics: { confidence: token.confidence, riskLevel: token.riskLevel },
                    artifacts: [`Token detected: ${token.content}`, `Location: ${token.location.document}:${token.location.line + 1}`]
                }
            );
            
        } catch (error) {
            console.error('[Security] Failed to create incident for detected token:', error);
        }
    }
    
    /**
     * Get token change guidance
     */
    private static getTokenChangeGuidance(tokenType: string): { steps: string[] } {
        const guidanceMap: Record<string, string[]> = {
            'GitHub Personal Access Token': [
                'Go to GitHub.com and sign in to your account',
                'Navigate to Settings > Developer settings > Personal access tokens > Tokens (classic)',
                'Find the compromised token in the list and click "Delete"',
                'Click "Generate new token" to create a replacement',
                'Select the same scopes/permissions as the old token',
                'Copy the new token immediately (you won\'t see it again)',
                'Update your code and any CI/CD systems with the new token',
                'Test that everything works with the new token'
            ],
            'GitLab Personal Access Token': [
                'Go to your GitLab instance and sign in',
                'Navigate to Preferences > Access Tokens',
                'Find the compromised token and click "Revoke"',
                'Create a new token with the same name and scopes',
                'Copy the new token (you won\'t see it again)',
                'Update your code and systems with the new token',
                'Test the new token works correctly'
            ],
            'Atlassian API Token': [
                'Go to id.atlassian.com and sign in',
                'Navigate to Security > API tokens',
                'Find the compromised token and click "Delete"',
                'Click "Create API token" for a new one',
                'Give it a descriptive label',
                'Copy the new token immediately',
                'Update your code with the new token',
                'Test connectivity to your Atlassian services'
            ],
            'AWS Access Key': [
                'URGENT: Go to AWS IAM Console immediately',
                'Navigate to Users > [Your User] > Security credentials',
                'Find the compromised access key and click "Make inactive"',
                'Create a new access key pair',
                'Download the new credentials securely',
                'Update all applications and scripts with new credentials',
                'Delete the old access key once everything is updated',
                'Check AWS CloudTrail for any unauthorized usage'
            ]
        };
        
        return {
            steps: guidanceMap[tokenType] || [
                'Go to your service provider\'s security/API settings',
                'Revoke or delete the compromised token',
                'Generate a new token with the same permissions',
                'Update your code with the new token',
                'Remove the old token from your code',
                'Test that everything works with the new token'
            ]
        };
    }
    
    /**
     * Calculate detection confidence
     */
    private static calculateConfidence(token: string, pattern: TokenPattern): number {
        let confidence = 70; // Base confidence
        
        // Increase confidence based on token characteristics
        if (token.length >= 30) confidence += 15; // Long tokens are more likely to be real
        if (/[A-Z]/.test(token) && /[a-z]/.test(token)) confidence += 10; // Mixed case
        if (/[0-9]/.test(token)) confidence += 5; // Contains numbers
        if (/[_\-]/.test(token)) confidence += 5; // Contains separators
        
        // Pattern-specific confidence adjustments
        if (pattern.name.includes('GitHub') && token.startsWith('gh')) confidence += 20;
        if (pattern.name.includes('GitLab') && token.startsWith('gl')) confidence += 20;
        if (pattern.name.includes('AWS') && token.startsWith('AKIA')) confidence += 25;
        
        return Math.min(95, confidence); // Cap at 95%
    }
    
    /**
     * Mask token for display
     */
    private static maskToken(token: string): string {
        if (token.length <= 8) {
            return '***';
        }
        
        const start = token.substring(0, 4);
        const end = token.substring(token.length - 4);
        const middle = '*'.repeat(Math.min(20, token.length - 8));
        
        return `${start}${middle}${end}`;
    }
    
    /**
     * Get risk level color for display
     */
    private static getRiskColor(riskLevel: RiskLevel): string {
        switch (riskLevel) {
            case RiskLevel.CRITICAL:
                return '#dc3545'; // Red
            case RiskLevel.HIGH:
                return '#fd7e14'; // Orange
            case RiskLevel.MEDIUM:
                return '#ffc107'; // Yellow
            case RiskLevel.LOW:
            default:
                return '#28a745'; // Green
        }
    }
    
    /**
     * Get all detected tokens
     */
    static getDetectedTokens(): DetectedToken[] {
        return Array.from(this._detectedTokens.values())
            .sort((a, b) => b.detectedAt.getTime() - a.detectedAt.getTime());
    }
    
    /**
     * Get detection statistics
     */
    static getDetectionStatistics(): {
        totalDetected: number;
        criticalTokens: number;
        highRiskTokens: number;
        tokensToday: number;
        mostCommonType: string;
    } {
        const tokens = this.getDetectedTokens();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const tokensToday = tokens.filter(t => t.detectedAt >= today).length;
        const criticalTokens = tokens.filter(t => t.riskLevel === RiskLevel.CRITICAL).length;
        const highRiskTokens = tokens.filter(t => t.riskLevel === RiskLevel.HIGH).length;
        
        // Find most common token type
        const typeCounts: Record<string, number> = {};
        tokens.forEach(token => {
            typeCounts[token.type] = (typeCounts[token.type] || 0) + 1;
        });
        
        const mostCommonType = Object.entries(typeCounts)
            .sort(([,a], [,b]) => b - a)[0]?.[0] || 'None';
        
        return {
            totalDetected: tokens.length,
            criticalTokens,
            highRiskTokens,
            tokensToday,
            mostCommonType
        };
    }
    
    /**
     * Clear detected tokens (for testing/reset)
     */
    static clearDetectedTokens(): void {
        this._detectedTokens.clear();
    }
    
    /**
     * Cleanup resources
     */
    static dispose(): void {
        this._isMonitoring = false;
        this._detectedTokens.clear();
        
        AuditLogger.logEvent({
            eventType: AuditEventType.SYSTEM_SHUTDOWN,
            action: 'ai_security_detector_disposed',
            result: 'success',
            riskLevel: RiskLevel.LOW,
            details: {
                metadata: { 
                    component: 'AISecurityDetector',
                    monitoringStopped: true
                }
            }
        });
    }
}