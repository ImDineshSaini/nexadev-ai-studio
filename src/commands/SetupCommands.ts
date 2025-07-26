import * as vscode from 'vscode';
import { SettingsManager } from '../settings/SettingsManager';
import { ConfigValidator } from '../setup/ConfigValidator';
import { SettingsWebview } from '../webview/SettingsWebview';

export class SetupCommands {
    private static extensionContext: vscode.ExtensionContext;

    /**
     * Register all setup commands
     */
    static registerCommands(context: vscode.ExtensionContext) {
        // Store context for later use
        this.extensionContext = context;
        
        // Register primary setup command (opens unified settings panel)
        const setupCommand = vscode.commands.registerCommand(
            'nexadev-ai-studio.setup',
            () => this.openSettingsPanel(context)
        );

        // Register setup wizard command (for step-by-step setup)
        const wizardCommand = vscode.commands.registerCommand(
            'nexadev-ai-studio.setup.wizard',
            () => this.setupWizard(context)
        );

        // Register test connections command
        const testCommand = vscode.commands.registerCommand(
            'nexadev-ai-studio.test.connections',
            () => this.testConnections()
        );

        // Register open settings command (VS Code settings)
        const settingsCommand = vscode.commands.registerCommand(
            'nexadev-ai-studio.open.settings',
            () => this.openSettings()
        );

        // Register settings panel command (unified UI)
        const settingsPanelCommand = vscode.commands.registerCommand(
            'nexadev-ai-studio.settings.panel',
            () => this.openSettingsPanel(context)
        );

        // Add to context subscriptions
        context.subscriptions.push(
            setupCommand,
            wizardCommand,
            testCommand,
            settingsCommand,
            settingsPanelCommand
        );
    }

    /**
     * Run setup wizard for all services
     */
    private static async setupWizard(context?: vscode.ExtensionContext): Promise<void> {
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

            if (!setupOption) return;

            switch (setupOption.option) {
                case 'panel':
                    if (context) {
                        this.openSettingsPanel(context);
                        // Show helpful message about the settings panel
                        setTimeout(() => {
                            vscode.window.showInformationMessage(
                                '💡 Tip: Use the Settings Panel to configure all services in one place with real-time connection testing!'
                            );
                        }, 1000);
                    }
                    break;
                case 'test':
                    await this.testConnections();
                    break;
            }

        } catch (error) {
            vscode.window.showErrorMessage(
                `Setup wizard failed: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    }

    /**
     * Test all configured connections
     */
    private static async testConnections(): Promise<void> {
        try {
            const validation = SettingsManager.validateConfig();
            
            if (!validation.isValid) {
                vscode.window.showWarningMessage(
                    'Configuration validation failed',
                    { detail: validation.errors.join('\n') },
                    'Configure Now'
                ).then(selection => {
                    if (selection === 'Configure Now') {
                        this.setupWizard();
                    }
                });
                return;
            }

            vscode.window.showInformationMessage('Testing connections...');
            
            const results = await ConfigValidator.testAllConnections();
            const messages: string[] = [];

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
                vscode.window.showWarningMessage(
                    'No services configured. Please run the setup wizard.',
                    'Setup Now'
                ).then(selection => {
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
            } else {
                vscode.window.showWarningMessage('Connection Test Results', { detail: summary });
            }

        } catch (error) {
            vscode.window.showErrorMessage(
                `Connection test failed: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    }

    /**
     * Open VS Code settings for NexaDev AI Studio
     */
    private static openSettings(): void {
        vscode.commands.executeCommand('workbench.action.openSettings', 'nexadev-ai-studio');
    }

    /**
     * Open unified settings panel
     */
    private static openSettingsPanel(context: vscode.ExtensionContext): void {
        SettingsWebview.show(context);
    }

    /**
     * Check if initial setup is needed and prompt user
     */
    static async checkInitialSetup(): Promise<void> {
        if (!SettingsManager.isConfigurationReady()) {
            const selection = await vscode.window.showInformationMessage(
                'Welcome to NexaDev AI Studio! Let\'s get you set up.',
                'Setup Now',
                'Later'
            );

            if (selection === 'Setup Now') {
                await this.setupWizard(this.extensionContext);
            }
        }
    }
}