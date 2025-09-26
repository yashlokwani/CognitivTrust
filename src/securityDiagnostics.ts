import * as vscode from 'vscode';
import { SemgrepResult } from './semgrepScanner';

export class SecurityDiagnostics {
    private diagnosticCollection: vscode.DiagnosticCollection;
    
    constructor() {
        this.diagnosticCollection = vscode.languages.createDiagnosticCollection('securecode');
    }
    
    updateDiagnostics(document: vscode.TextDocument, results: SemgrepResult[]): void {
        const diagnostics: vscode.Diagnostic[] = results.map(result => {
            const range = new vscode.Range(
                Math.max(0, result.start.line - 1), // Convert to 0-based line numbers
                Math.max(0, result.start.col - 1),   // Convert to 0-based column numbers
                Math.max(0, result.end.line - 1),
                Math.max(0, result.end.col - 1)
            );
            
            // Get severity from result.extra.severity if available, fallback to result.severity
            let severityValue = result.severity;
            if (result.extra && result.extra.severity) {
                severityValue = result.extra.severity;
            }
            
            const severity = this.mapSeverity(severityValue);
            
            // Get message from result.extra.message if available, fallback to result.message
            let message = result.message;
            if (result.extra && result.extra.message) {
                message = result.extra.message;
            }
            
            const diagnostic = new vscode.Diagnostic(range, message, severity);
            
            // Add additional metadata
            diagnostic.source = 'SecureCode';
            diagnostic.code = result.check_id;
            
            // Store the original result for use in code actions
            (diagnostic as any).semgrepResult = result;
            
            return diagnostic;
        });
        
        this.diagnosticCollection.set(document.uri, diagnostics);
    }
    
    clearDiagnostics(document: vscode.TextDocument): void {
        this.diagnosticCollection.set(document.uri, []);
    }
    
    clearAllDiagnostics(): void {
        this.diagnosticCollection.clear();
    }
    
    getDiagnosticsForDocument(document: vscode.TextDocument): readonly vscode.Diagnostic[] {
        return this.diagnosticCollection.get(document.uri) || [];
    }
    
    dispose(): void {
        this.diagnosticCollection.dispose();
    }
    
    private mapSeverity(semgrepSeverity: string | undefined): vscode.DiagnosticSeverity {
        if (!semgrepSeverity || typeof semgrepSeverity !== 'string') {
            return vscode.DiagnosticSeverity.Warning;
        }
        
        switch (semgrepSeverity.toUpperCase()) {
            case 'ERROR':
                return vscode.DiagnosticSeverity.Error;
            case 'WARNING':
                return vscode.DiagnosticSeverity.Warning;
            case 'INFO':
                return vscode.DiagnosticSeverity.Information;
            default:
                return vscode.DiagnosticSeverity.Warning;
        }
    }
    
    /**
     * Get security issue statistics for the current workspace
     */
    getSecurityStats(): { errors: number; warnings: number; info: number; total: number } {
        let errors = 0;
        let warnings = 0;
        let info = 0;
        
        this.diagnosticCollection.forEach((uri, diagnostics) => {
            diagnostics.forEach(diagnostic => {
                switch (diagnostic.severity) {
                    case vscode.DiagnosticSeverity.Error:
                        errors++;
                        break;
                    case vscode.DiagnosticSeverity.Warning:
                        warnings++;
                        break;
                    case vscode.DiagnosticSeverity.Information:
                        info++;
                        break;
                }
            });
        });
        
        return {
            errors,
            warnings,
            info,
            total: errors + warnings + info
        };
    }
    
    /**
     * Get all unique security issue types found
     */
    getIssueTypes(): Set<string> {
        const issueTypes = new Set<string>();
        
        this.diagnosticCollection.forEach((uri, diagnostics) => {
            diagnostics.forEach(diagnostic => {
                if (diagnostic.code) {
                    issueTypes.add(diagnostic.code.toString());
                }
            });
        });
        
        return issueTypes;
    }
}