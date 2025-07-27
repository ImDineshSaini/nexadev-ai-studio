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
            postgresql: SettingsManager_1.SettingsManager.getPostgreSQLConfig(),
            redis: SettingsManager_1.SettingsManager.getRedisConfig(),
            kubernetes: SettingsManager_1.SettingsManager.getKubernetesConfig(),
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
            // Save PostgreSQL config
            if (data.postgresql) {
                await SettingsManager_1.SettingsManager.setPostgreSQLConfig(data.postgresql);
            }
            // Save Redis config
            if (data.redis) {
                await SettingsManager_1.SettingsManager.setRedisConfig(data.redis);
            }
            // Save Kubernetes config
            if (data.kubernetes) {
                await SettingsManager_1.SettingsManager.setKubernetesConfig(data.kubernetes);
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
                case 'postgresql':
                    result = await ConfigValidator_1.ConfigValidator.testPostgreSQLConnection(data);
                    break;
                case 'redis':
                    result = await ConfigValidator_1.ConfigValidator.testRedisConnection(data);
                    break;
                case 'kubernetes':
                    result = await ConfigValidator_1.ConfigValidator.testKubernetesConnection(data);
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

        /* Tabs - Sidebar Layout */
        .tabs-container {
            display: flex;
            gap: 0;
            height: calc(100vh - 200px);
            min-height: 600px;
        }

        .tab-navigation {
            width: 240px;
            background: var(--background-secondary);
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-large) 0 0 var(--border-radius-large);
            padding: 16px 0;
            display: flex;
            flex-direction: column;
            overflow-y: auto;
        }

        .tab-button {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 12px 20px;
            margin: 2px 8px;
            border: none;
            background: none;
            color: var(--text-secondary);
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            border-radius: var(--border-radius-medium);
            transition: all 0.2s ease;
            white-space: nowrap;
            font-family: inherit;
            text-align: left;
            width: calc(100% - 16px);
        }

        .tab-button:hover {
            color: var(--text-primary);
            background: rgba(0, 120, 212, 0.08);
        }

        .tab-button.active {
            color: var(--primary-color);
            background: rgba(0, 120, 212, 0.12);
            font-weight: 600;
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
        .tab-icon.mongodb { background: linear-gradient(135deg, #13aa52 0%, #4caf50 100%); }
        .tab-icon.postgresql { background: linear-gradient(135deg, #336791 0%, #4e7ba7 100%); }
        .tab-icon.redis { background: linear-gradient(135deg, #dc382d 0%, #ff6b4d 100%); }
        .tab-icon.kubernetes { background: linear-gradient(135deg, #326ce5 0%, #1a73e8 100%); }
        .tab-icon.general { background: linear-gradient(135deg, #6264a7 0%, #8b5cf6 100%); }

        .tab-content-container {
            flex: 1;
            background: var(--surface-color);
            border: 1px solid var(--border-color);
            border-left: none;
            border-radius: 0 var(--border-radius-large) var(--border-radius-large) 0;
            overflow-y: auto;
        }

        .tab-content {
            display: none;
            padding: 32px;
            height: 100%;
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
        .tab-header-icon.mongodb { background: linear-gradient(135deg, #13aa52 0%, #4caf50 100%); }
        .tab-header-icon.postgresql { background: linear-gradient(135deg, #336791 0%, #4e7ba7 100%); }
        .tab-header-icon.redis { background: linear-gradient(135deg, #dc382d 0%, #ff6b4d 100%); }
        .tab-header-icon.kubernetes { background: linear-gradient(135deg, #326ce5 0%, #1a73e8 100%); }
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
                padding: 16px 8px;
            }
            
            .tabs-container {
                flex-direction: column;
                height: auto;
                min-height: auto;
            }
            
            .tab-navigation {
                width: 100%;
                flex-direction: row;
                border-radius: var(--border-radius-large) var(--border-radius-large) 0 0;
                border-bottom: 1px solid var(--border-color);
                padding: 8px;
                overflow-x: auto;
                scrollbar-width: none;
                -ms-overflow-style: none;
            }
            
            .tab-navigation::-webkit-scrollbar {
                display: none;
            }
            
            .tab-button {
                width: auto;
                margin: 2px;
                min-width: 120px;
            }
            
            .tab-content-container {
                border-left: 1px solid var(--border-color);
                border-radius: 0 0 var(--border-radius-large) var(--border-radius-large);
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
                    <div class="tab-icon mongodb">M</div>
                    MongoDB
                </button>
                <button class="tab-button" onclick="switchTab('postgresql')">
                    <div class="tab-icon postgresql">P</div>
                    PostgreSQL
                </button>
                <button class="tab-button" onclick="switchTab('redis')">
                    <div class="tab-icon redis">R</div>
                    Redis
                </button>
                <button class="tab-button" onclick="switchTab('kubernetes')">
                    <div class="tab-icon kubernetes">K</div>
                    Kubernetes
                </button>
                <button class="tab-button" onclick="switchTab('general')">
                    <div class="tab-icon general">S</div>
                    General Settings
                </button>
            </div>
            
            <!-- Tab Content Container -->
            <div class="tab-content-container">
            <!-- MongoDB Tab -->
            <div id="mongodb-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon mongodb">M</div>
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

            <!-- PostgreSQL Tab -->
            <div id="postgresql-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon postgresql">P</div>
                    <div class="tab-title">PostgreSQL Configuration</div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="postgresqlHost">Host <span class="required">*</span></label>
                        <input type="text" id="postgresqlHost" class="form-input" placeholder="localhost">
                        <div class="form-help">PostgreSQL server hostname or IP address</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="postgresqlPort">Port</label>
                        <input type="number" id="postgresqlPort" class="form-input" placeholder="5432" value="5432">
                        <div class="form-help">PostgreSQL server port (default 5432)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="postgresqlDatabase">Database <span class="required">*</span></label>
                        <input type="text" id="postgresqlDatabase" class="form-input" placeholder="mydb">
                        <div class="form-help">Database name to connect to</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="postgresqlSchema">Schema</label>
                        <input type="text" id="postgresqlSchema" class="form-input" placeholder="public">
                        <div class="form-help">Default schema (optional, defaults to public)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="postgresqlUsername">Username <span class="required">*</span></label>
                        <input type="text" id="postgresqlUsername" class="form-input" placeholder="postgres">
                        <div class="form-help">PostgreSQL username</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="postgresqlPassword">Password</label>
                        <input type="password" id="postgresqlPassword" class="form-input" placeholder="Optional">
                        <div class="form-help">PostgreSQL password (optional)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <div class="checkbox-group">
                            <input type="checkbox" id="postgresqlSslEnabled">
                            <label for="postgresqlSslEnabled">Enable SSL</label>
                        </div>
                        <div class="form-help">Enable SSL/TLS encrypted connection</div>
                    </div>
                    <div class="form-group">
                        <div class="checkbox-group">
                            <input type="checkbox" id="postgresqlSslRejectUnauthorized" checked>
                            <label for="postgresqlSslRejectUnauthorized">Reject Unauthorized SSL</label>
                        </div>
                        <div class="form-help">Reject self-signed certificates (recommended)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="postgresqlSslCa">SSL CA Certificate</label>
                        <input type="text" id="postgresqlSslCa" class="form-input" placeholder="-----BEGIN CERTIFICATE-----">
                        <div class="form-help">SSL Certificate Authority certificate (optional)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="postgresqlSslCert">SSL Client Certificate</label>
                        <input type="text" id="postgresqlSslCert" class="form-input" placeholder="-----BEGIN CERTIFICATE-----">
                        <div class="form-help">SSL client certificate (optional)</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="postgresqlSslKey">SSL Client Key</label>
                        <input type="text" id="postgresqlSslKey" class="form-input" placeholder="-----BEGIN PRIVATE KEY-----">
                        <div class="form-help">SSL client private key (optional)</div>
                    </div>
                </div>
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('postgresql')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="postgresqlTestResult" class="test-result"></div>
            </div>

            <!-- Redis Tab -->
            <div id="redis-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon redis">R</div>
                    <div class="tab-title">Redis Configuration</div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="redisHost">Host <span class="required">*</span></label>
                        <input type="text" id="redisHost" class="form-input" placeholder="localhost">
                        <div class="form-help">Redis server hostname or IP address</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="redisPort">Port</label>
                        <input type="number" id="redisPort" class="form-input" placeholder="6379" value="6379">
                        <div class="form-help">Redis server port (default 6379)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="redisDatabase">Database</label>
                        <input type="number" id="redisDatabase" class="form-input" placeholder="0" value="0" min="0" max="15">
                        <div class="form-help">Redis database number (0-15)</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="redisPassword">Password</label>
                        <input type="password" id="redisPassword" class="form-input" placeholder="Optional">
                        <div class="form-help">Redis password (if AUTH is enabled)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="redisKeyPrefix">Key Prefix</label>
                        <input type="text" id="redisKeyPrefix" class="form-input" placeholder="app:">
                        <div class="form-help">Optional prefix for all keys (useful for multi-tenant apps)</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="redisConnectionTimeout">Connection Timeout (ms)</label>
                        <input type="number" id="redisConnectionTimeout" class="form-input" placeholder="30000" value="30000">
                        <div class="form-help">Connection timeout in milliseconds</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <div class="checkbox-group">
                            <input type="checkbox" id="redisSslEnabled">
                            <label for="redisSslEnabled">Enable SSL</label>
                        </div>
                        <div class="form-help">Enable SSL/TLS encrypted connection</div>
                    </div>
                    <div class="form-group">
                        <div class="checkbox-group">
                            <input type="checkbox" id="redisSslRejectUnauthorized" checked>
                            <label for="redisSslRejectUnauthorized">Reject Unauthorized SSL</label>
                        </div>
                        <div class="form-help">Reject self-signed certificates (recommended)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="redisSslCa">SSL CA Certificate</label>
                        <input type="text" id="redisSslCa" class="form-input" placeholder="-----BEGIN CERTIFICATE-----">
                        <div class="form-help">SSL Certificate Authority certificate (optional)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="redisSslCert">SSL Client Certificate</label>
                        <input type="text" id="redisSslCert" class="form-input" placeholder="-----BEGIN CERTIFICATE-----">
                        <div class="form-help">SSL client certificate (optional)</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="redisSslKey">SSL Client Key</label>
                        <input type="text" id="redisSslKey" class="form-input" placeholder="-----BEGIN PRIVATE KEY-----">
                        <div class="form-help">SSL client private key (optional)</div>
                    </div>
                </div>
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('redis')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="redisTestResult" class="test-result"></div>
            </div>

            <!-- Kubernetes Tab -->
            <div id="kubernetes-tab" class="tab-content">
                <div class="tab-header">
                    <div class="tab-header-icon kubernetes">K</div>
                    <div class="tab-title">Kubernetes Configuration</div>
                </div>
                <div class="form-row single">
                    <div class="form-group">
                        <label class="form-label" for="kubernetesDefaultNamespace">Default Namespace</label>
                        <input type="text" id="kubernetesDefaultNamespace" class="form-input" placeholder="default">
                        <div class="form-help">Default namespace for kubectl operations (optional)</div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="kubernetesKubectlPath">kubectl Path</label>
                        <input type="text" id="kubernetesKubectlPath" class="form-input" placeholder="/usr/local/bin/kubectl">
                        <div class="form-help">Path to kubectl binary (optional, auto-detected if not specified)</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="kubernetesContext">Context</label>
                        <input type="text" id="kubernetesContext" class="form-input" placeholder="current context">
                        <div class="form-help">Kubernetes context to use (optional, uses current context if not specified)</div>
                    </div>
                </div>
                <div class="tab-actions">
                    <button class="btn btn-secondary" onclick="testConnection('kubernetes')">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        Test Connection
                    </button>
                </div>
                <div id="kubernetesTestResult" class="test-result"></div>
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

            // Load MongoDB config
            if (config.mongodb) {
                document.getElementById('mongodbUri').value = config.mongodb.uri || '';
                document.getElementById('mongodbDbName').value = config.mongodb.dbName || '';
                document.getElementById('mongodbUser').value = config.mongodb.user || '';
                document.getElementById('mongodbPassword').value = config.mongodb.password || '';
            }

            // Load PostgreSQL config
            if (config.postgresql) {
                document.getElementById('postgresqlHost').value = config.postgresql.host || '';
                document.getElementById('postgresqlPort').value = config.postgresql.port || 5432;
                document.getElementById('postgresqlDatabase').value = config.postgresql.database || '';
                document.getElementById('postgresqlSchema').value = config.postgresql.schema || 'public';
                document.getElementById('postgresqlUsername').value = config.postgresql.username || '';
                document.getElementById('postgresqlPassword').value = config.postgresql.password || '';
                document.getElementById('postgresqlSslEnabled').checked = config.postgresql.ssl?.enabled || false;
                document.getElementById('postgresqlSslRejectUnauthorized').checked = config.postgresql.ssl?.rejectUnauthorized !== false;
                document.getElementById('postgresqlSslCa').value = config.postgresql.ssl?.ca || '';
                document.getElementById('postgresqlSslCert').value = config.postgresql.ssl?.cert || '';
                document.getElementById('postgresqlSslKey').value = config.postgresql.ssl?.key || '';
            }

            // Load Redis config
            if (config.redis) {
                document.getElementById('redisHost').value = config.redis.host || '';
                document.getElementById('redisPort').value = config.redis.port || 6379;
                document.getElementById('redisDatabase').value = config.redis.database || 0;
                document.getElementById('redisPassword').value = config.redis.password || '';
                document.getElementById('redisKeyPrefix').value = config.redis.keyPrefix || '';
                document.getElementById('redisConnectionTimeout').value = config.redis.connectionTimeout || 30000;
                document.getElementById('redisSslEnabled').checked = config.redis.ssl?.enabled || false;
                document.getElementById('redisSslRejectUnauthorized').checked = config.redis.ssl?.rejectUnauthorized !== false;
                document.getElementById('redisSslCa').value = config.redis.ssl?.ca || '';
                document.getElementById('redisSslCert').value = config.redis.ssl?.cert || '';
                document.getElementById('redisSslKey').value = config.redis.ssl?.key || '';
            }

            // Load Kubernetes config
            if (config.kubernetes) {
                document.getElementById('kubernetesDefaultNamespace').value = config.kubernetes.defaultNamespace || '';
                document.getElementById('kubernetesKubectlPath').value = config.kubernetes.kubectlPath || '';
                document.getElementById('kubernetesContext').value = config.kubernetes.context || '';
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
                mongodb: {
                    uri: document.getElementById('mongodbUri').value.trim(),
                    dbName: document.getElementById('mongodbDbName').value.trim(),
                    user: document.getElementById('mongodbUser').value.trim(),
                    password: document.getElementById('mongodbPassword').value.trim()
                },
                postgresql: {
                    host: document.getElementById('postgresqlHost').value.trim(),
                    port: parseInt(document.getElementById('postgresqlPort').value) || 5432,
                    database: document.getElementById('postgresqlDatabase').value.trim(),
                    schema: document.getElementById('postgresqlSchema').value.trim() || 'public',
                    username: document.getElementById('postgresqlUsername').value.trim(),
                    password: document.getElementById('postgresqlPassword').value.trim(),
                    ssl: {
                        enabled: document.getElementById('postgresqlSslEnabled').checked,
                        rejectUnauthorized: document.getElementById('postgresqlSslRejectUnauthorized').checked,
                        ca: document.getElementById('postgresqlSslCa').value.trim() || undefined,
                        cert: document.getElementById('postgresqlSslCert').value.trim() || undefined,
                        key: document.getElementById('postgresqlSslKey').value.trim() || undefined
                    }
                },
                redis: {
                    host: document.getElementById('redisHost').value.trim(),
                    port: parseInt(document.getElementById('redisPort').value) || 6379,
                    database: parseInt(document.getElementById('redisDatabase').value) || 0,
                    password: document.getElementById('redisPassword').value.trim() || undefined,
                    keyPrefix: document.getElementById('redisKeyPrefix').value.trim() || undefined,
                    connectionTimeout: parseInt(document.getElementById('redisConnectionTimeout').value) || 30000,
                    ssl: {
                        enabled: document.getElementById('redisSslEnabled').checked,
                        rejectUnauthorized: document.getElementById('redisSslRejectUnauthorized').checked,
                        ca: document.getElementById('redisSslCa').value.trim() || undefined,
                        cert: document.getElementById('redisSslCert').value.trim() || undefined,
                        key: document.getElementById('redisSslKey').value.trim() || undefined
                    }
                },
                kubernetes: {
                    defaultNamespace: document.getElementById('kubernetesDefaultNamespace').value.trim() || undefined,
                    kubectlPath: document.getElementById('kubernetesKubectlPath').value.trim() || undefined,
                    context: document.getElementById('kubernetesContext').value.trim() || undefined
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
            if (!data.mongodb.uri && !data.mongodb.dbName) {
                delete data.mongodb;
            }
            if (!data.postgresql.host && !data.postgresql.database && !data.postgresql.username) {
                delete data.postgresql;
            }
            if (!data.redis.host) {
                delete data.redis;
            }
            if (!data.kubernetes.defaultNamespace && !data.kubernetes.kubectlPath && !data.kubernetes.context) {
                delete data.kubernetes;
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
                case 'postgresql':
                    data.host = document.getElementById('postgresqlHost').value.trim();
                    data.port = parseInt(document.getElementById('postgresqlPort').value) || 5432;
                    data.database = document.getElementById('postgresqlDatabase').value.trim();
                    data.schema = document.getElementById('postgresqlSchema').value.trim() || 'public';
                    data.username = document.getElementById('postgresqlUsername').value.trim();
                    data.password = document.getElementById('postgresqlPassword').value.trim();
                    data.ssl = {
                        enabled: document.getElementById('postgresqlSslEnabled').checked,
                        rejectUnauthorized: document.getElementById('postgresqlSslRejectUnauthorized').checked,
                        ca: document.getElementById('postgresqlSslCa').value.trim() || undefined,
                        cert: document.getElementById('postgresqlSslCert').value.trim() || undefined,
                        key: document.getElementById('postgresqlSslKey').value.trim() || undefined
                    };
                    break;
                case 'redis':
                    data.host = document.getElementById('redisHost').value.trim();
                    data.port = parseInt(document.getElementById('redisPort').value) || 6379;
                    data.database = parseInt(document.getElementById('redisDatabase').value) || 0;
                    data.password = document.getElementById('redisPassword').value.trim() || undefined;
                    data.keyPrefix = document.getElementById('redisKeyPrefix').value.trim() || undefined;
                    data.connectionTimeout = parseInt(document.getElementById('redisConnectionTimeout').value) || 30000;
                    data.ssl = {
                        enabled: document.getElementById('redisSslEnabled').checked,
                        rejectUnauthorized: document.getElementById('redisSslRejectUnauthorized').checked,
                        ca: document.getElementById('redisSslCa').value.trim() || undefined,
                        cert: document.getElementById('redisSslCert').value.trim() || undefined,
                        key: document.getElementById('redisSslKey').value.trim() || undefined
                    };
                    break;
                case 'kubernetes':
                    data.defaultNamespace = document.getElementById('kubernetesDefaultNamespace').value.trim() || undefined;
                    data.kubectlPath = document.getElementById('kubernetesKubectlPath').value.trim() || undefined;
                    data.context = document.getElementById('kubernetesContext').value.trim() || undefined;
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
            testConnection('mongodb');
            testConnection('postgresql');
            testConnection('redis');
            testConnection('kubernetes');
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