"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecureConfigValidator = void 0;
const AuditLogger_1 = require("./AuditLogger");
class SecureConfigValidator {
    static SECURITY_RULES = {
        jira: [
            {
                field: 'url',
                rule: 'https_required',
                message: 'Only HTTPS URLs are allowed for secure communication',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            },
            {
                field: 'url',
                rule: 'no_localhost',
                message: 'Localhost URLs are not recommended for production use',
                severity: 'warning',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM
            },
            {
                field: 'email',
                rule: 'valid_email',
                message: 'Email must be a valid email address',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.LOW
            },
            {
                field: 'token',
                rule: 'min_length',
                message: 'API token appears to be too short or invalid',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            },
            {
                field: 'token',
                rule: 'no_password_patterns',
                message: 'Token appears to contain password-like patterns',
                severity: 'warning',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM
            }
        ],
        confluence: [
            {
                field: 'url',
                rule: 'https_required',
                message: 'Only HTTPS URLs are allowed for secure communication',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            },
            {
                field: 'url',
                rule: 'no_localhost',
                message: 'Localhost URLs are not recommended for production use',
                severity: 'warning',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM
            },
            {
                field: 'email',
                rule: 'valid_email',
                message: 'Email must be a valid email address',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.LOW
            },
            {
                field: 'token',
                rule: 'min_length',
                message: 'API token appears to be too short or invalid',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            }
        ],
        gitlab: [
            {
                field: 'url',
                rule: 'https_required',
                message: 'Only HTTPS URLs are allowed for secure communication',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            },
            {
                field: 'url',
                rule: 'no_localhost',
                message: 'Localhost URLs are not recommended for production use',
                severity: 'warning',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM
            },
            {
                field: 'token',
                rule: 'gitlab_token_format',
                message: 'GitLab token should follow proper format (glpat-xxx or gitlab-token format)',
                severity: 'warning',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM
            },
            {
                field: 'token',
                rule: 'min_length',
                message: 'API token appears to be too short or invalid',
                severity: 'error',
                riskLevel: AuditLogger_1.RiskLevel.HIGH
            }
        ]
    };
    static COMMON_WEAK_PATTERNS = [
        /password/i,
        /123456/,
        /qwerty/i,
        /admin/i,
        /test/i,
        /demo/i
    ];
    static URL_VALIDATION = {
        https: /^https:\/\/.+/,
        localhost: /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)/,
        validDomain: /^https:\/\/[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\//
    };
    static EMAIL_VALIDATION = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    /**
     * Validate configuration with security checks
     */
    static async validateConfiguration(service, config) {
        const result = {
            isValid: true,
            errors: [],
            securityWarnings: [],
            riskAssessment: {
                overallRisk: AuditLogger_1.RiskLevel.LOW,
                specificRisks: []
            }
        };
        try {
            // Log configuration validation attempt
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.CONFIG_VIEW,
                service,
                action: 'validate_configuration',
                result: 'success',
                riskLevel: AuditLogger_1.RiskLevel.LOW,
                details: {
                    configFields: Object.keys(config),
                    metadata: { validationType: 'security' }
                }
            });
            // Get security rules for this service
            const rules = this.SECURITY_RULES[service] || [];
            const risks = [];
            for (const rule of rules) {
                const fieldValue = config[rule.field];
                const violation = await this.checkSecurityRule(rule, fieldValue, config);
                if (violation) {
                    const error = {
                        field: rule.field,
                        message: rule.message,
                        code: rule.rule,
                        severity: rule.severity
                    };
                    if (rule.severity === 'error') {
                        result.errors.push(error);
                        result.isValid = false;
                    }
                    else {
                        result.securityWarnings.push(error);
                    }
                    if (rule.riskLevel !== AuditLogger_1.RiskLevel.LOW) {
                        risks.push(`${rule.field}: ${rule.message}`);
                    }
                    // Log security violation
                    await AuditLogger_1.AuditLogger.logEvent({
                        eventType: AuditLogger_1.AuditEventType.SECURITY_VIOLATION,
                        service,
                        action: 'configuration_security_check',
                        result: 'failure',
                        riskLevel: rule.riskLevel,
                        details: {
                            rule: rule.rule,
                            field: rule.field,
                            severity: rule.severity,
                            metadata: { violation: rule.message }
                        }
                    });
                }
            }
            // Additional security checks
            await this.performAdditionalSecurityChecks(service, config, result);
            // Calculate overall risk
            result.riskAssessment.specificRisks = risks;
            result.riskAssessment.overallRisk = this.calculateOverallRisk(result);
            return result;
        }
        catch (error) {
            await AuditLogger_1.AuditLogger.logEvent({
                eventType: AuditLogger_1.AuditEventType.SYSTEM_ERROR,
                service,
                action: 'validate_configuration',
                result: 'failure',
                riskLevel: AuditLogger_1.RiskLevel.MEDIUM,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    metadata: { phase: 'security_validation' }
                }
            });
            throw new Error(`Security validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Check if a URL is from a trusted domain
     */
    static isTrustedDomain(url, service) {
        const trustedDomains = {
            jira: ['.atlassian.net', '.atlassian.com'],
            confluence: ['.atlassian.net', '.atlassian.com'],
            gitlab: ['gitlab.com', 'gitlab.io']
        };
        const domains = trustedDomains[service] || [];
        return domains.some(domain => url.includes(domain));
    }
    /**
     * Analyze token strength
     */
    static analyzeTokenStrength(token) {
        const issues = [];
        let strength = 'strong';
        // Check length
        if (token.length < 20) {
            issues.push('Token is too short');
            strength = 'weak';
        }
        else if (token.length < 40) {
            strength = 'medium';
        }
        // Check for common patterns
        for (const pattern of this.COMMON_WEAK_PATTERNS) {
            if (pattern.test(token)) {
                issues.push('Token contains common weak patterns');
                strength = 'weak';
                break;
            }
        }
        // Check character diversity
        const hasLower = /[a-z]/.test(token);
        const hasUpper = /[A-Z]/.test(token);
        const hasNumbers = /[0-9]/.test(token);
        const hasSpecial = /[^a-zA-Z0-9]/.test(token);
        const diversity = [hasLower, hasUpper, hasNumbers, hasSpecial].filter(Boolean).length;
        if (diversity < 2) {
            issues.push('Token lacks character diversity');
            strength = 'weak';
        }
        else if (diversity < 3 && strength === 'strong') {
            strength = 'medium';
        }
        return { strength, issues };
    }
    static async checkSecurityRule(rule, fieldValue, config) {
        if (!fieldValue) {
            return false; // Skip validation for empty fields
        }
        switch (rule.rule) {
            case 'https_required':
                return !this.URL_VALIDATION.https.test(fieldValue);
            case 'no_localhost':
                return this.URL_VALIDATION.localhost.test(fieldValue);
            case 'valid_email':
                return !this.EMAIL_VALIDATION.test(fieldValue);
            case 'min_length':
                return typeof fieldValue === 'string' && fieldValue.length < 20;
            case 'no_password_patterns':
                return this.COMMON_WEAK_PATTERNS.some(pattern => pattern.test(fieldValue));
            case 'gitlab_token_format':
                return typeof fieldValue === 'string' &&
                    !(/^glpat-/.test(fieldValue) || /^[a-zA-Z0-9_-]+$/.test(fieldValue));
            default:
                return false;
        }
    }
    static async performAdditionalSecurityChecks(service, config, result) {
        // Check for mixed security levels
        if (config.url && !this.isTrustedDomain(config.url, service)) {
            result.securityWarnings.push({
                field: 'url',
                message: 'URL is not from a recognized trusted domain',
                code: 'untrusted_domain',
                severity: 'warning'
            });
            result.riskAssessment.specificRisks.push('Untrusted domain usage');
        }
        // Analyze token strength
        if (config.token) {
            const tokenAnalysis = this.analyzeTokenStrength(config.token);
            if (tokenAnalysis.strength === 'weak') {
                result.errors.push({
                    field: 'token',
                    message: `Weak token detected: ${tokenAnalysis.issues.join(', ')}`,
                    code: 'weak_token',
                    severity: 'error'
                });
                result.isValid = false;
                result.riskAssessment.specificRisks.push('Weak authentication token');
            }
            else if (tokenAnalysis.strength === 'medium') {
                result.securityWarnings.push({
                    field: 'token',
                    message: `Token could be stronger: ${tokenAnalysis.issues.join(', ')}`,
                    code: 'medium_token',
                    severity: 'warning'
                });
            }
        }
        // Check for development/testing indicators
        const testingIndicators = ['test', 'dev', 'localhost', 'demo', 'staging'];
        const urlLower = config.url?.toLowerCase() || '';
        if (testingIndicators.some(indicator => urlLower.includes(indicator))) {
            result.securityWarnings.push({
                field: 'url',
                message: 'URL appears to be a development or testing environment',
                code: 'development_environment',
                severity: 'info'
            });
        }
    }
    static calculateOverallRisk(result) {
        const hasHighRiskErrors = result.errors.some(error => ['weak_token', 'https_required'].includes(error.code));
        if (hasHighRiskErrors) {
            return AuditLogger_1.RiskLevel.HIGH;
        }
        const hasMediumRiskWarnings = result.securityWarnings.some(warning => ['untrusted_domain', 'medium_token', 'no_localhost'].includes(warning.code));
        if (hasMediumRiskWarnings) {
            return AuditLogger_1.RiskLevel.MEDIUM;
        }
        return AuditLogger_1.RiskLevel.LOW;
    }
    /**
     * Generate security recommendations based on configuration
     */
    static generateSecurityRecommendations(service, config, validationResult) {
        const recommendations = [];
        // Based on errors
        if (validationResult.errors.some(e => e.code === 'https_required')) {
            recommendations.push('Use HTTPS URLs only to ensure encrypted communication');
        }
        if (validationResult.errors.some(e => e.code === 'weak_token')) {
            recommendations.push('Generate a new, stronger API token from your service provider');
        }
        // Based on warnings
        if (validationResult.securityWarnings.some(w => w.code === 'untrusted_domain')) {
            recommendations.push('Consider using official service domains when possible');
        }
        if (validationResult.securityWarnings.some(w => w.code === 'development_environment')) {
            recommendations.push('Ensure you are not using development credentials in production');
        }
        // General recommendations
        recommendations.push('Regularly rotate your API tokens');
        recommendations.push('Monitor audit logs for unusual access patterns');
        recommendations.push('Use organization-managed service instances when available');
        return recommendations;
    }
}
exports.SecureConfigValidator = SecureConfigValidator;
//# sourceMappingURL=SecureConfigValidator.js.map