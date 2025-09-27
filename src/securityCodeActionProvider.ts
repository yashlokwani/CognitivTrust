import * as vscode from 'vscode';
import { SemgrepScanner, SemgrepResult } from './semgrepScanner';
import { SecurityDiagnostics } from './securityDiagnostics';
import { GeminiCodeRefactor } from './geminiRefactor';
import { MetricsStorage } from './metricsStorage';

export class SecurityCodeActionProvider implements vscode.CodeActionProvider {
    private scanner: SemgrepScanner;
    private diagnostics: SecurityDiagnostics;
    private geminiRefactor: GeminiCodeRefactor;
    private metricsStorage: MetricsStorage;
    
    constructor(scanner: SemgrepScanner, diagnostics: SecurityDiagnostics, metricsStorage: MetricsStorage) {
        this.scanner = scanner;
        this.diagnostics = diagnostics;
        this.geminiRefactor = new GeminiCodeRefactor();
        this.metricsStorage = metricsStorage;
    }
    
    async provideCodeActions(
        document: vscode.TextDocument,
        range: vscode.Range | vscode.Selection,
        context: vscode.CodeActionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.CodeAction[]> {
        console.log('provideCodeActions called');
        console.log('Context diagnostics:', context.diagnostics.length);
        
        const codeActions: vscode.CodeAction[] = [];
        
        try {
        
        // Get diagnostics for this range
        const relevantDiagnostics = context.diagnostics.filter(diagnostic => 
            diagnostic.source === 'SecureCode'
        );
        
        console.log('Relevant SecureCode diagnostics:', relevantDiagnostics.length);
        
        for (const diagnostic of relevantDiagnostics) {
            try {
                const semgrepResult = (diagnostic as any).semgrepResult as SemgrepResult;
                console.log('Processing diagnostic:', diagnostic.message, 'SemgrepResult:', !!semgrepResult);
                
                if (!semgrepResult) {
                    console.log('No semgrepResult found, skipping diagnostic');
                    continue;
                }
                
                // Create fix action if we have a suggestion
                try {
                    const fixSuggestion = this.scanner.getFixSuggestion(semgrepResult);
                    console.log('Fix suggestion for', semgrepResult.check_id, ':', !!fixSuggestion);
                    if (fixSuggestion) {
                        const fixAction = this.createFixAction(document, diagnostic, semgrepResult, fixSuggestion);
                        if (fixAction) {
                            console.log('Adding fix action for:', semgrepResult.check_id);
                            codeActions.push(fixAction);
                        }
                    }
                } catch (error) {
                    console.error('Error creating fix action:', error);
                }
                
                // Create AI refactoring action if available
                try {
                    const config = vscode.workspace.getConfiguration('securecode');
                    const isAiEnabled = config.get('enableAiRefactoring');
                    console.log('AI Refactoring enabled:', isAiEnabled);
                    
                    if (isAiEnabled) {
                        const aiAction = this.createAiRefactorAction(document, diagnostic, semgrepResult);
                        if (aiAction) {
                            console.log('Adding AI refactor action for:', semgrepResult.check_id);
                            codeActions.push(aiAction);
                        } else {
                            console.log('Failed to create AI refactor action');
                        }
                    } else {
                        console.log('AI refactoring is disabled in settings');
                    }
                } catch (error) {
                    console.error('Error creating AI refactor action:', error);
                }
                
                // Always create an info action
                try {
                    const infoAction = this.createInfoAction(semgrepResult);
                    codeActions.push(infoAction);
                    console.log('Added info action for:', semgrepResult.check_id);
                } catch (error) {
                    console.error('Error creating info action:', error);
                }
                
            } catch (error) {
                console.error('Error processing diagnostic:', error);
            }
        }
        
        } catch (error) {
            console.error('Error in provideCodeActions:', error);
        }
        
        console.log('Total code actions returned:', codeActions.length);
        codeActions.forEach((action, index) => {
            console.log(`Action ${index}:`, action.title, 'Kind:', action.kind?.value);
        });
        
        return codeActions;
    }
    
    private createFixAction(
        document: vscode.TextDocument,
        diagnostic: vscode.Diagnostic,
        result: SemgrepResult,
        fixSuggestion: string
    ): vscode.CodeAction | null {
        // Create user-friendly titles for different security issues
        const fixTitle = this.getFixTitle(result.check_id);
        const action = new vscode.CodeAction(
            fixTitle,
            vscode.CodeActionKind.QuickFix
        );
        
        action.diagnostics = [diagnostic];
        action.isPreferred = true;
        
        // Create the edit
        const edit = new vscode.WorkspaceEdit();
        
        try {
            const range = diagnostic.range;
            
            // Special handling for different types of fixes
            switch (result.check_id) {
                case 'hardcoded-api-key-simple':
                case 'hardcoded-password-simple':
                case 'hardcoded-jwt-secret':
                    this.applySecretFix(edit, document, range, fixSuggestion);
                    break;
                case 'missing-authorization':
                case 'admin-route-no-auth':
                    this.applyAuthFix(edit, document, range, fixSuggestion);
                    break;
                case 'outdated-dependency':
                    this.applyDependencyFix(edit, document, result, fixSuggestion);
                    break;
                default:
                    // Generic replacement
                    edit.replace(document.uri, range, fixSuggestion);
                    break;
            }
            
            action.edit = edit;
            
            // Add command to rescan after fix is applied
            action.command = {
                command: 'securecode.rescanAfterFix',
                title: 'Rescan After Fix',
                arguments: [document.uri]
            };
            
            return action;
        } catch (error) {
            console.error('Error creating fix action:', error);
            return null;
        }
    }
    
    private applySecretFix(
        edit: vscode.WorkspaceEdit,
        document: vscode.TextDocument,
        range: vscode.Range,
        fixSuggestion: string
    ): void {
        // Get the original text to understand the context
        const originalText = document.getText(range);
        
        // Try to preserve the assignment structure
        if (originalText.includes('=')) {
            const parts = originalText.split('=');
            if (parts.length >= 2) {
                const variablePart = parts[0].trim();
                const newValue = `${variablePart} = ${fixSuggestion}`;
                edit.replace(document.uri, range, newValue);
                return;
            }
        }
        
        // Fallback to direct replacement
        edit.replace(document.uri, range, fixSuggestion);
    }
    
    private applyAuthFix(
        edit: vscode.WorkspaceEdit,
        document: vscode.TextDocument,
        range: vscode.Range,
        fixSuggestion: string
    ): void {
        // Insert authorization check before the current line
        const line = range.start.line;
        const insertPosition = new vscode.Position(line, 0);
        edit.insert(document.uri, insertPosition, fixSuggestion + '\n');
    }
    
    private applyDependencyFix(
        edit: vscode.WorkspaceEdit,
        document: vscode.TextDocument,
        result: SemgrepResult,
        fixSuggestion: string
    ): void {
        // For dependency fixes, we need to update package.json
        // This is a simplified implementation
        const range = new vscode.Range(result.start.line - 1, 0, result.end.line - 1, 1000);
        const comment = `\n// TODO: ${fixSuggestion}\n`;
        edit.insert(document.uri, range.start, comment);
    }
    
    private getFixTitle(checkId: string): string {
        switch (checkId) {
            case 'hardcoded-api-key-simple':
                return '🔧 Fix: Replace hardcoded API key with environment variable';
            case 'hardcoded-password-simple':
                return '🔧 Fix: Replace hardcoded password with environment variable';
            case 'hardcoded-jwt-secret':
                return '🔧 Fix: Replace hardcoded JWT secret with environment variable';
            case 'missing-authorization':
                return '🔧 Fix: Add authorization middleware';
            case 'admin-route-no-auth':
                return '🔧 Fix: Add admin authorization check';
            default:
                return `🔧 Fix: ${checkId}`;
        }
    }

    private createAiRefactorAction(
        document: vscode.TextDocument,
        diagnostic: vscode.Diagnostic,
        result: SemgrepResult
    ): vscode.CodeAction | null {
        console.log('Creating AI refactor action for:', result.check_id);
        
        const action = new vscode.CodeAction(
            `🤖 AI Refactor: ${result.check_id}`,
            vscode.CodeActionKind.Refactor
        );
        
        action.diagnostics = [diagnostic];
        action.command = {
            command: 'securecode.aiRefactor',
            title: 'AI-Powered Refactoring',
            arguments: [document.uri, diagnostic.range, result]
        };
        
        console.log('AI refactor action created successfully');
        return action;
    }

    private createInfoAction(result: SemgrepResult): vscode.CodeAction {
        const action = new vscode.CodeAction(
            `ℹ️ Learn more about: ${result.check_id}`,
            vscode.CodeActionKind.Empty
        );
        
        action.command = {
            command: 'securecode.showSecurityInfo',
            title: 'Show Security Information',
            arguments: [result]
        };
        
        return action;
    }
}

// Register the rescan command
export function registerRescanCommand(context: vscode.ExtensionContext, scanner: SemgrepScanner, diagnostics: SecurityDiagnostics, metricsStorage: MetricsStorage) {
    const rescanCommand = vscode.commands.registerCommand('securecode.rescanAfterFix', async (documentUri: vscode.Uri) => {
        try {
            const document = await vscode.workspace.openTextDocument(documentUri);
            const results = await scanner.scanFile(document.fileName);
            diagnostics.updateDiagnostics(document, results);
            
            if (results.length === 0) {
                vscode.window.showInformationMessage('✅ Security issue fixed! No issues found.');
            } else {
                vscode.window.showWarningMessage(`⚠️ ${results.length} security issue(s) still remain.`);
            }
        } catch (error) {
            console.error('Error rescanning after fix:', error);
            vscode.window.showErrorMessage(`Error rescanning: ${error}`);
        }
    });
    
    const showInfoCommand = vscode.commands.registerCommand('securecode.showSecurityInfo', (result: SemgrepResult) => {
        showSecurityInfoPanel(result);
    });
    
    context.subscriptions.push(rescanCommand, showInfoCommand);
}

function showSecurityInfoPanel(result: SemgrepResult): void {
    const panel = vscode.window.createWebviewPanel(
        'securityInfo',
        `Security Info: ${result.check_id}`,
        vscode.ViewColumn.Beside,
        {
            enableScripts: true
        }
    );
    
    panel.webview.html = getSecurityInfoWebviewContent(result);
}

function getSecurityInfoWebviewContent(result: SemgrepResult): string {
    const severity = (result.severity || 'warning').toLowerCase();
    const severityColor = severity === 'error' ? '#f14c4c' : severity === 'warning' ? '#ff8c00' : '#0080ff';
    
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Information</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            line-height: 1.6;
        }
        .severity {
            color: ${severityColor};
            font-weight: bold;
            text-transform: uppercase;
        }
        .info-box {
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textBlockQuote-border);
            padding: 15px;
            margin: 15px 0;
        }
        .code-box {
            background-color: var(--vscode-textCodeBlock-background);
            padding: 10px;
            border-radius: 5px;
            font-family: monospace;
            margin: 10px 0;
        }
        h1, h2, h3 {
            color: var(--vscode-textLink-foreground);
        }
    </style>
</head>
<body>
    <h1>🔒 Security Issue Details</h1>
    
    <div class="info-box">
        <h3>Issue Type: ${result.check_id}</h3>
        <p><strong>Severity:</strong> <span class="severity">${result.severity}</span></p>
        <p><strong>Message:</strong> ${result.message}</p>
        <p><strong>File:</strong> ${result.path}</p>
        <p><strong>Location:</strong> Line ${result.start.line}, Column ${result.start.col}</p>
    </div>
    
    ${getSecurityGuidance(result.check_id)}
    
    <div class="info-box">
        <h3>Next Steps</h3>
        <ol>
            <li>Review the highlighted code carefully</li>
            <li>Apply the suggested fix using the Quick Fix action</li>
            <li>Test your changes thoroughly</li>
            <li>Consider adding security tests</li>
        </ol>
    </div>
</body>
</html>`;
}

function getSecurityGuidance(checkId: string): string {
    switch (checkId) {
        case 'hardcoded-secret':
            return `
            <div class="info-box">
                <h3>🔐 Hardcoded Secrets</h3>
                <p>Hardcoded secrets in source code pose a significant security risk. They can be exposed through:</p>
                <ul>
                    <li>Version control systems</li>
                    <li>Build logs</li>
                    <li>Error messages</li>
                    <li>Code sharing</li>
                </ul>
                <h4>Best Practices:</h4>
                <ul>
                    <li>Use environment variables for secrets</li>
                    <li>Use secure secret management services</li>
                    <li>Never commit secrets to version control</li>
                    <li>Rotate secrets regularly</li>
                </ul>
            </div>`;
        
        case 'missing-authorization':
            return `
            <div class="info-box">
                <h3>🛡️ Missing Authorization</h3>
                <p>Missing authorization checks can lead to:</p>
                <ul>
                    <li>Unauthorized access to sensitive data</li>
                    <li>Privilege escalation attacks</li>
                    <li>Data breaches</li>
                </ul>
                <h4>Best Practices:</h4>
                <ul>
                    <li>Implement proper authentication</li>
                    <li>Use role-based access control (RBAC)</li>
                    <li>Validate user permissions for each action</li>
                    <li>Follow principle of least privilege</li>
                </ul>
            </div>`;
        
        case 'outdated-dependency':
            return `
            <div class="info-box">
                <h3>📦 Outdated Dependencies</h3>
                <p>Outdated dependencies may contain known vulnerabilities:</p>
                <ul>
                    <li>Security vulnerabilities (CVEs)</li>
                    <li>Bug fixes and stability improvements</li>
                    <li>Performance enhancements</li>
                </ul>
                <h4>Best Practices:</h4>
                <ul>
                    <li>Regularly update dependencies</li>
                    <li>Use automated dependency scanning</li>
                    <li>Subscribe to security advisories</li>
                    <li>Test updates thoroughly</li>
                </ul>
            </div>`;
        
        default:
            return `
            <div class="info-box">
                <h3>🔍 Security Issue</h3>
                <p>This security issue requires attention. Please review the code and apply appropriate security measures.</p>
                <h4>General Security Tips:</h4>
                <ul>
                    <li>Follow secure coding practices</li>
                    <li>Validate all user inputs</li>
                    <li>Use principle of least privilege</li>
                    <li>Keep dependencies up to date</li>
                </ul>
            </div>`;
    }
}