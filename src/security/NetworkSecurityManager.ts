import * as vscode from 'vscode';
import * as https from 'https';
import * as crypto from 'crypto';
import { AuditLogger, AuditEventType, RiskLevel } from './AuditLogger';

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
    trustedFingerprints: Record<string, string[]>; // domain -> fingerprints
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

export class NetworkSecurityManager {
    private static readonly DEFAULT_CONFIG: NetworkSecurityConfig = {
        enableCertificatePinning: true,
        trustedFingerprints: {
            '*.atlassian.net': [
                // Atlassian certificate fingerprints (examples)
                'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
                'sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB='
            ],
            'gitlab.com': [
                // GitLab certificate fingerprints (examples)
                'sha256/CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC=',
                'sha256/DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD='
            ]
        },
        allowSelfSigned: false,
        enableTLSValidation: true,
        minimumTLSVersion: 'TLSv1.2',
        blockedDomains: [
            'localhost',
            '127.0.0.1',
            '0.0.0.0',
            'test.com',
            'example.com'
        ],
        allowedDomains: [],
        connectionTimeout: 30000,
        maxRedirects: 5
    };
    
    private static _config: NetworkSecurityConfig = this.DEFAULT_CONFIG;
    private static _context: vscode.ExtensionContext | undefined;
    
    static initialize(context: vscode.ExtensionContext): void {
        this._context = context;
        this.loadConfiguration();
    }
    
    private static get context(): vscode.ExtensionContext {
        if (!this._context) {
            throw new Error('NetworkSecurityManager not initialized. Call initialize() first.');
        }
        return this._context;
    }
    
    /**
     * Validate network security for a given URL
     */
    static async validateNetworkSecurity(
        url: string,
        service: string,
        userId?: string
    ): Promise<NetworkSecurityResult> {
        const startTime = Date.now();
        
        try {
            // Log security validation attempt
            await AuditLogger.logEvent({
                eventType: AuditEventType.SECURITY_VIOLATION,
                service,
                action: 'network_security_validation',
                result: 'success',
                riskLevel: RiskLevel.LOW,
                details: {
                    url: this.sanitizeUrl(url),
                    userId: userId || 'default',
                    metadata: { phase: 'network_validation' }
                }
            });
            
            const result: NetworkSecurityResult = {
                isSecure: true,
                securityLevel: 'high',
                warnings: [],
                errors: [],
                connectionMetrics: {
                    responseTime: 0
                }
            };
            
            // Parse URL
            const parsedUrl = new URL(url);
            
            // Check blocked domains
            if (this.isDomainBlocked(parsedUrl.hostname)) {
                result.errors.push(`Domain ${parsedUrl.hostname} is blocked by security policy`);
                result.isSecure = false;
                result.securityLevel = 'low';
                
                await this.logSecurityViolation('blocked_domain', service, parsedUrl.hostname, userId);
            }
            
            // Check allowed domains if configured
            if (this._config.allowedDomains.length > 0 && !this.isDomainAllowed(parsedUrl.hostname)) {
                result.errors.push(`Domain ${parsedUrl.hostname} is not in allowed domains list`);
                result.isSecure = false;
                result.securityLevel = 'low';
                
                await this.logSecurityViolation('domain_not_allowed', service, parsedUrl.hostname, userId);
            }
            
            // Validate HTTPS
            if (parsedUrl.protocol !== 'https:') {
                result.errors.push('Only HTTPS connections are allowed');
                result.isSecure = false;
                result.securityLevel = 'low';
                
                await this.logSecurityViolation('non_https_connection', service, url, userId);
                return result;
            }
            
            // Perform certificate validation
            const certResult = await this.validateCertificate(url, service, userId);
            result.certificateInfo = certResult.certificateInfo;
            result.connectionMetrics = certResult.connectionMetrics;
            
            if (certResult.errors.length > 0) {
                result.errors.push(...certResult.errors);
                result.isSecure = false;
                result.securityLevel = 'low';
            }
            
            if (certResult.warnings.length > 0) {
                result.warnings.push(...certResult.warnings);
                if (result.securityLevel === 'high') {
                    result.securityLevel = 'medium';
                }
            }
            
            // Calculate response time
            result.connectionMetrics.responseTime = Date.now() - startTime;
            
            // Log successful validation
            await AuditLogger.logEvent({
                eventType: AuditEventType.SECURITY_VIOLATION,
                service,
                action: 'network_security_validation_complete',
                result: result.isSecure ? 'success' : 'failure',
                riskLevel: result.isSecure ? RiskLevel.LOW : RiskLevel.HIGH,
                details: {
                    securityLevel: result.securityLevel,
                    responseTime: result.connectionMetrics.responseTime,
                    warningsCount: result.warnings.length,
                    errorsCount: result.errors.length,
                    userId: userId || 'default',
                    metadata: { 
                        certificateValidated: !!result.certificateInfo,
                        tlsVersion: result.connectionMetrics.tlsVersion
                    }
                }
            });
            
            return result;
            
        } catch (error) {
            await AuditLogger.logEvent({
                eventType: AuditEventType.SYSTEM_ERROR,
                service,
                action: 'network_security_validation',
                result: 'failure',
                riskLevel: RiskLevel.HIGH,
                details: {
                    error: error instanceof Error ? error.message : String(error),
                    url: this.sanitizeUrl(url),
                    userId: userId || 'default',
                    metadata: { phase: 'validation_error' }
                }
            });
            
            throw new Error(`Network security validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    
    /**
     * Validate SSL/TLS certificate
     */
    private static async validateCertificate(
        url: string,
        service: string,
        userId?: string
    ): Promise<{
        certificateInfo?: CertificateInfo;
        connectionMetrics: any;
        warnings: string[];
        errors: string[];
    }> {
        return new Promise((resolve) => {
            const parsedUrl = new URL(url);
            const warnings: string[] = [];
            const errors: string[] = [];
            const startTime = Date.now();
            
            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port || 443,
                path: '/',
                method: 'HEAD',
                timeout: this._config.connectionTimeout,
                rejectUnauthorized: this._config.enableTLSValidation,
                secureProtocol: this.getSecureProtocol()
            };
            
            const req = https.request(options, (res) => {
                const cert = (res.connection as any).getPeerCertificate();
                const cipher = (res.connection as any).getCipher();
                
                if (cert && Object.keys(cert).length > 0) {
                    const certificateInfo: CertificateInfo = {
                        subject: cert.subject?.CN || 'Unknown',
                        issuer: cert.issuer?.CN || 'Unknown',
                        fingerprint: cert.fingerprint || '',
                        validFrom: new Date(cert.valid_from),
                        validTo: new Date(cert.valid_to),
                        serialNumber: cert.serialNumber || '',
                        signatureAlgorithm: cert.sigalg || 'Unknown'
                    };
                    
                    // Check certificate expiration
                    const now = new Date();
                    const daysUntilExpiry = Math.floor((certificateInfo.validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                    
                    if (daysUntilExpiry < 30) {
                        warnings.push(`Certificate expires in ${daysUntilExpiry} days`);
                    }
                    
                    if (certificateInfo.validTo < now) {
                        errors.push('Certificate has expired');
                    }
                    
                    if (certificateInfo.validFrom > now) {
                        errors.push('Certificate is not yet valid');
                    }
                    
                    // Check certificate pinning
                    if (this._config.enableCertificatePinning) {
                        const pinResult = this.validateCertificatePinning(parsedUrl.hostname, certificateInfo.fingerprint);
                        if (!pinResult.valid) {
                            if (pinResult.hasKnownPins) {
                                errors.push('Certificate fingerprint does not match pinned certificates');
                            } else {
                                warnings.push('No certificate pins configured for this domain');
                            }
                        }
                    }
                    
                    resolve({
                        certificateInfo,
                        connectionMetrics: {
                            responseTime: Date.now() - startTime,
                            tlsVersion: cipher?.version || 'Unknown',
                            cipherSuite: cipher?.name || 'Unknown'
                        },
                        warnings,
                        errors
                    });
                } else {
                    errors.push('No certificate information available');
                    resolve({
                        connectionMetrics: {
                            responseTime: Date.now() - startTime
                        },
                        warnings,
                        errors
                    });
                }
            });
            
            req.on('error', (error) => {
                errors.push(`Connection error: ${error.message}`);
                resolve({
                    connectionMetrics: {
                        responseTime: Date.now() - startTime
                    },
                    warnings,
                    errors
                });
            });
            
            req.on('timeout', () => {
                errors.push('Connection timeout');
                req.destroy();
                resolve({
                    connectionMetrics: {
                        responseTime: Date.now() - startTime
                    },
                    warnings,
                    errors
                });
            });
            
            req.end();
        });
    }
    
    /**
     * Validate certificate pinning
     */
    private static validateCertificatePinning(
        hostname: string,
        fingerprint: string
    ): { valid: boolean; hasKnownPins: boolean } {
        // Convert fingerprint to SHA256 format
        const sha256Fingerprint = this.convertFingerprintToSHA256(fingerprint);
        
        // Check exact domain match
        if (this._config.trustedFingerprints[hostname]) {
            return {
                valid: this._config.trustedFingerprints[hostname].includes(sha256Fingerprint),
                hasKnownPins: true
            };
        }
        
        // Check wildcard domains
        for (const domain of Object.keys(this._config.trustedFingerprints)) {
            if (domain.startsWith('*.')) {
                const baseDomain = domain.substring(2);
                if (hostname.endsWith(baseDomain)) {
                    return {
                        valid: this._config.trustedFingerprints[domain].includes(sha256Fingerprint),
                        hasKnownPins: true
                    };
                }
            }
        }
        
        return { valid: false, hasKnownPins: false };
    }
    
    /**
     * Convert fingerprint to SHA256 format
     */
    private static convertFingerprintToSHA256(fingerprint: string): string {
        // If already in SHA256 format, return as-is
        if (fingerprint.startsWith('sha256/')) {
            return fingerprint;
        }
        
        // Convert from hex format to base64 SHA256 format
        const hash = crypto.createHash('sha256');
        hash.update(fingerprint.replace(/:/g, ''), 'hex');
        return `sha256/${hash.digest('base64')}`;
    }
    
    /**
     * Check if domain is blocked
     */
    private static isDomainBlocked(hostname: string): boolean {
        return this._config.blockedDomains.some(blocked => 
            hostname === blocked || hostname.endsWith(`.${blocked}`)
        );
    }
    
    /**
     * Check if domain is allowed
     */
    private static isDomainAllowed(hostname: string): boolean {
        if (this._config.allowedDomains.length === 0) {
            return true; // No restrictions if no allowed domains configured
        }
        
        return this._config.allowedDomains.some(allowed => 
            hostname === allowed || hostname.endsWith(`.${allowed}`)
        );
    }
    
    /**
     * Get secure protocol version
     */
    private static getSecureProtocol(): string {
        switch (this._config.minimumTLSVersion) {
            case 'TLSv1.3':
                return 'TLSv1_3_method';
            case 'TLSv1.2':
                return 'TLSv1_2_method';
            default:
                return 'TLSv1_2_method';
        }
    }
    
    /**
     * Log security violation
     */
    private static async logSecurityViolation(
        violation: string,
        service: string,
        target: string,
        userId?: string
    ): Promise<void> {
        await AuditLogger.logEvent({
            eventType: AuditEventType.SECURITY_VIOLATION,
            service,
            action: 'network_security_violation',
            result: 'failure',
            riskLevel: RiskLevel.HIGH,
            details: {
                violation,
                target: this.sanitizeUrl(target),
                userId: userId || 'default',
                metadata: { 
                    component: 'NetworkSecurityManager',
                    violationType: violation
                }
            }
        });
    }
    
    /**
     * Sanitize URL for logging (remove sensitive parts)
     */
    private static sanitizeUrl(url: string): string {
        try {
            const parsed = new URL(url);
            return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`;
        } catch {
            return 'invalid-url';
        }
    }
    
    /**
     * Load configuration from VS Code settings
     */
    private static loadConfiguration(): void {
        const config = vscode.workspace.getConfiguration('nexadev-ai-studio.security.network');
        
        this._config = {
            ...this.DEFAULT_CONFIG,
            enableCertificatePinning: config.get('enableCertificatePinning', this.DEFAULT_CONFIG.enableCertificatePinning),
            allowSelfSigned: config.get('allowSelfSigned', this.DEFAULT_CONFIG.allowSelfSigned),
            enableTLSValidation: config.get('enableTLSValidation', this.DEFAULT_CONFIG.enableTLSValidation),
            minimumTLSVersion: config.get('minimumTLSVersion', this.DEFAULT_CONFIG.minimumTLSVersion),
            connectionTimeout: config.get('connectionTimeout', this.DEFAULT_CONFIG.connectionTimeout),
            maxRedirects: config.get('maxRedirects', this.DEFAULT_CONFIG.maxRedirects)
        };
    }
    
    /**
     * Update network security configuration
     */
    static async updateConfiguration(newConfig: Partial<NetworkSecurityConfig>): Promise<void> {
        const config = vscode.workspace.getConfiguration('nexadev-ai-studio.security.network');
        
        for (const [key, value] of Object.entries(newConfig)) {
            if (value !== undefined) {
                await config.update(key, value, vscode.ConfigurationTarget.Global);
            }
        }
        
        this.loadConfiguration();
        
        await AuditLogger.logEvent({
            eventType: AuditEventType.CONFIG_UPDATE,
            action: 'network_security_config_update',
            result: 'success',
            riskLevel: RiskLevel.MEDIUM,
            details: {
                updatedFields: Object.keys(newConfig),
                metadata: { 
                    component: 'NetworkSecurityManager',
                    configUpdate: true
                }
            }
        });
    }
    
    /**
     * Get current configuration
     */
    static getConfiguration(): NetworkSecurityConfig {
        return { ...this._config };
    }
    
    /**
     * Test network connectivity and security
     */
    static async testConnection(url: string, service: string): Promise<NetworkSecurityResult> {
        return this.validateNetworkSecurity(url, service);
    }
}