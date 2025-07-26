import { ValidationResult, ValidationError } from '../types/ConfigTypes';
import { RiskLevel } from './AuditLogger';
export interface SecurityValidationRule {
    field: string;
    rule: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
    riskLevel: RiskLevel;
}
export interface SecurityValidationResult extends ValidationResult {
    securityWarnings: ValidationError[];
    riskAssessment: {
        overallRisk: RiskLevel;
        specificRisks: string[];
    };
}
export declare class SecureConfigValidator {
    private static readonly SECURITY_RULES;
    private static readonly COMMON_WEAK_PATTERNS;
    private static readonly URL_VALIDATION;
    private static readonly EMAIL_VALIDATION;
    /**
     * Validate configuration with security checks
     */
    static validateConfiguration(service: string, config: any): Promise<SecurityValidationResult>;
    /**
     * Check if a URL is from a trusted domain
     */
    static isTrustedDomain(url: string, service: string): boolean;
    /**
     * Analyze token strength
     */
    static analyzeTokenStrength(token: string): {
        strength: 'weak' | 'medium' | 'strong';
        issues: string[];
    };
    private static checkSecurityRule;
    private static performAdditionalSecurityChecks;
    private static calculateOverallRisk;
    /**
     * Generate security recommendations based on configuration
     */
    static generateSecurityRecommendations(service: string, config: any, validationResult: SecurityValidationResult): string[];
}
//# sourceMappingURL=SecureConfigValidator.d.ts.map