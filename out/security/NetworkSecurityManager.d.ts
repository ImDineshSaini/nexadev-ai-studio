import * as vscode from 'vscode';
export interface CertificateInfo {
    subject: string;
    issuer: string;
    fingerprint: string;
    validFrom: Date;
    validTo: Date;
    serialNumber: string;
    signatureAlgorithm: string;
}
export interface NetworkSecurityConfig {
    enableCertificatePinning: boolean;
    trustedFingerprints: Record<string, string[]>;
    allowSelfSigned: boolean;
    enableTLSValidation: boolean;
    minimumTLSVersion: string;
    blockedDomains: string[];
    allowedDomains: string[];
    connectionTimeout: number;
    maxRedirects: number;
}
export interface NetworkSecurityResult {
    isSecure: boolean;
    securityLevel: 'low' | 'medium' | 'high';
    warnings: string[];
    errors: string[];
    certificateInfo?: CertificateInfo;
    connectionMetrics: {
        responseTime: number;
        tlsVersion?: string;
        cipherSuite?: string;
    };
}
export declare class NetworkSecurityManager {
    private static readonly DEFAULT_CONFIG;
    private static _config;
    private static _context;
    static initialize(context: vscode.ExtensionContext): void;
    private static get context();
    /**
     * Validate network security for a given URL
     */
    static validateNetworkSecurity(url: string, service: string, userId?: string): Promise<NetworkSecurityResult>;
    /**
     * Validate SSL/TLS certificate
     */
    private static validateCertificate;
    /**
     * Validate certificate pinning
     */
    private static validateCertificatePinning;
    /**
     * Convert fingerprint to SHA256 format
     */
    private static convertFingerprintToSHA256;
    /**
     * Check if domain is blocked
     */
    private static isDomainBlocked;
    /**
     * Check if domain is allowed
     */
    private static isDomainAllowed;
    /**
     * Get secure protocol version
     */
    private static getSecureProtocol;
    /**
     * Log security violation
     */
    private static logSecurityViolation;
    /**
     * Sanitize URL for logging (remove sensitive parts)
     */
    private static sanitizeUrl;
    /**
     * Load configuration from VS Code settings
     */
    private static loadConfiguration;
    /**
     * Update network security configuration
     */
    static updateConfiguration(newConfig: Partial<NetworkSecurityConfig>): Promise<void>;
    /**
     * Get current configuration
     */
    static getConfiguration(): NetworkSecurityConfig;
    /**
     * Test network connectivity and security
     */
    static testConnection(url: string, service: string): Promise<NetworkSecurityResult>;
}
//# sourceMappingURL=NetworkSecurityManager.d.ts.map