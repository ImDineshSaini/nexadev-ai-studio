import * as vscode from 'vscode';
import { SetupCommands } from './commands/SetupCommands';
import { SettingsManager } from './settings/SettingsManager';
import { ToolRegistry, JiraTool, ConfluenceTool, GitLabTool, InnerSourceTool, GitHubTool, MongoDBTool, PostgreSQLTool, RedisTool, KubernetesTool, KubeTool } from './copilot';

let toolRegistry: ToolRegistry;

/**
 * This method is called when the extension is activated
 */
export async function activate(context: vscode.ExtensionContext) {
    console.log('NexaDev AI Studio is now active - providing AI-powered developer intelligence!');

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

    // Register cleanup on deactivation
    context.subscriptions.push({
        dispose: () => toolRegistry?.dispose()
    });

    // Show activation message if configuration is ready
    if (SettingsManager.isConfigurationReady()) {
        vscode.window.showInformationMessage(
            '🚀 NexaDev AI Studio is ready! Try @jira, @confluence, @gitlab, @github, @mongodb, @postgresql, @redis, @kubernetes, or @kube in Copilot Chat.',
            'Open Copilot Chat'
        ).then(selection => {
            if (selection === 'Open Copilot Chat') {
                vscode.commands.executeCommand('workbench.panel.chat.view.copilot.focus');
            }
        });
    }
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
            tool: new InnerSourceTool(), 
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
}

/**
 * This method is called when the extension is deactivated
 */
export async function deactivate() {
    console.log('NexaDev AI Studio deactivating...');
    
    if (toolRegistry) {
        await toolRegistry.dispose();
        console.log('Tool registry disposed');
    }
    
    console.log('NexaDev AI Studio deactivated');
}