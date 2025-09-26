import * as vscode from 'vscode';
import { SemgrepScanner } from './semgrepScanner';
import { PromptEnrichment } from './promptEnrichment';
import { SecurityDiagnostics } from './securityDiagnostics';
import { SecurityCodeActionProvider, registerRescanCommand } from './securityCodeActionProvider';

let scanner: SemgrepScanner;
let promptEnrichment: PromptEnrichment;
let diagnostics: SecurityDiagnostics;
let codeActionProvider: SecurityCodeActionProvider;

export function activate(context: vscode.ExtensionContext) {
    console.log('SecureCode Assistant is now active!');
    
    // Initialize components
    scanner = new SemgrepScanner(context);
    promptEnrichment = new PromptEnrichment();
    diagnostics = new SecurityDiagnostics();
    codeActionProvider = new SecurityCodeActionProvider(scanner, diagnostics);
    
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
    
    // Register code action provider
    const codeActionProviderDisposable = vscode.languages.registerCodeActionsProvider(
        ['javascript', 'typescript', 'python', 'java'],
        codeActionProvider,
        {
            providedCodeActionKinds: [vscode.CodeActionKind.QuickFix]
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
        const config = vscode.workspace.getConfiguration('securecode');
        if (config.get('autoScanOnSave')) {
            await scanFile(document);
        }
    });
    
    // Monitor text changes for prompt enrichment
    const onTextChangeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document && event.contentChanges.length > 0) {
            promptEnrichment.onTextChange(event);
        }
    });
    
    // Register rescan command
    registerRescanCommand(context, scanner, diagnostics);
    
    // Add to subscriptions
    context.subscriptions.push(
        scanCurrentFileCommand,
        scanWorkspaceCommand,
        codeActionProviderDisposable,
        hoverProviderDisposable,
        onSaveDisposable,
        onTextChangeDisposable,
        diagnostics
    );
}

async function scanFile(document: vscode.TextDocument) {
    try {
        vscode.window.showInformationMessage('Scanning file for security issues...');
        
        const results = await scanner.scanFile(document.fileName);
        diagnostics.updateDiagnostics(document, results);
        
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
    try {
        vscode.window.showInformationMessage('Scanning workspace for security issues...');
        
        // Get all relevant files in workspace
        const files = await vscode.workspace.findFiles(
            '**/*.{js,ts,py,java}',
            '**/node_modules/**'
        );
        
        let totalIssues = 0;
        
        for (const file of files) {
            const document = await vscode.workspace.openTextDocument(file);
            const results = await scanner.scanFile(document.fileName);
            diagnostics.updateDiagnostics(document, results);
            totalIssues += results.length;
        }
        
        if (totalIssues > 0) {
            vscode.window.showWarningMessage(`Found ${totalIssues} security issue(s) across workspace`);
        } else {
            vscode.window.showInformationMessage('No security issues found in workspace!');
        }
    } catch (error) {
        console.error('Error scanning workspace:', error);
        vscode.window.showErrorMessage(`Error scanning workspace: ${error}`);
    }
}

export function deactivate() {
    console.log('SecureCode Assistant deactivated');
}