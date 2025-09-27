import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';

export interface SemgrepResult {
    check_id: string;
    path: string;
    start: {
        line: number;
        col: number;
    };
    end: {
        line: number;
        col: number;
    };
    message: string;
    severity?: 'ERROR' | 'WARNING' | 'INFO';
    extra: {
        message?: string;
        metadata?: any;
        severity?: 'ERROR' | 'WARNING' | 'INFO';
        fix?: {
            fix: string;
        };
    };
}

export interface SemgrepOutput {
    results: SemgrepResult[];
    errors: any[];
}

export class SemgrepScanner {
    private context: vscode.ExtensionContext;
    
    constructor(context: vscode.ExtensionContext) {
        this.context = context;
    }
    
    async scanFile(filePath: string): Promise<SemgrepResult[]> {
        return new Promise((resolve, reject) => {
            const config = vscode.workspace.getConfiguration('securecode');
            let semgrepPath = config.get<string>('semgrepPath', '');
            
            // If no path configured, try to find semgrep
            if (!semgrepPath) {
                // Try common semgrep locations or fallback to 'semgrep'
                if (process.platform === 'win32') {
                    // Try the known working path for this system
                    const knownPath = 'C:\\Users\\Yash\\AppData\\Local\\Packages\\PythonSoftwareFoundation.Python.3.12_qbz5n2kfra8p0\\LocalCache\\local-packages\\Python312\\Scripts\\semgrep.exe';
                    const fs = require('fs');
                    if (fs.existsSync(knownPath)) {
                        semgrepPath = knownPath;
                    } else {
                        semgrepPath = 'semgrep';
                    }
                } else {
                    semgrepPath = 'semgrep';
                }
            }
            
            // Get the working rules file path
            const rulesPath = path.join(this.context.extensionPath, 'semgrep-rules', 'working-rules.yaml');
            
            let command = semgrepPath;
            let args = [
                '--config', rulesPath,
                '--json',
                '--no-git-ignore',
                filePath
            ];
            
            console.log(`Running: ${command} ${args.join(' ')}`);
            
            const semgrepProcess = spawn(command, args, {
                cwd: path.dirname(filePath),
                shell: true // Always use shell to find semgrep in PATH
            });
            
            let stdout = '';
            let stderr = '';
            
            semgrepProcess.stdout.on('data', (data) => {
                stdout += data.toString();
            });
            
            semgrepProcess.stderr.on('data', (data) => {
                stderr += data.toString();
            });
            
            semgrepProcess.on('close', (code) => {
                try {
                    if (stderr && !stdout) {
                        console.error('Semgrep stderr:', stderr);
                        reject(new Error(`Semgrep error: ${stderr}`));
                        return;
                    }
                    
                    if (!stdout.trim()) {
                        resolve([]);
                        return;
                    }
                    
                    const output: SemgrepOutput = JSON.parse(stdout);
                    resolve(output.results || []);
                } catch (error) {
                    console.error('Error parsing Semgrep output:', error);
                    console.error('Raw stdout:', stdout);
                    console.error('Raw stderr:', stderr);
                    reject(new Error(`Failed to parse Semgrep output: ${error}`));
                }
            });
            
            semgrepProcess.on('error', (error) => {
                console.error('Semgrep process error:', error);
                reject(new Error(`Failed to start Semgrep: ${error.message}. Make sure Semgrep is installed and available in PATH.`));
            });
        });
    }
    
    async scanWorkspace(): Promise<Map<string, SemgrepResult[]>> {
        const results = new Map<string, SemgrepResult[]>();
        
        const files = await vscode.workspace.findFiles(
            '**/*.{js,ts,py,java}',
            '**/node_modules/**'
        );
        
        for (const file of files) {
            try {
                const fileResults = await this.scanFile(file.fsPath);
                if (fileResults.length > 0) {
                    results.set(file.fsPath, fileResults);
                }
            } catch (error) {
                console.error(`Error scanning ${file.fsPath}:`, error);
            }
        }
        
        return results;
    }
    
    /**
     * Check if Semgrep is available
     */
    async checkSemgrepInstallation(): Promise<boolean> {
        return new Promise((resolve) => {
            const config = vscode.workspace.getConfiguration('securecode');
            const semgrepPath = config.get<string>('semgrepPath');
            
            const command = semgrepPath || 'semgrep';
            const args = ['--version'];
            
            const semgrepProcess = spawn(command, args, { shell: true });
            
            semgrepProcess.on('close', (code) => {
                resolve(code === 0);
            });
            
            semgrepProcess.on('error', () => {
                resolve(false);
            });
        });
    }
    
    /**
     * Get fix suggestion for a specific issue
     */
    getFixSuggestion(result: SemgrepResult): string | null {
        try {
            if (result.extra?.fix?.fix) {
                return result.extra.fix.fix;
            }
        } catch (error) {
            console.warn('Error accessing extra.fix.fix:', error);
        }
        
        try {
            // Generate custom fixes based on check_id
            switch (result.check_id) {
                case 'hardcoded-api-key-simple':
                    return 'process.env.API_KEY';
                case 'hardcoded-password-simple':
                    return 'process.env.DB_PASSWORD';
                case 'hardcoded-jwt-secret':
                    return 'process.env.JWT_SECRET';
                case 'missing-authorization':
                case 'admin-route-no-auth':
                    return this.generateAuthFix(result);
                case 'outdated-dependency':
                    return this.generateDependencyFix(result);
                default:
                    return this.generateSecretFix(result);
            }
        } catch (error) {
            console.error('Error generating fix suggestion:', error);
            return 'process.env.SECRET_VALUE'; // Fallback suggestion
        }
    }
    
    private generateSecretFix(result: SemgrepResult): string {
        // Simple pattern-based fix for hardcoded secrets
        // Get message from result.extra.message if available, fallback to result.message
        let message = result.message;
        if (result.extra && result.extra.message) {
            message = result.extra.message;
        }
        
        // Ensure message exists before calling toLowerCase
        if (!message) {
            console.warn('No message found in Semgrep result:', result);
            return 'process.env.SECRET_VALUE';
        }
        
        const lowerMessage = message.toLowerCase();
        
        if (lowerMessage.includes('api key') || lowerMessage.includes('api_key')) {
            return 'process.env.API_KEY';
        }
        if (lowerMessage.includes('password')) {
            return 'process.env.PASSWORD';
        }
        if (lowerMessage.includes('token')) {
            return 'process.env.TOKEN';
        }
        if (lowerMessage.includes('secret')) {
            return 'process.env.SECRET';
        }
        
        return 'process.env.SECRET_VALUE';
    }
    
    private generateAuthFix(result: SemgrepResult): string {
        return `
// Add authorization check
if (!req.user || !req.user.isAuthenticated) {
    return res.status(401).json({ error: 'Unauthorized' });
}
`;
    }
    
    private generateDependencyFix(result: SemgrepResult): string {
        return '// Update to latest secure version in package.json';
    }
}