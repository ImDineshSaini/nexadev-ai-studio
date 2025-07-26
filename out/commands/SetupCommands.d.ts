import * as vscode from 'vscode';
export declare class SetupCommands {
    private static extensionContext;
    /**
     * Register all setup commands
     */
    static registerCommands(context: vscode.ExtensionContext): void;
    /**
     * Run setup wizard for all services
     */
    private static setupWizard;
    /**
     * Test all configured connections
     */
    private static testConnections;
    /**
     * Open VS Code settings for NexaDev AI Studio
     */
    private static openSettings;
    /**
     * Open unified settings panel
     */
    private static openSettingsPanel;
    /**
     * Check if initial setup is needed and prompt user
     */
    static checkInitialSetup(): Promise<void>;
}
//# sourceMappingURL=SetupCommands.d.ts.map