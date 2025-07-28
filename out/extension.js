"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const SetupCommands_1 = require("./commands/SetupCommands");
const SettingsManager_1 = require("./settings/SettingsManager");
const SimpleSettingsManager_1 = require("./settings/SimpleSettingsManager");
const copilot_1 = require("./copilot");
const AuditLogger_1 = require("./security/AuditLogger");
const SecurityHealthMonitor_1 = require("./security/SecurityHealthMonitor");
const ThreatDetectionEngine_1 = require("./security/ThreatDetectionEngine");
const SecurityDashboard_1 = require("./security/SecurityDashboard");
let toolRegistry;
/**
 * This method is called when the extension is activated
 */
async function activate(context) {
    console.log('NexaDev AI Studio is now active - providing AI-powered developer intelligence!');
    // Initialize settings manager and security framework first
    await SettingsManager_1.SettingsManager.initialize(context);
    // Initialize simple settings manager for credential storage
    SimpleSettingsManager_1.SimpleSettingsManager.initialize(context.secrets);
    // Check what credentials are available on startup
    setTimeout(async () => {
        await SimpleSettingsManager_1.SimpleSettingsManager.startupCheck();
    }, 500);
    // Register test command for credential debugging
    const testCredentialsCommand = vscode.commands.registerCommand('nexadev-ai-studio.testCredentials', async () => {
        try {
            console.log('[Extension] Testing credential storage...');
            // Test storing a sample credential
            await SimpleSettingsManager_1.SimpleSettingsManager.storeCredentials('test', {
                url: 'https://test.example.com',
                token: 'test-token-' + Date.now()
            });
            // Test retrieving it
            const retrieved = await SimpleSettingsManager_1.SimpleSettingsManager.retrieveCredentials('test');
            console.log('[Extension] Test credential stored and retrieved:', !!retrieved);
            // Show debug info
            await SimpleSettingsManager_1.SimpleSettingsManager.debugShowAll();
            vscode.window.showInformationMessage('Credential test completed. Check output console for details.');
        }
        catch (error) {
            console.error('[Extension] Credential test failed:', error);
            vscode.window.showErrorMessage('Credential test failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
        }
    });
    context.subscriptions.push(testCredentialsCommand);
    // Initialize tool registry
    toolRegistry = new copilot_1.ToolRegistry(context);
    // Register setup commands
    SetupCommands_1.SetupCommands.registerCommands(context);
    // Check if initial setup is needed
    setTimeout(() => {
        SetupCommands_1.SetupCommands.checkInitialSetup();
    }, 1000); // Delay to avoid startup conflicts
    // Register copilot tools through the registry
    try {
        await registerCopilotTools();
        console.log('Copilot tools registered successfully through ToolRegistry');
    }
    catch (error) {
        console.error('Failed to register copilot tools:', error);
        vscode.window.showErrorMessage('Failed to initialize NexaDev AI Studio tools. Please check your configuration.');
    }
    // Initialize security systems
    try {
        await initializeSecurity(context);
        console.log('Security systems initialized successfully');
    }
    catch (error) {
        console.error('Failed to initialize security systems:', error);
    }
    // Register cleanup on deactivation
    context.subscriptions.push({
        dispose: () => {
            toolRegistry?.dispose();
            SecurityHealthMonitor_1.SecurityHealthMonitor.dispose();
            ThreatDetectionEngine_1.ThreatDetectionEngine.dispose();
        }
    });
    // Show activation message if configuration is ready
    SettingsManager_1.SettingsManager.isSecureConfigurationReady().then(isReady => {
        if (isReady) {
            vscode.window.showInformationMessage('🚀 NexaDev AI Studio is ready! Try #jira, #confluence, #gitlab, #github, #mongodb, #pg, #redis, #kubernetes, or #kube in Copilot Chat.', 'Open Copilot Chat').then(selection => {
                if (selection === 'Open Copilot Chat') {
                    vscode.commands.executeCommand('workbench.panel.chat.view.copilot.focus');
                }
            });
        }
    }).catch(error => {
        console.error('Failed to check configuration readiness:', error);
    });
}
async function registerCopilotTools() {
    // Register all copilot tools with custom configurations
    const tools = [
        {
            tool: new copilot_1.JiraTool(),
            config: { priority: 1, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        {
            tool: new copilot_1.ConfluenceTool(),
            config: { priority: 2, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        {
            tool: new copilot_1.GitLabTool(),
            config: { priority: 3, timeout: 25000, cacheEnabled: true, cacheTtl: 180000 }
        },
        {
            tool: new copilot_1.GitHubTool(),
            config: { priority: 3, timeout: 25000, cacheEnabled: true, cacheTtl: 180000 }
        },
        {
            tool: new copilot_1.MongoDBTool(),
            config: { priority: 4, timeout: 20000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new copilot_1.PostgreSQLTool(),
            config: { priority: 4, timeout: 30000, cacheEnabled: true, cacheTtl: 300000 }
        },
        {
            tool: new copilot_1.RedisTool(),
            config: { priority: 4, timeout: 15000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new copilot_1.KubernetesTool(),
            config: { priority: 4, timeout: 30000, cacheEnabled: false, cacheTtl: 0 }
        },
        {
            tool: new copilot_1.KubeTool(),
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
    await AuditLogger_1.AuditLogger.logEvent({
        eventType: AuditLogger_1.AuditEventType.SYSTEM_STARTUP,
        action: 'tool_registration',
        result: 'success',
        details: {
            toolCount: totalTools,
            healthyCount: healthyTools,
            healthResults
        }
    });
}
async function initializeSecurity(context) {
    // Initialize audit logger first
    AuditLogger_1.AuditLogger.initialize(context);
    // Log system startup
    await AuditLogger_1.AuditLogger.logEvent({
        eventType: AuditLogger_1.AuditEventType.SYSTEM_STARTUP,
        action: 'security_initialization',
        result: 'success'
    });
    // Initialize security dashboard
    SecurityDashboard_1.SecurityDashboard.initialize(context);
    // Initialize security health monitor
    SecurityHealthMonitor_1.SecurityHealthMonitor.initialize(context);
    // Initialize threat detection engine  
    ThreatDetectionEngine_1.ThreatDetectionEngine.initialize(context);
    console.log('Security monitoring active: Health Monitor + Threat Detection');
}
/**
 * This method is called when the extension is deactivated
 */
async function deactivate() {
    console.log('NexaDev AI Studio deactivating...');
    // Log shutdown for audit
    await AuditLogger_1.AuditLogger.logEvent({
        eventType: AuditLogger_1.AuditEventType.SYSTEM_SHUTDOWN,
        action: 'extension_deactivated',
        result: 'success'
    });
    if (toolRegistry) {
        await toolRegistry.dispose();
        console.log('Tool registry disposed');
    }
    SecurityHealthMonitor_1.SecurityHealthMonitor.dispose();
    console.log('Security health monitor disposed');
    ThreatDetectionEngine_1.ThreatDetectionEngine.dispose();
    console.log('Threat detection engine disposed');
    console.log('NexaDev AI Studio deactivated');
}
//# sourceMappingURL=extension.js.map