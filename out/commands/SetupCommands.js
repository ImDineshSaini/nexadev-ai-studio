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
exports.SetupCommands = void 0;
const vscode = __importStar(require("vscode"));
const SettingsManager_1 = require("../settings/SettingsManager");
const ConfigValidator_1 = require("../setup/ConfigValidator");
const SettingsWebview_1 = require("../webview/SettingsWebview");
class SetupCommands {
    static extensionContext;
    /**
     * Register all setup commands
     */
    static registerCommands(context) {
        // Store context for later use
        this.extensionContext = context;
        // Register primary setup command (opens unified settings panel)
        const setupCommand = vscode.commands.registerCommand('nexadev-ai-studio.setup', () => this.openSettingsPanel(context));
        // Register setup wizard command (for step-by-step setup)
        const wizardCommand = vscode.commands.registerCommand('nexadev-ai-studio.setup.wizard', () => this.setupWizard(context));
        // Register test connections command
        const testCommand = vscode.commands.registerCommand('nexadev-ai-studio.test.connections', () => this.testConnections());
        // Register open settings command (VS Code settings)
        const settingsCommand = vscode.commands.registerCommand('nexadev-ai-studio.open.settings', () => this.openSettings());
        // Register settings panel command (unified UI)
        const settingsPanelCommand = vscode.commands.registerCommand('nexadev-ai-studio.settings.panel', () => this.openSettingsPanel(context));
        // Add to context subscriptions
        context.subscriptions.push(setupCommand, wizardCommand, testCommand, settingsCommand, settingsPanelCommand);
    }
    /**
     * Run setup wizard for all services
     */
    static async setupWizard(context) {
        try {
            const welcomeMessage = 'Welcome to NexaDev AI Studio! How would you like to configure your connections?';
            const setupOption = await vscode.window.showQuickPick([
                {
                    label: '⚡ Settings Panel (Recommended)',
                    description: 'Configure all services in one unified interface with live testing',
                    option: 'panel'
                },
                {
                    label: '🔍 Test Existing Connections',
                    description: 'Test your current configuration',
                    option: 'test'
                }
            ], {
                placeHolder: welcomeMessage,
                ignoreFocusOut: true
            });
            if (!setupOption)
                return;
            switch (setupOption.option) {
                case 'panel':
                    if (context) {
                        this.openSettingsPanel(context);
                        // Show helpful message about the settings panel
                        setTimeout(() => {
                            vscode.window.showInformationMessage('💡 Tip: Use the Settings Panel to configure all services in one place with real-time connection testing!');
                        }, 1000);
                    }
                    break;
                case 'test':
                    await this.testConnections();
                    break;
            }
        }
        catch (error) {
            vscode.window.showErrorMessage(`Setup wizard failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Test all configured connections
     */
    static async testConnections() {
        try {
            const validation = SettingsManager_1.SettingsManager.validateConfig();
            if (!validation.isValid) {
                vscode.window.showWarningMessage('Configuration validation failed', { detail: validation.errors.join('\n') }, 'Configure Now').then(selection => {
                    if (selection === 'Configure Now') {
                        this.setupWizard();
                    }
                });
                return;
            }
            vscode.window.showInformationMessage('Testing connections...');
            const results = await ConfigValidator_1.ConfigValidator.testAllConnections();
            const messages = [];
            if (results.jira) {
                const status = results.jira.success ? '✅' : '❌';
                messages.push(`${status} Jira: ${results.jira.message}`);
            }
            if (results.confluence) {
                const status = results.confluence.success ? '✅' : '❌';
                messages.push(`${status} Confluence: ${results.confluence.message}`);
            }
            if (results.gitlab) {
                const status = results.gitlab.success ? '✅' : '❌';
                messages.push(`${status} GitLab: ${results.gitlab.message}`);
            }
            if (messages.length === 0) {
                vscode.window.showWarningMessage('No services configured. Please run the setup wizard.', 'Setup Now').then(selection => {
                    if (selection === 'Setup Now') {
                        this.setupWizard();
                    }
                });
                return;
            }
            const allSuccessful = Object.values(results).every(result => result?.success);
            const summary = messages.join('\n');
            if (allSuccessful) {
                vscode.window.showInformationMessage('Connection Test Results', { detail: summary });
            }
            else {
                vscode.window.showWarningMessage('Connection Test Results', { detail: summary });
            }
        }
        catch (error) {
            vscode.window.showErrorMessage(`Connection test failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Open VS Code settings for NexaDev AI Studio
     */
    static openSettings() {
        vscode.commands.executeCommand('workbench.action.openSettings', 'nexadev-ai-studio');
    }
    /**
     * Open unified settings panel
     */
    static openSettingsPanel(context) {
        SettingsWebview_1.SettingsWebview.show(context);
    }
    /**
     * Check if initial setup is needed and prompt user
     */
    static async checkInitialSetup() {
        if (!SettingsManager_1.SettingsManager.isConfigurationReady()) {
            const selection = await vscode.window.showInformationMessage('Welcome to NexaDev AI Studio! Let\'s get you set up.', 'Setup Now', 'Later');
            if (selection === 'Setup Now') {
                await this.setupWizard(this.extensionContext);
            }
        }
    }
}
exports.SetupCommands = SetupCommands;
//# sourceMappingURL=SetupCommands.js.map