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
exports.SettingsWebview = void 0;
const vscode = __importStar(require("vscode"));
const SettingsManager_1 = require("../settings/SettingsManager");
const ConfigValidator_1 = require("../setup/ConfigValidator");
class SettingsWebview {
    static currentPanel;
    static show(context) {
        const columnToShowIn = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;
        if (SettingsWebview.currentPanel) {
            SettingsWebview.currentPanel.reveal(columnToShowIn);
            return;
        }
        SettingsWebview.currentPanel = vscode.window.createWebviewPanel('nexadevAiStudioSettings', 'NexaDev AI Studio Settings', columnToShowIn || vscode.ViewColumn.One, {
            enableScripts: true,
            retainContextWhenHidden: true,
            localResourceRoots: [context.extensionUri]
        });
        SettingsWebview.currentPanel.webview.html = this.getWebviewContent(context, SettingsWebview.currentPanel.webview);
        SettingsWebview.currentPanel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'save':
                    await this.handleSave(message.data);
                    break;
                case 'test':
                    await this.handleTest(message.service, message.data);
                    break;
                case 'loadConfig':
                    await this.sendCurrentConfig();
                    break;
                case 'openTokenPage':
                    await this.openTokenPage(message.service, message.url);
                    break;
            }
        }, undefined, context.subscriptions);
        SettingsWebview.currentPanel.onDidDispose(() => {
            SettingsWebview.currentPanel = undefined;
        }, null, context.subscriptions);
        // Load current configuration
        this.sendCurrentConfig();
    }
    static async sendCurrentConfig() {
        if (!SettingsWebview.currentPanel)
            return;
        const config = {
            jira: SettingsManager_1.SettingsManager.getJiraConfig(),
            confluence: SettingsManager_1.SettingsManager.getConfluenceConfig(),
            gitlab: SettingsManager_1.SettingsManager.getGitLabConfig(),
            mongodb: SettingsManager_1.SettingsManager.getMongoDBConfig(),
            general: SettingsManager_1.SettingsManager.getGeneralConfig()
        };
        SettingsWebview.currentPanel.webview.postMessage({
            command: 'configLoaded',
            data: config
        });
    }
    static async handleSave(data) {
        if (!SettingsWebview.currentPanel)
            return;
        try {
            // Save Jira config
            if (data.jira) {
                await SettingsManager_1.SettingsManager.setJiraConfig(data.jira);
            }
            // Save Confluence config
            if (data.confluence) {
                await SettingsManager_1.SettingsManager.setConfluenceConfig(data.confluence);
            }
            // Save GitLab config
            if (data.gitlab) {
                await SettingsManager_1.SettingsManager.setGitLabConfig(data.gitlab);
            }
            // Save MongoDB config
            if (data.mongodb) {
                await SettingsManager_1.SettingsManager.setMongoDBConfig(data.mongodb);
            }
            // Save general config
            if (data.general) {
                await SettingsManager_1.SettingsManager.setGeneralConfig(data.general);
            }
            SettingsWebview.currentPanel.webview.postMessage({
                command: 'saveResult',
                success: true,
                message: 'Settings saved successfully!'
            });
            // Show success message
            vscode.window.showInformationMessage('✅ NexaDev AI Studio settings saved successfully!');
        }
        catch (error) {
            SettingsWebview.currentPanel.webview.postMessage({
                command: 'saveResult',
                success: false,
                message: `Failed to save settings: ${error instanceof Error ? error.message : String(error)}`
            });
        }
    }
    static async handleTest(service, data) {
        if (!SettingsWebview.currentPanel)
            return;
        try {
            let result;
            switch (service) {
                case 'jira':
                    result = await ConfigValidator_1.ConfigValidator.testJiraConnection(data);
                    break;
                case 'confluence':
                    result = await ConfigValidator_1.ConfigValidator.testConfluenceConnection(data);
                    break;
                case 'gitlab':
                    result = await ConfigValidator_1.ConfigValidator.testGitLabConnection(data);
                    break;
                case 'mongodb':
                    result = await ConfigValidator_1.ConfigValidator.testMongoDBConnection(data);
                    break;
                default:
                    result = { success: false, message: 'Unknown service', details: '' };
            }
            SettingsWebview.currentPanel.webview.postMessage({
                command: 'testResult',
                service: service,
                result: result
            });
        }
        catch (error) {
            SettingsWebview.currentPanel.webview.postMessage({
                command: 'testResult',
                service: service,
                result: {
                    success: false,
                    message: 'Test failed',
                    details: error instanceof Error ? error.message : String(error)
                }
            });
        }
    }
    static async openTokenPage(service, url) {
        let tokenUrl = '';
        switch (service) {
            case 'jira':
            case 'confluence':
                tokenUrl = 'https://id.atlassian.com/manage-profile/security/api-tokens';
                break;
            case 'gitlab':
                tokenUrl = url ? `${url}/-/user_settings/personal_access_tokens` : 'https://gitlab.com/-/user_settings/personal_access_tokens';
                break;
        }
        if (tokenUrl) {
            vscode.env.openExternal(vscode.Uri.parse(tokenUrl));
            vscode.window.showInformationMessage(`${service} token page opened in browser. Generate your token and paste it back in the settings panel.`);
        }
    }
    static getWebviewContent(context, webview) {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaDev AI Studio Settings</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        :root {
            --primary-color: #0078d4;
            --primary-hover: #106ebe;
            --primary-pressed: #005a9e;
            --secondary-color: #f3f2f1;
            --secondary-hover: #edebe9;
            --border-color: #e1dfdd;
            --text-primary: var(--vscode-foreground);
            --text-secondary: var(--vscode-descriptionForeground);
            --background-primary: var(--vscode-editor-background);
            --background-secondary: var(--vscode-sideBar-background);
            --surface-color: var(--vscode-panel-background);
            --error-color: #d13438;
            --success-color: #107c10;
            --warning-color: #ff8c00;
            --shadow-light: 0 1px 2px rgba(0, 0, 0, 0.1);
            --shadow-medium: 0 2px 4px rgba(0, 0, 0, 0.12);
            --shadow-heavy: 0 4px 8px rgba(0, 0, 0, 0.16);
            --border-radius-small: 4px;
            --border-radius-medium: 6px;
            --border-radius-large: 8px;
        }

        body {
            font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
            font-size: 14px;
            line-height: 1.5;
            color: var(--text-primary);
            background: var(--background-primary);
            overflow-x: hidden;
        }

        .main-container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 32px 24px;
        }

        /* Header Section */
        .header {
            text-align: center;
            margin-bottom: 48px;
        }

        .header-icon {
            width: 64px;
            height: 64px;
            margin: 0 auto 16px;
            background: linear-gradient(135deg, var(--primary-color) 0%, #4a90e2 100%);
            border-radius: var(--border-radius-large);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: var(--shadow-medium);
        }

        .header-icon svg {
            width: 32px;
            height: 32px;
            fill: white;
        }

        .header-title {
            font-size: 28px;
            font-weight: 600;
            color: var(--text-primary);
            margin-bottom: 8px;
            letter-spacing: -0.02em;
        }

        .header-subtitle {
            font-size: 16px;
            color: var(--text-secondary);
            font-weight: 400;
        }

        /* Tabs */
        .tabs-container {
            margin-bottom: 32px;
        }

        .tab-navigation {
            display: flex;
            border-bottom: 1px solid var(--border-color);
            margin-bottom: 24px;
            overflow-x: auto;
        }

        .tab-button {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 12px 20px;
            border: none;
            background: none;
            color: var(--text-secondary);
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            border-bottom: 3px solid transparent;
            transition: all 0.2s ease;
            white-space: nowrap;
            font-family: inherit;
        }

        .tab-button:hover {
            color: var(--text-primary);
            background: rgba(0, 120, 212, 0.05);
        }

        .tab-button.active {
            color: var(--primary-color);
            border-bottom-color: var(--primary-color);
            background: rgba(0, 120, 212, 0.05);
        }

        .tab-icon {
            width: 20px;
            height: 20px;
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            font-weight: 600;
            color: white;
            flex-shrink: 0;
        }

        .tab-icon.jira { background: linear-gradient(135deg, #0052cc 0%, #2684ff 100%); }
        .tab-icon.confluence { background: linear-gradient(135deg, #172b4d 0%, #0052cc 100%); }
        .tab-icon.gitlab { background: linear-gradient(135deg, #fc6d26 0%, #fca326 100%); }
        .tab-icon.general { background: linear-gradient(135deg, #6264a7 0%, #8b5cf6 100%); }

        .tab-content {
            display: none;
            background: var(--surface-color);
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-large);
            padding: 32px;
            box-shadow: var(--shadow-light);
        }

        .tab-content.active {
            display: block;
        }

        .tab-header {
            display: flex;
            align-items: center;
            margin-bottom: 24px;
            padding-bottom: 16px;
            border-bottom: 1px solid var(--border-color);
        }

        .tab-header-icon {
            width: 32px;
            height: 32px;
            border-radius: var(--border-radius-medium);
            display: flex;
            align-items: center;
            justify-content: center;
            margin-right: 12px;
            font-size: 14px;
            font-weight: 600;
            color: white;
        }

        .tab-header-icon.jira { background: linear-gradient(135deg, #0052cc 0%, #2684ff 100%); }
        .tab-header-icon.confluence { background: linear-gradient(135deg, #172b4d 0%, #0052cc 100%); }
        .tab-header-icon.gitlab { background: linear-gradient(135deg, #fc6d26 0%, #fca326 100%); }
        .tab-header-icon.general { background: linear-gradient(135deg, #6264a7 0%, #8b5cf6 100%); }

        .tab-title {
            font-size: 20px;
            font-weight: 600;
            color: var(--text-primary);
        }

        /* Form Elements */
        .form-group {
            margin-bottom: 20px;
        }

        .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }

        .form-row.single {
            grid-template-columns: 1fr;
        }

        @media (max-width: 768px) {
            .form-row {
                grid-template-columns: 1fr;
            }
        }

        .form-label {
            display: block;
            font-size: 14px;
            font-weight: 500;
            color: var(--text-primary);
            margin-bottom: 6px;
        }

        .form-label .required {
            color: var(--error-color);
            margin-left: 2px;
        }

        .form-input {
            width: 100%;
            padding: 10px 12px;
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-small);
            background: var(--background-primary);
            color: var(--text-primary);
            font-size: 14px;
            font-family: inherit;
            transition: all 0.2s ease;
        }

        .form-input:focus {
            outline: none;
            border-color: var(--primary-color);
            box-shadow: 0 0 0 2px rgba(0, 120, 212, 0.2);
        }

        .form-input:hover:not(:focus) {
            border-color: var(--primary-hover);
        }

        .form-input::placeholder {
            color: var(--text-secondary);
        }

        .form-help {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 4px;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        /* Buttons */
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 10px 16px;
            border: none;
            border-radius: var(--border-radius-small);
            font-size: 14px;
            font-weight: 500;
            font-family: inherit;
            cursor: pointer;
            transition: all 0.15s ease;
            text-decoration: none;
            outline: none;
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .btn-primary {
            background: var(--primary-color);
            color: white;
            box-shadow: var(--shadow-light);
        }

        .btn-primary:hover:not(:disabled) {
            background: var(--primary-hover);
            box-shadow: var(--shadow-medium);
        }

        .btn-primary:active {
            background: var(--primary-pressed);
        }

        .btn-secondary {
            background: var(--surface-color);
            color: var(--text-primary);
            border: 1px solid var(--border-color);
        }

        .btn-secondary:hover:not(:disabled) {
            background: var(--secondary-hover);
            border-color: var(--primary-color);
        }

        .btn-link {
            background: none;
            color: var(--primary-color);
            padding: 4px 8px;
            font-size: 13px;
        }

        .btn-link:hover {
            background: rgba(0, 120, 212, 0.1);
            color: var(--primary-hover);
        }

        /* Action Buttons */
        .tab-actions {
            margin-top: 32px;
            padding-top: 24px;
            border-top: 1px solid var(--border-color);
            display: flex;
            justify-content: flex-end;
            gap: 12px;
        }

        .main-actions {
            display: flex;
            justify-content: center;
            gap: 16px;
            padding: 32px 24px;
            background: var(--surface-color);
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-large);
            box-shadow: var(--shadow-light);
        }

        /* Status Messages */
        .status-message {
            padding: 12px 16px;
            border-radius: var(--border-radius-medium);
            margin-bottom: 24px;
            font-weight: 500;
            display: none;
            border-left: 4px solid;
        }

        .status-success {
            background: rgba(16, 124, 16, 0.1);
            color: var(--success-color);
            border-left-color: var(--success-color);
        }

        .status-error {
            background: rgba(209, 52, 56, 0.1);
            color: var(--error-color);
            border-left-color: var(--error-color);
        }

        .status-info {
            background: rgba(255, 140, 0, 0.1);
            color: var(--warning-color);
            border-left-color: var(--warning-color);
        }

        .test-result {
            margin-top: 12px;
            padding: 10px 12px;
            border-radius: var(--border-radius-small);
            font-size: 13px;
            border-left: 3px solid;
            display: none;
        }

        /* Checkbox */
        .checkbox-group {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 12px;
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-small);
            background: var(--background-primary);
            transition: border-color 0.2s ease;
        }

        .checkbox-group:hover {
            border-color: var(--primary-color);
        }

        .checkbox-group input[type="checkbox"] {
            width: 16px;
            height: 16px;
            margin: 0;
            cursor: pointer;
        }

        .checkbox-group label {
            margin: 0;
            cursor: pointer;
            font-size: 14px;
        }

        /* Icons */
        .icon {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
        }

        /* Loading State */
        .loading {
            position: relative;
            pointer-events: none;
        }

        .loading::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(255, 255, 255, 0.7);
            border-radius: inherit;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        /* Responsive Design */
        @media (max-width: 768px) {
            .main-container {
                padding: 24px 16px;
            }
            
            .tab-navigation {
                overflow-x: auto;
                scrollbar-width: none;
                -ms-overflow-style: none;
            }
            
            .tab-navigation::-webkit-scrollbar {
                display: none;
            }
            
            .tab-content {
                padding: 24px 16px;
            }
            
            .tab-actions {
                flex-direction: column;
                align-items: stretch;
            }
            
            .main-actions {
                flex-direction: column;
                align-items: stretch;
            }
        }
    </style>
</head>
<body>
    <div class="main-container">
        <!-- Header -->
        <div class="header">
            <div class="header-icon">
                <svg viewBox="0 0 24 24">
                    <path d="M12 2L2 7v10c0 5.55 3.84 9.74 9 11 5.16-1.26 9-5.45 9-11V7l-10-5z"/>
                    <path d="M9 12l2 2 4-4"/>
                </svg>
            </div>
            <h1 class="header-title">NexaDev AI Studio</h1>
            <p class="header-subtitle">Configure your development intelligence platform</p>
        </div>

        <!-- Status Message -->
        <div id="statusMessage" class="status-message"></div>

        <!-- Tabs Container -->
        <div class="tabs-container">
            <!-- Tab Navigation -->
            <div class="tab-navigation">
                <button class="tab-button active" onclick="switchTab('jira')">
                    <div class="tab-icon jira">J</div>
                    Jira
                </button>
                <button class="tab-button" onclick="switchTab('confluence')">
                    <div class="tab-icon confluence">C</div>
                    Confluence
                </button>
                <button class="tab-button" onclick="switchTab('gitlab')">
                    <div class="tab-icon gitlab">G</div>
                    GitLab
                </button>
                <button class="tab-button" onclick="switchTab('mongodb')">
                    <div class="tab-icon" style="background: linear-gradient(135deg, #13aa52 0%, #4caf50 100%);">M</div>
                    MongoDB
                </button>
                <button class="tab-button" onclick="switchTab('general')">
                    <div class="tab-icon general">S</div>
                    General Settings
                </button>
            </div>
            <!-- MongoDB Tab -->
            <div id="mongodb-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon" style="background: linear-gradient(135deg, #13aa52 0%, #4caf50 100%);">M</div>
                    <div class="tab-title">MongoDB Configuration</div>
                </div>
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="mongodbUri">Connection URI <span class="required">*</span></label>
                        <input type="text" id="mongodbUri" class="form-input" placeholder="mongodb://localhost:27017">
                        <div class="form-help">Your MongoDB connection URI</div>
                    </div>
                </div>
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="mongodbDbName">Database Name <span class="required">*</span></label>
                        <input type="text" id="mongodbDbName" class="form-input" placeholder="mydatabase">
                        <div class="form-help">The database to use for queries</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="mongodbUser">Username</label>
                        <input type="text" id="mongodbUser" class="form-input" placeholder="Optional">
                        <div class="form-help">Optional: Username for authentication</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="mongodbPassword">Password</label>
                        <input type="password" id="mongodbPassword" class="form-input" placeholder="Optional">
                        <div class="form-help">Optional: Password for authentication</div>
                    </div>
                </div>
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('mongodb')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="mongodbTestResult" class="test-result"></div>
            </div>

            <!-- Jira Tab -->
            <div id="jira-tab" class="tab-content active">
                <div class="tab-header">
                    <div class="tab-header-icon jira">J</div>
                    <div class="tab-title">Jira Configuration</div>
                </div>
                
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="jiraUrl">
                            Instance URL <span class="required">*</span>
                        </label>
                        <input type="url" id="jiraUrl" class="form-input" placeholder="https://company.atlassian.net">
                        <div class="form-help">Your Jira instance URL</div>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="jiraEmail">
                            Email Address <span class="required">*</span>
                        </label>
                        <input type="email" id="jiraEmail" class="form-input" placeholder="user@company.com">
                        <div class="form-help">Your Jira account email</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="jiraToken">
                            API Token <span class="required">*</span>
                        </label>
                        <input type="password" id="jiraToken" class="form-input" placeholder="Your Jira API token">
                        <div class="form-help">
                            <button class="btn-link" onclick="openTokenPage('jira')">Generate token</button>
                            Create at Atlassian Account Settings
                        </div>
                    </div>
                </div>
                
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('jira')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="jiraTestResult" class="test-result"></div>
            </div>

            <!-- Confluence Tab -->
            <div id="confluence-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon confluence">C</div>
                    <div class="tab-title">Confluence Configuration</div>
                </div>
                
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="confluenceUrl">
                            Instance URL <span class="required">*</span>
                        </label>
                        <input type="url" id="confluenceUrl" class="form-input" placeholder="https://company.atlassian.net">
                        <div class="form-help">Your Confluence instance URL</div>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="confluenceEmail">
                            Email Address <span class="required">*</span>
                        </label>
                        <input type="email" id="confluenceEmail" class="form-input" placeholder="user@company.com">
                        <div class="form-help">Your Confluence account email</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="confluenceToken">
                            API Token <span class="required">*</span>
                        </label>
                        <input type="password" id="confluenceToken" class="form-input" placeholder="Your Confluence API token">
                        <div class="form-help">
                            <button class="btn-link" onclick="openTokenPage('confluence')">Generate token</button>
                            Same as Jira token for Atlassian Cloud
                        </div>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="confluenceSpace">Default Space</label>
                        <input type="text" id="confluenceSpace" class="form-input" placeholder="PROJ, TEAM, etc.">
                        <div class="form-help">Optional default space key for creating pages</div>
                    </div>
                </div>
                
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('confluence')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="confluenceTestResult" class="test-result"></div>
            </div>

            <!-- GitLab Tab -->
            <div id="gitlab-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon gitlab">G</div>
                    <div class="tab-title">GitLab Configuration</div>
                </div>
                
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="gitlabUrl">
                            Instance URL <span class="required">*</span>
                        </label>
                        <input type="url" id="gitlabUrl" class="form-input" placeholder="https://gitlab.com or https://gitlab.company.com">
                        <div class="form-help">Your GitLab instance URL</div>
                    </div>
                </div>
                
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="gitlabToken">
                            Personal Access Token <span class="required">*</span>
                        </label>
                        <input type="password" id="gitlabToken" class="form-input" placeholder="Your GitLab access token">
                        <div class="form-help">
                            <button class="btn-link" onclick="openTokenPage('gitlab', document.getElementById('gitlabUrl').value)">Generate token</button>
                            Requires "api" scope for full functionality
                        </div>
                    </div>
                </div>
                
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('gitlab')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="gitlabTestResult" class="test-result"></div>
            </div>

            <!-- General Settings Tab -->
            <div id="general-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon general">S</div>
                    <div class="tab-title">General Settings</div>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <div class="checkbox-group">
                            <input type="checkbox" id="enableLogging" checked>
                            <label for="enableLogging">Enable detailed logging</label>
                        </div>
                        <div class="form-help">Enable detailed logging for troubleshooting and debugging</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="cacheTimeout">Cache Timeout (seconds)</label>
                        <input type="number" id="cacheTimeout" class="form-input" value="300" min="0" max="3600" style="width: 140px;">
                        <div class="form-help">Cache timeout for API responses (0 to disable caching)</div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Main Actions -->
        <div class="main-actions">
            <button class="btn btn-primary" onclick="saveAllSettings()">
                <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/>
                </svg>
                Save Settings
            </button>
            <button class="btn btn-secondary" onclick="testAllConnections()">
                <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                Test All Connections
            </button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        // Request current configuration when page loads
        window.addEventListener('load', () => {
            vscode.postMessage({ command: 'loadConfig' });
        });

        // Handle messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            
            switch (message.command) {
                case 'configLoaded':
                    loadConfiguration(message.data);
                    break;
                case 'saveResult':
                    showStatus(message.success ? 'success' : 'error', message.message);
                    break;
                case 'testResult':
                    showTestResult(message.service, message.result);
                    break;
            }
        });

        function loadConfiguration(config) {
            // Load Jira config
            if (config.jira) {
                document.getElementById('jiraUrl').value = config.jira.url || '';
                document.getElementById('jiraEmail').value = config.jira.email || '';
                document.getElementById('jiraToken').value = config.jira.token || '';
            }

            // Load Confluence config
            if (config.confluence) {
                document.getElementById('confluenceUrl').value = config.confluence.url || '';
                document.getElementById('confluenceEmail').value = config.confluence.email || '';
                document.getElementById('confluenceToken').value = config.confluence.token || '';
                document.getElementById('confluenceSpace').value = config.confluence.defaultSpace || '';
            }

            // Load GitLab config
            if (config.gitlab) {
                document.getElementById('gitlabUrl').value = config.gitlab.url || '';
                document.getElementById('gitlabToken').value = config.gitlab.token || '';
            }

            // Load general config
            if (config.general) {
                document.getElementById('enableLogging').checked = config.general.enableLogging;
                document.getElementById('cacheTimeout').value = config.general.cacheTimeout;
            }
        }

        function saveAllSettings() {
            const data = {
                jira: {
                    url: document.getElementById('jiraUrl').value.trim(),
                    email: document.getElementById('jiraEmail').value.trim(),
                    token: document.getElementById('jiraToken').value.trim()
                },
                confluence: {
                    url: document.getElementById('confluenceUrl').value.trim(),
                    email: document.getElementById('confluenceEmail').value.trim(),
                    token: document.getElementById('confluenceToken').value.trim(),
                    defaultSpace: document.getElementById('confluenceSpace').value.trim()
                },
                gitlab: {
                    url: document.getElementById('gitlabUrl').value.trim(),
                    token: document.getElementById('gitlabToken').value.trim()
                },
                general: {
                    enableLogging: document.getElementById('enableLogging').checked,
                    cacheTimeout: parseInt(document.getElementById('cacheTimeout').value) || 300
                }
            };

            // Remove empty configurations
            if (!data.jira.url && !data.jira.email && !data.jira.token) {
                delete data.jira;
            }
            if (!data.confluence.url && !data.confluence.email && !data.confluence.token) {
                delete data.confluence;
            }
            if (!data.gitlab.url && !data.gitlab.token) {
                delete data.gitlab;
            }

            vscode.postMessage({ command: 'save', data: data });
        }

        function testConnection(service) {
            const data = {};
            switch (service) {
                case 'jira':
                    data.url = document.getElementById('jiraUrl').value.trim();
                    data.email = document.getElementById('jiraEmail').value.trim();
                    data.token = document.getElementById('jiraToken').value.trim();
                    break;
                case 'confluence':
                    data.url = document.getElementById('confluenceUrl').value.trim();
                    data.email = document.getElementById('confluenceEmail').value.trim();
                    data.token = document.getElementById('confluenceToken').value.trim();
                    data.defaultSpace = document.getElementById('confluenceSpace').value.trim();
                    break;
                case 'gitlab':
                    data.url = document.getElementById('gitlabUrl').value.trim();
                    data.token = document.getElementById('gitlabToken').value.trim();
                    break;
                case 'mongodb':
                    data.uri = document.getElementById('mongodbUri').value.trim();
                    data.dbName = document.getElementById('mongodbDbName').value.trim();
                    data.user = document.getElementById('mongodbUser').value.trim();
                    data.password = document.getElementById('mongodbPassword').value.trim();
                    break;
            }

            vscode.postMessage({ command: 'test', service: service, data: data });

            // Show loading state
            const resultDiv = document.getElementById(service + 'TestResult');
            resultDiv.style.display = 'block';
            resultDiv.className = 'test-result status-info';
            resultDiv.textContent = 'Testing connection...';
        }

        function testAllConnections() {
            testConnection('jira');
            testConnection('confluence');
            testConnection('gitlab');
        }

        function openTokenPage(service, url) {
            vscode.postMessage({ command: 'openTokenPage', service: service, url: url });
        }

        function showTestResult(service, result) {
            const resultDiv = document.getElementById(service + 'TestResult');
            resultDiv.style.display = 'block';
            
            if (result.success) {
                resultDiv.className = 'test-result status-success';
                resultDiv.textContent = \`✓ \${result.message}\` + (result.details ? \` - \${result.details}\` : '');
            } else {
                resultDiv.className = 'test-result status-error';
                resultDiv.textContent = \`✗ \${result.message}\` + (result.details ? \` - \${result.details}\` : '');
            }
        }

        function showStatus(type, message) {
            const statusDiv = document.getElementById('statusMessage');
            statusDiv.className = \`status-message status-\${type}\`;
            statusDiv.textContent = message;
            statusDiv.style.display = 'block';
            
            // Hide after 5 seconds
            setTimeout(() => {
                statusDiv.style.display = 'none';
            }, 5000);
        }

        function switchTab(tabName) {
            // Hide all tab contents
            const tabContents = document.querySelectorAll('.tab-content');
            tabContents.forEach(tab => {
                tab.classList.remove('active');
            });

            // Remove active class from all tab buttons
            const tabButtons = document.querySelectorAll('.tab-button');
            tabButtons.forEach(button => {
                button.classList.remove('active');
            });

            // Show the selected tab content
            const selectedTab = document.getElementById(tabName + '-tab');
            if (selectedTab) {
                selectedTab.classList.add('active');
            }

            // Add active class to the clicked tab button
            const selectedButton = document.querySelector(\`[onclick="switchTab('\${tabName}')"]\`);
            if (selectedButton) {
                selectedButton.classList.add('active');
            }
        }
    </script>
</body>
</html>`;
    }
}
exports.SettingsWebview = SettingsWebview;
//# sourceMappingURL=SettingsWebview.js.map