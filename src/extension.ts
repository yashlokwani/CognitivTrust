import * as vscode from 'vscode';
import { SemgrepScanner, SemgrepResult } from './semgrepScanner';
import { PromptEnrichment } from './promptEnrichment';
import { SecurityDiagnostics } from './securityDiagnostics';
import { SecurityCodeActionProvider, registerRescanCommand } from './securityCodeActionProvider';
import { GeminiCodeRefactor } from './geminiRefactor';
import { MetricsStorage } from './metricsStorage';

let scanner: SemgrepScanner;
let promptEnrichment: PromptEnrichment;
let diagnostics: SecurityDiagnostics;
let codeActionProvider: SecurityCodeActionProvider;
let geminiRefactor: GeminiCodeRefactor;
let metricsStorage: MetricsStorage;

export function activate(context: vscode.ExtensionContext) {
    console.log('🎯 SecureCode Assistant is now active!');
    console.log('📁 Extension context storageUri:', context.storageUri?.fsPath);
    console.log('🔧 Workspace folders:', vscode.workspace.workspaceFolders?.map(f => f.uri.fsPath));
    
    // Initialize components
    scanner = new SemgrepScanner(context);
    promptEnrichment = new PromptEnrichment();
    diagnostics = new SecurityDiagnostics();
    metricsStorage = new MetricsStorage(context);
    codeActionProvider = new SecurityCodeActionProvider(scanner, diagnostics, metricsStorage);
    geminiRefactor = new GeminiCodeRefactor();
    
    // Register commands
    const scanCurrentFileCommand = vscode.commands.registerCommand('securecode.scanCurrentFile', async () => {
        const activeEditor = vscode.window.activeTextEditor;
        if (activeEditor) {
            await scanFile(activeEditor.document);
        } else {
            vscode.window.showInformationMessage('No active file to scan');
        }
    });
    
    const scanWorkspaceCommand = vscode.commands.registerCommand('securecode.scanWorkspace', async () => {
        await scanWorkspace();
    });

    // Register AI refactor command
    const aiRefactorCommand = vscode.commands.registerCommand('securecode.aiRefactor', async (
        documentUri: vscode.Uri,
        range: vscode.Range,
        securityIssue: SemgrepResult
    ) => {
        await handleAiRefactor(documentUri, range, securityIssue);
    });

    // Register metrics commands
    const showMetricsCommand = vscode.commands.registerCommand('securecode.showMetrics', async () => {
        await metricsStorage.showMetricsDashboard();
    });

    const exportMetricsCommand = vscode.commands.registerCommand('securecode.exportMetrics', async () => {
        try {
            const exportPath = await metricsStorage.exportMetrics();
            vscode.window.showInformationMessage(`Metrics exported to: ${exportPath}`, 'Open Folder')
                .then(selection => {
                    if (selection === 'Open Folder') {
                        vscode.env.openExternal(vscode.Uri.file(require('path').dirname(exportPath)));
                    }
                });
        } catch (error) {
            vscode.window.showErrorMessage(`Export failed: ${error}`);
        }
    });
    
    // Register code action provider
    const codeActionProviderDisposable = vscode.languages.registerCodeActionsProvider(
        ['javascript', 'typescript', 'python', 'java'],
        codeActionProvider,
        {
            providedCodeActionKinds: [
                vscode.CodeActionKind.QuickFix, 
                vscode.CodeActionKind.Refactor,
                vscode.CodeActionKind.Empty
            ]
        }
    );
    
    // Register hover provider for prompt enrichment
    const hoverProviderDisposable = vscode.languages.registerHoverProvider(
        ['javascript', 'typescript', 'python', 'java'],
        {
            provideHover(document, position) {
                return promptEnrichment.provideHover(document, position);
            }
        }
    );
    
    // Auto-scan on save
    const onSaveDisposable = vscode.workspace.onDidSaveTextDocument(async (document) => {
        console.log('📄 File saved:', document.fileName);
        console.log('📋 File language:', document.languageId);
        console.log('📏 File length:', document.getText().length, 'characters');
        
        const config = vscode.workspace.getConfiguration('securecode');
        const autoScanEnabled = config.get('autoScanOnSave');
        console.log('🔧 Auto-scan setting:', autoScanEnabled);
        
        // Check if this is a supported file type
        const supportedLanguages = ['javascript', 'typescript', 'python', 'java'];
        const isSupported = supportedLanguages.includes(document.languageId);
        console.log('✅ File type supported:', isSupported, `(${document.languageId})`);
        
        if (autoScanEnabled && isSupported) {
            console.log('🚀 Starting auto-scan for:', document.fileName);
            await scanFile(document);
        } else if (!autoScanEnabled) {
            console.log('⏸️ Auto-scan disabled, skipping scan');
        } else if (!isSupported) {
            console.log('🚫 File type not supported for scanning:', document.languageId);
        }
    });
    
    // Monitor text changes for prompt enrichment
    const onTextChangeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document && event.contentChanges.length > 0) {
            promptEnrichment.onTextChange(event);
        }
    });

    // Monitor configuration changes to re-initialize Gemini
    const onConfigChangeDisposable = vscode.workspace.onDidChangeConfiguration(async (event) => {
        if (event.affectsConfiguration('securecode.geminiApiKey')) {
            console.log('🔄 Gemini API key configuration changed, re-initializing...');
            await geminiRefactor.reinitialize();
            console.log('✅ Gemini re-initialization complete');
        }
    });
    
    // Register rescan command
    registerRescanCommand(context, scanner, diagnostics, metricsStorage);
    
    // Add to subscriptions
    context.subscriptions.push(
        scanCurrentFileCommand,
        scanWorkspaceCommand,
        aiRefactorCommand,
        showMetricsCommand,
        exportMetricsCommand,
        codeActionProviderDisposable,
        hoverProviderDisposable,
        onSaveDisposable,
        onTextChangeDisposable,
        onConfigChangeDisposable,
        diagnostics
    );
}

async function scanFile(document: vscode.TextDocument) {
    const startTime = Date.now();
    try {
        vscode.window.showInformationMessage('Scanning file for security issues...');
        
        const results = await scanner.scanFile(document.fileName);
        diagnostics.updateDiagnostics(document, results);
        
        // Record metrics
        const scanDuration = Date.now() - startTime;
        await metricsStorage.recordScan(document.fileName, results, scanDuration);
        
        const issueCount = results.length;
        if (issueCount > 0) {
            vscode.window.showWarningMessage(`Found ${issueCount} security issue(s) in ${document.fileName}`);
        } else {
            vscode.window.showInformationMessage('No security issues found!');
        }
    } catch (error) {
        console.error('Error scanning file:', error);
        vscode.window.showErrorMessage(`Error scanning file: ${error}`);
    }
}

async function scanWorkspace() {
    const startTime = Date.now();
    
    try {
        // Get all relevant files in workspace
        const files = await vscode.workspace.findFiles(
            '**/*.{js,ts,py,java}',
            '**/node_modules/**'
        );

        if (files.length === 0) {
            vscode.window.showInformationMessage('No supported files found in workspace (js, ts, py, java)');
            return;
        }

        // Show progress with cancellation support
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "SecureCode Workspace Scan",
            cancellable: true
        }, async (progress, token) => {
            let totalIssues = 0;
            let filesScanned = 0;
            let totalScanTime = 0;
            const fileResults = new Map<string, any[]>();
            
            progress.report({ 
                message: `Found ${files.length} files to scan...`,
                increment: 0 
            });

            for (let i = 0; i < files.length; i++) {
                if (token.isCancellationRequested) {
                    vscode.window.showWarningMessage('Workspace scan cancelled by user');
                    return;
                }

                const file = files[i];
                const fileName = file.fsPath;
                const relativePath = vscode.workspace.asRelativePath(file);
                
                progress.report({ 
                    message: `Scanning ${relativePath} (${i + 1}/${files.length})`,
                    increment: (100 / files.length) 
                });

                try {
                    const fileScanStart = Date.now();
                    const document = await vscode.workspace.openTextDocument(file);
                    const results = await scanner.scanFile(document.fileName);
                    const fileScanTime = Date.now() - fileScanStart;
                    
                    // Update diagnostics and record scan
                    diagnostics.updateDiagnostics(document, results);
                    await metricsStorage.recordScan(fileName, results, fileScanTime);
                    
                    // Track results
                    totalIssues += results.length;
                    filesScanned++;
                    totalScanTime += fileScanTime;
                    
                    if (results.length > 0) {
                        fileResults.set(relativePath, results);
                    }
                    
                    // Small delay to prevent overwhelming the system
                    await new Promise(resolve => setTimeout(resolve, 100));
                } catch (error) {
                    console.error(`Error scanning ${fileName}:`, error);
                    // Continue with other files even if one fails
                }
            }

            // Show comprehensive results
            const scanDuration = Date.now() - startTime;
            await showWorkspaceScanResults(
                filesScanned, 
                totalIssues, 
                scanDuration, 
                totalScanTime, 
                fileResults
            );
        });
        
    } catch (error) {
        console.error('Error scanning workspace:', error);
        vscode.window.showErrorMessage(`Error scanning workspace: ${error}`);
    }
}

async function showWorkspaceScanResults(
    filesScanned: number,
    totalIssues: number,
    scanDuration: number,
    totalScanTime: number,
    fileResults: Map<string, any[]>
) {
    // Create results summary panel
    const panel = vscode.window.createWebviewPanel(
        'workspaceScanResults',
        '📊 Workspace Scan Results',
        vscode.ViewColumn.One,
        {
            enableScripts: true
        }
    );

    panel.webview.html = getWorkspaceScanResultsContent(
        filesScanned,
        totalIssues,
        scanDuration,
        totalScanTime,
        fileResults
    );

    // Show notification based on results
    if (totalIssues > 0) {
        const action = await vscode.window.showWarningMessage(
            `🔍 Workspace scan complete: Found ${totalIssues} security issue(s) in ${filesScanned} files`,
            'View Details',
            'Show Metrics'
        );
        
        if (action === 'Show Metrics') {
            await metricsStorage.showMetricsDashboard();
        } else if (action === 'View Details') {
            // Panel is already open, just focus it
            panel.reveal();
        }
    } else {
        vscode.window.showInformationMessage(
            `✅ Workspace scan complete: No security issues found in ${filesScanned} files! Great job! 🎉`
        );
    }
}

function getWorkspaceScanResultsContent(
    filesScanned: number,
    totalIssues: number,
    scanDuration: number,
    totalScanTime: number,
    fileResults: Map<string, any[]>
): string {
    const fileResultsArray = Array.from(fileResults.entries());
    const avgTimePerFile = filesScanned > 0 ? (totalScanTime / filesScanned).toFixed(0) : '0';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Workspace Scan Results</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            line-height: 1.6;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid var(--vscode-textBlockQuote-border);
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 30px;
        }
        .summary-card {
            background-color: var(--vscode-textBlockQuote-background);
            border: 1px solid var(--vscode-textBlockQuote-border);
            border-radius: 8px;
            padding: 15px;
            text-align: center;
        }
        .summary-value {
            font-size: 1.5em;
            font-weight: bold;
            color: var(--vscode-textLink-foreground);
        }
        .summary-label {
            color: var(--vscode-descriptionForeground);
            font-size: 0.9em;
        }
        .file-results {
            background-color: var(--vscode-textCodeBlock-background);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .file-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px 0;
            border-bottom: 1px solid var(--vscode-textBlockQuote-border);
        }
        .file-item:last-child {
            border-bottom: none;
        }
        .file-name {
            font-family: var(--vscode-editor-font-family);
            font-weight: bold;
        }
        .issue-badge {
            background-color: var(--vscode-errorForeground);
            color: white;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 0.8em;
        }
        .no-issues {
            text-align: center;
            color: var(--vscode-descriptionForeground);
            font-style: italic;
            padding: 40px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔍 Workspace Security Scan Results</h1>
        <p>Complete analysis of your workspace security status</p>
    </div>

    <div class="summary">
        <div class="summary-card">
            <div class="summary-value">${filesScanned}</div>
            <div class="summary-label">Files Scanned</div>
        </div>
        <div class="summary-card">
            <div class="summary-value">${totalIssues}</div>
            <div class="summary-label">Issues Found</div>
        </div>
        <div class="summary-card">
            <div class="summary-value">${(scanDuration / 1000).toFixed(1)}s</div>
            <div class="summary-label">Total Scan Time</div>
        </div>
        <div class="summary-card">
            <div class="summary-value">${avgTimePerFile}ms</div>
            <div class="summary-label">Avg Time/File</div>
        </div>
    </div>

    <div class="file-results">
        <h3>📁 Files with Security Issues</h3>
        ${fileResultsArray.length > 0 ? 
            fileResultsArray.map(([fileName, results]) => `
                <div class="file-item">
                    <span class="file-name">${fileName}</span>
                    <span class="issue-badge">${results.length} issue${results.length !== 1 ? 's' : ''}</span>
                </div>
            `).join('') :
            '<div class="no-issues">🎉 No security issues found! Your code is secure!</div>'
        }
    </div>

    ${totalIssues > 0 ? `
        <div style="text-align: center; margin-top: 30px;">
            <p>💡 <strong>Next Steps:</strong></p>
            <ul style="text-align: left; max-width: 500px; margin: 0 auto;">
                <li>Check the Problems panel for detailed issue locations</li>
                <li>Use Quick Fix (Ctrl+.) or AI Refactor options</li>
                <li>Run individual file scans for focused analysis</li>
                <li>View metrics dashboard for detailed insights</li>
            </ul>
        </div>
    ` : ''}
</body>
</html>`;
}

async function handleAiRefactor(
    documentUri: vscode.Uri,
    range: vscode.Range,
    securityIssue: SemgrepResult
) {
    try {
        // Check if Gemini is configured
        if (!(await geminiRefactor.isConfigured())) {
            await geminiRefactor.showApiKeySetup();
            return;
        }

        const document = await vscode.workspace.openTextDocument(documentUri);
        
        // Show progress
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "AI Refactoring",
            cancellable: false
        }, async (progress) => {
            progress.report({ message: "Analyzing security issue..." });
            
            // Get the code section to refactor (with some context)
            const startLine = Math.max(0, range.start.line - 2);
            const endLine = Math.min(document.lineCount - 1, range.end.line + 2);
            const contextRange = new vscode.Range(startLine, 0, endLine, Number.MAX_SAFE_INTEGER);
            const codeToRefactor = document.getText(contextRange);
            
            progress.report({ message: "Generating secure code..." });
            
            // Get AI refactoring suggestion
            const result = await geminiRefactor.refactorCode(
                codeToRefactor,
                securityIssue,
                document.languageId
            );
            
            if (result.success) {
                // Show the refactoring result in a webview
                showRefactoringResult(result, document, contextRange);
            } else {
                vscode.window.showErrorMessage(`AI Refactoring failed: ${result.error || 'Unknown error'}`);
            }
        });
        
    } catch (error) {
        console.error('AI refactor error:', error);
        vscode.window.showErrorMessage(`AI refactoring failed: ${error}`);
    }
}

function showRefactoringResult(
    result: any,
    document: vscode.TextDocument,
    range: vscode.Range
) {
    const panel = vscode.window.createWebviewPanel(
        'aiRefactoringResult',
        '🤖 AI Security Refactoring',
        vscode.ViewColumn.Beside,
        {
            enableScripts: true
        }
    );

    panel.webview.html = getRefactoringWebviewContent(result);
    
    // Handle messages from the webview
    panel.webview.onDidReceiveMessage(async (message) => {
        switch (message.command) {
            case 'applyRefactoring':
                const edit = new vscode.WorkspaceEdit();
                edit.replace(document.uri, range, result.refactoredCode);
                await vscode.workspace.applyEdit(edit);
                
                // Rescan after applying changes
                const newResults = await scanner.scanFile(document.fileName);
                diagnostics.updateDiagnostics(document, newResults);
                
                vscode.window.showInformationMessage('✅ AI refactoring applied successfully!');
                panel.dispose();
                break;
        }
    });
}

function getRefactoringWebviewContent(result: any): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Refactoring Result</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            line-height: 1.6;
        }
        .header {
            color: var(--vscode-textLink-foreground);
            border-bottom: 2px solid var(--vscode-textBlockQuote-border);
            padding-bottom: 10px;
            margin-bottom: 20px;
        }
        .code-block {
            background-color: var(--vscode-textCodeBlock-background);
            border: 1px solid var(--vscode-textBlockQuote-border);
            border-radius: 4px;
            padding: 15px;
            margin: 10px 0;
            font-family: var(--vscode-editor-font-family);
            white-space: pre-wrap;
            overflow-x: auto;
        }
        .improvement-list {
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid #4CAF50;
            padding: 15px;
            margin: 15px 0;
        }
        .apply-btn {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
            margin-top: 20px;
        }
        .apply-btn:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🤖 AI Security Refactoring</h1>
    </div>
    
    <h3>📝 Explanation:</h3>
    <p>${result.explanation}</p>
    
    <h3>🔒 Security Improvements:</h3>
    <div class="improvement-list">
        <ul>
            ${result.securityImprovements.map((improvement: string) => `<li>${improvement}</li>`).join('')}
        </ul>
    </div>
    
    <h3>📜 Original Code:</h3>
    <div class="code-block">${escapeHtml(result.originalCode)}</div>
    
    <h3>✨ Refactored Code:</h3>
    <div class="code-block">${escapeHtml(result.refactoredCode)}</div>
    
    <button class="apply-btn" onclick="applyRefactoring()">
        ✅ Apply Refactoring
    </button>
    
    <script>
        const vscode = acquireVsCodeApi();
        
        function applyRefactoring() {
            vscode.postMessage({
                command: 'applyRefactoring'
            });
        }
    </script>
</body>
</html>`;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export function deactivate() {
    console.log('SecureCode Assistant deactivated');
}