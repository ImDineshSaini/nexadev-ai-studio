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

export class ChatTokenDetector {
    private static readonly CHAT_TOKEN_PATTERNS = [
        // GitHub tokens
        {
            name: 'GitHub Personal Access Token',
            pattern: /ghp_[a-zA-Z0-9]{36}/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'NEVER paste GitHub tokens in chat! Immediately revoke this token from GitHub Settings and generate a new one.'
        },
        {
            name: 'GitHub OAuth Token',
            pattern: /gho_[a-zA-Z0-9]{36}/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'NEVER paste GitHub OAuth tokens in chat! Revoke this token immediately from your GitHub OAuth application settings.'
        },
        
        // GitLab tokens
        {
            name: 'GitLab Personal Access Token',
            pattern: /glpat-[a-zA-Z0-9_\-]{20}/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'NEVER paste GitLab tokens in chat! Immediately revoke this token from GitLab Settings > Access Tokens.'
        },
        
        // Atlassian tokens
        {
            name: 'Atlassian API Token',
            pattern: /ATATT[a-zA-Z0-9+\/=]{60,}/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'NEVER paste Atlassian tokens in chat! Immediately revoke this token from Atlassian Account Settings > Security > API tokens.'
        },
        
        // AWS tokens
        {
            name: 'AWS Access Key',
            pattern: /AKIA[0-9A-Z]{16}/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'CRITICAL: NEVER paste AWS keys in chat! Immediately disable this access key from AWS IAM console and create a new one.'
        },
        
        // Generic patterns that might be credentials
        {
            name: 'Potential API Key',
            pattern: /(?:api[_\-]?key|apikey)["\s]*[:=]["\s]*[a-zA-Z0-9_\-]{20,}/gi,
            riskLevel: 'HIGH' as const,
            recommendation: 'Do not paste API keys in chat. Use secure credential storage instead.'
        },
        {
            name: 'Bearer Token',
            pattern: /Bearer\s+[a-zA-Z0-9_\-\.]{20,}/g,
            riskLevel: 'HIGH' as const,
            recommendation: 'Do not paste bearer tokens in chat. These should be kept secure and private.'
        },
        {
            name: 'JWT Token',
            pattern: /eyJ[a-zA-Z0-9_\-]*\.eyJ[a-zA-Z0-9_\-]*\.[a-zA-Z0-9_\-]*/g,
            riskLevel: 'MEDIUM' as const,
            recommendation: 'Avoid pasting JWT tokens in chat as they may contain sensitive information.'
        },
        
        // Database connections
        {
            name: 'Database Connection String',
            pattern: /(?:mongodb|mysql|postgresql|postgres):\/\/[^\s"']{10,}/gi,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'CRITICAL: Database connection strings contain passwords! Never paste these in chat. Change your database password immediately.'
        },
        
        // Private keys
        {
            name: 'Private Key',
            pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
            riskLevel: 'CRITICAL' as const,
            recommendation: 'CRITICAL: Private keys should NEVER be pasted anywhere! This is a serious security violation.'
        },
        
        // Generic secrets
        {
            name: 'Potential Password/Secret',
            pattern: /(?:password|secret|pwd)["\s]*[:=]["\s]*[a-zA-Z0-9_\-@#$%^&*!]{8,}/gi,
            riskLevel: 'MEDIUM' as const,
            recommendation: 'Avoid pasting passwords or secrets in chat. Use secure methods to share credentials.'
        }
    ];
    
    /**
     * Scan text for potential tokens and return warnings
     */
    static scanForTokens(text: string): DetectedChatToken[] {
        const detectedTokens: DetectedChatToken[] = [];
        
        for (const tokenPattern of this.CHAT_TOKEN_PATTERNS) {
            const matches = text.matchAll(tokenPattern.pattern);
            
            for (const match of matches) {
                if (match[0]) {
                    detectedTokens.push({
                        type: tokenPattern.name,
                        maskedToken: this.maskToken(match[0]),
                        recommendation: tokenPattern.recommendation,
                        riskLevel: tokenPattern.riskLevel
                    });
                }
            }
        }
        
        return detectedTokens;
    }
    
    /**
     * Generate security warning message for detected tokens
     */
    static generateSecurityWarning(detectedTokens: DetectedChatToken[]): string {
        if (detectedTokens.length === 0) {
            return '';
        }
        
        const criticalTokens = detectedTokens.filter(t => t.riskLevel === 'CRITICAL');
        const highTokens = detectedTokens.filter(t => t.riskLevel === 'HIGH');
        const mediumTokens = detectedTokens.filter(t => t.riskLevel === 'MEDIUM');
        
        let warning = '\n\n🚨 **SECURITY ALERT: CREDENTIALS DETECTED IN YOUR PROMPT!** 🚨\n\n';
        
        if (criticalTokens.length > 0) {
            warning += '**CRITICAL SECURITY RISK:**\n';
            criticalTokens.forEach(token => {
                warning += `- **${token.type}** (${token.maskedToken})\n`;
                warning += `  ❗ ${token.recommendation}\n\n`;
            });
        }
        
        if (highTokens.length > 0) {
            warning += '**HIGH SECURITY RISK:**\n';
            highTokens.forEach(token => {
                warning += `- **${token.type}** (${token.maskedToken})\n`;
                warning += `  ⚠️ ${token.recommendation}\n\n`;
            });
        }
        
        if (mediumTokens.length > 0) {
            warning += '**MEDIUM SECURITY RISK:**\n';
            mediumTokens.forEach(token => {
                warning += `- **${token.type}** (${token.maskedToken})\n`;
                warning += `  ℹ️ ${token.recommendation}\n\n`;
            });
        }
        
        warning += '**IMPORTANT SECURITY REMINDERS:**\n';
        warning += '- Never paste real credentials in chat interfaces\n';
        warning += '- Use environment variables or secure credential storage\n';
        warning += '- Chat history may be logged or synchronized\n';
        warning += '- Always use placeholder tokens for examples\n\n';
        
        warning += '**THIS RESPONSE WAS BLOCKED FOR YOUR SECURITY. Please remove credentials and try again.**\n\n';
        
        return warning;
    }
    
    /**
     * Mask token for display (show first 4 and last 4 characters)
     */
    private static maskToken(token: string): string {
        if (token.length <= 8) {
            return '***';
        }
        
        const start = token.substring(0, 4);
        const end = token.substring(token.length - 4);
        const middle = '*'.repeat(Math.min(12, token.length - 8));
        
        return `${start}${middle}${end}`;
    }
    
    /**
     * Quick check if text contains any potential tokens
     */
    static hasTokens(text: string): boolean {
        return this.CHAT_TOKEN_PATTERNS.some(pattern => pattern.pattern.test(text));
    }
    
    /**
     * Get safe example for documentation
     */
    static getSafeExample(service: string): string {
        const examples: Record<string, string> = {
            jira: 'ATATT3xFfGF0...SafeExample...truncated',
            gitlab: 'glpat-SafeExampleToken123',
            github: 'ghp_SafeExampleToken123456789',
            aws: 'AKIA...SafeExample...truncated'
        };
        
        return examples[service.toLowerCase()] || 'your_safe_example_token_here';
    }
}