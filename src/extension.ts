import * as vscode from 'vscode';
import { SetupCommands } from './commands/SetupCommands';
import { SettingsManager } from './settings/SettingsManager';
import { SimpleSettingsManager } from './settings/SimpleSettingsManager';
import { ToolRegistry, JiraTool, ConfluenceTool, GitLabTool, GitHubTool, MongoDBTool, PostgreSQLTool, RedisTool, KubernetesTool, KubeTool } from './copilot';
import { AuditLogger, AuditEventType } from './security/AuditLogger';
import { SecurityHealthMonitor } from './security/SecurityHealthMonitor';
import { ThreatDetectionEngine } from './security/ThreatDetectionEngine';
import { SecurityDashboard } from './security/SecurityDashboard';

let toolRegistry: ToolRegistry;

/**
 * This method is called when the extension is activated
 */
export async function activate(context: vscode.ExtensionContext) {
    console.log('NexaDev AI Studio is now active - providing AI-powered developer intelligence!');

    // Initialize settings manager and security framework first
    await SettingsManager.initialize(context);
    
    // Initialize simple settings manager for credential storage
    SimpleSettingsManager.initialize(context.secrets);
    
    // Check what credentials are available on startup
    setTimeout(async () => {
        await SimpleSettingsManager.startupCheck();
    }, 500);
    
    // Register test command for credential debugging
    const testCredentialsCommand = vscode.commands.registerCommand('nexadev-ai-studio.testCredentials', async () => {
        try {
            console.log('[Extension] Testing credential storage...');
            
            // Test storing a sample credential
            await SimpleSettingsManager.storeCredentials('test', {
                url: 'https://test.example.com',
                token: 'test-token-' + Date.now()
            });
            
            // Test retrieving it
            const retrieved = await SimpleSettingsManager.retrieveCredentials('test');
            
            console.log('[Extension] Test credential stored and retrieved:', !!retrieved);
            
            // Show debug info
            await SimpleSettingsManager.debugShowAll();
            
            vscode.window.showInformationMessage('Credential test completed. Check output console for details.');
        } catch (error) {
            console.error('[Extension] Credential test failed:', error);
            vscode.window.showErrorMessage('Credential test failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
        }
    });
    
    context.subscriptions.push(testCredentialsCommand);

    // Initialize tool registry
    toolRegistry = new ToolRegistry(context);
    
    // Register setup commands
    SetupCommands.registerCommands(context);

    // Check if initial setup is needed
    setTimeout(() => {
        SetupCommands.checkInitialSetup();
    }, 1000); // Delay to avoid startup conflicts

    // Register copilot tools through the registry
    try {
        await registerCopilotTools();
        console.log('Copilot tools registered successfully through ToolRegistry');
    } catch (error) {
        console.error('Failed to register copilot tools:', error);
        vscode.window.showErrorMessage('Failed to initialize NexaDev AI Studio tools. Please check your configuration.');
    }

    // Initialize security systems
    try {
        await initializeSecurity(context);
        console.log('Security systems initialized successfully');
    } catch (error) {
        console.error('Failed to initialize security systems:', error);
    }

    // Register cleanup on deactivation
    context.subscriptions.push({
        dispose: () => {
            toolRegistry?.dispose();
            SecurityHealthMonitor.dispose();
            ThreatDetectionEngine.dispose();
        }
    });

    // Show activation message if configuration is ready
    SettingsManager.isSecureConfigurationReady().then(isReady => {
        if (isReady) {
            vscode.window.showInformationMessage(
                '🚀 NexaDev AI Studio is ready! Try #jira, #confluence, #gitlab, #github, #mongodb, #pg, #redis, #kubernetes, or #kube in Copilot Chat.',
                'Open Copilot Chat'
            ).then(selection => {
                if (selection === 'Open Copilot Chat') {
                    vscode.commands.executeCommand('workbench.panel.chat.view.copilot.focus');
                }
            });
        }
    }).catch(error => {
        console.error('Failed to check configuration readiness:', error);
    });
}

async function registerCopilotTools(): Promise<void> {
    // Register all copilot tools with custom configurations
    const tools = [
        { 
            tool: new JiraTool(), 
            config: { priority: 1, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        { 
            tool: new ConfluenceTool(), 
            config: { priority: 2, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        { 
            tool: new GitLabTool(), 
            config: { priority: 3, timeout: 25000, cacheEnabled: true, cacheTtl: 180000 }
        },
        { 
            tool: new GitHubTool(), 
            config: { priority: 3, timeout: 25000, cacheEnabled: true, cacheTtl: 180000 }
        },
        {
            tool: new MongoDBTool(),
            config: { priority: 4, timeout: 20000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new PostgreSQLTool(),
            config: { priority: 4, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        {
            tool: new RedisTool(),
            config: { priority: 4, timeout: 15000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new KubernetesTool(),
            config: { priority: 4, timeout: 30000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new KubeTool(),
            config: { priority: 4, timeout: 30000, cacheEnabled: false, cacheTtl: 0 }
        }
    ];

    for (const { tool, config } of tools) {
        await toolRegistry.registerTool(tool, config);
    }

    // Perform initial health check
    const healthResults = await toolRegistry.performHealthCheck();
    const healthyTools = Object.entries(healthResults).filter(([, isHealthy]) => isHealthy).length;
    const totalTools = Object.keys(healthResults).length;
    
    console.log(`Tool health check: ${healthyTools}/${totalTools} tools are healthy`);
    
    if (healthyTools < totalTools) {
        const unhealthyTools = Object.entries(healthResults)
            .filter(([, isHealthy]) => !isHealthy)
            .map(([toolId]) => toolId);
        console.warn('Unhealthy tools detected:', unhealthyTools);
    }

    // Log tool registration for audit
    await AuditLogger.logEvent({
        eventType: AuditEventType.SYSTEM_STARTUP,
        action: 'tool_registration',
        result: 'success',
        details: { 
            toolCount: totalTools, 
            healthyCount: healthyTools,
            healthResults 
        }
    });
}

async function initializeSecurity(context: vscode.ExtensionContext): Promise<void> {
    // Initialize audit logger first
    AuditLogger.initialize(context);
    
    // Log system startup
    await AuditLogger.logEvent({
        eventType: AuditEventType.SYSTEM_STARTUP,
        action: 'security_initialization',
        result: 'success'
    });

    // Initialize security dashboard
    SecurityDashboard.initialize(context);

    // Initialize security health monitor
    SecurityHealthMonitor.initialize(context);

    // Initialize threat detection engine  
    ThreatDetectionEngine.initialize(context);

    console.log('Security monitoring active: Health Monitor + Threat Detection');
}

/**
 * This method is called when the extension is deactivated
 */
export async function deactivate() {
    console.log('NexaDev AI Studio deactivating...');
    
    // Log shutdown for audit
    await AuditLogger.logEvent({
        eventType: AuditEventType.SYSTEM_SHUTDOWN,
        action: 'extension_deactivated',
        result: 'success'
    });
    
    if (toolRegistry) {
        await toolRegistry.dispose();
        console.log('Tool registry disposed');
    }

    SecurityHealthMonitor.dispose();
    console.log('Security health monitor disposed');

    ThreatDetectionEngine.dispose();
    console.log('Threat detection engine disposed');
    
    console.log('NexaDev AI Studio deactivated');
}