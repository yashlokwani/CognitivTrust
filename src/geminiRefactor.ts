import * as vscode from 'vscode';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { SemgrepResult } from './semgrepScanner';

export interface RefactoringResult {
    success: boolean;
    originalCode: string;
    refactoredCode: string;
    explanation: string;
    securityImprovements: string[];
    error?: string;
}

export class GeminiCodeRefactor {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;

    constructor() {
        this.initializeGemini();
    }

    public async reinitialize(): Promise<void> {
        await this.initializeGemini();
    }

    private async initializeGemini(): Promise<void> {
        try {
            const config = vscode.workspace.getConfiguration('securecode');
            const apiKey = config.get<string>('geminiApiKey');
            
            if (!apiKey || apiKey.trim() === '') {
                console.log('❌ Gemini API key not configured');
                return;
            }
            
            console.log('🔑 Gemini API key found, length:', apiKey.length);
            console.log('🔑 API key starts with:', apiKey.substring(0, 8) + '...');

            // Try different API configurations
            this.genAI = new GoogleGenerativeAI(apiKey);
            console.log('🏗️ GoogleGenerativeAI instance created');
            
            // List available models first to see what's actually available
            await this.listAvailableModels();
            
            // Try different model name formats
            const modelNames = [
                "models/gemini-1.5-flash-latest",
                "models/gemini-1.5-pro-latest",
                "models/gemini-1.5-flash-001",
                "models/gemini-1.5-pro-001",
                "models/gemini-pro-latest",
                "gemini-1.5-flash-latest",
                "gemini-1.5-pro-latest"
            ];
            
            for (const modelName of modelNames) {
                try {
                    console.log(`🔍 Trying model: ${modelName}`);
                    this.model = this.genAI.getGenerativeModel({ model: modelName });
                    
                    // Test the model with a very simple request
                    console.log(`📡 Testing model ${modelName} with simple request...`);
                    const testResult = await this.model.generateContent("Say 'OK'");
                    const response = await testResult.response;
                    const text = response.text();
                    console.log(`✅ Model ${modelName} responded: "${text}"`);
                    console.log(`🎉 Successfully initialized Gemini AI with model: ${modelName}`);
                    break;
                } catch (modelError: any) {
                    console.log(`❌ Model ${modelName} failed:`, modelError.message || modelError);
                    this.model = null;
                }
            }
            
            if (!this.model) {
                console.error('❌ All Gemini models failed to initialize');
            }
        } catch (error) {
            console.error('Failed to initialize Gemini AI:', error);
        }
    }

    async isConfigured(): Promise<boolean> {
        const config = vscode.workspace.getConfiguration('securecode');
        const apiKey = config.get<string>('geminiApiKey');
        return !!(apiKey && apiKey.trim() !== '' && this.model);
    }

    async testApiKey(): Promise<boolean> {
        if (!this.genAI) {
            console.log('❌ Gemini AI not initialized');
            return false;
        }
        
        try {
            console.log('🧪 Testing API key with basic model...');
            // Try to list available models first
            await this.listAvailableModels();
            
            // Try the simplest possible model and request
            const testModel = this.genAI.getGenerativeModel({ model: "models/gemini-1.5-flash-latest" });
            const result = await testModel.generateContent("Test");
            console.log('✅ API key test successful');
            return true;
        } catch (error: any) {
            console.log('❌ API key test failed:', error.message || error);
            return false;
        }
    }

    async listAvailableModels(): Promise<void> {
        if (!this.genAI) {
            console.log('❌ Gemini AI not initialized');
            return;
        }
        
        try {
            console.log('📋 Attempting to list available models...');
            // Note: This may not be available in the client library
            // But the API supports it according to the error message
            const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + 
                vscode.workspace.getConfiguration('securecode').get<string>('geminiApiKey'));
            const data = await response.json();
            console.log('📋 Available models:', data);
        } catch (error: any) {
            console.log('❌ Could not list models:', error.message || error);
        }
    }

    async refactorCode(
        originalCode: string, 
        securityIssue: SemgrepResult,
        language: string = 'javascript'
    ): Promise<RefactoringResult> {
        if (!this.model) {
            await this.initializeGemini();
            if (!this.model) {
                return {
                    success: false,
                    originalCode,
                    refactoredCode: originalCode,
                    explanation: 'Gemini AI not configured. Please add your API key in settings.',
                    securityImprovements: [],
                    error: 'API not configured'
                };
            }
        }

        try {
            const prompt = this.buildRefactoringPrompt(originalCode, securityIssue, language);
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            return this.parseGeminiResponse(originalCode, text);
        } catch (error) {
            console.error('Gemini refactoring error:', error);
            return {
                success: false,
                originalCode,
                refactoredCode: originalCode,
                explanation: `Failed to refactor code: ${error}`,
                securityImprovements: [],
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }

    private buildRefactoringPrompt(code: string, issue: SemgrepResult, language: string): string {
        return `You are a security-focused code refactoring expert. Please refactor the following ${language} code to fix the security issue.

SECURITY ISSUE:
- Rule: ${issue.check_id}
- Message: ${issue.extra?.message || issue.message}
- Severity: ${issue.extra?.severity || 'WARNING'}

ORIGINAL CODE:
\`\`\`${language}
${code}
\`\`\`

REQUIREMENTS:
1. Fix the security vulnerability completely
2. Maintain the original functionality
3. Follow security best practices
4. Use environment variables for secrets
5. Add proper error handling if needed
6. Add security-focused comments

Please respond in this exact JSON format:
{
  "refactoredCode": "// Your refactored code here",
  "explanation": "Clear explanation of what was changed and why",
  "securityImprovements": ["List of security improvements made", "Another improvement"]
}

Make sure the JSON is valid and properly escaped.`;
    }

    private parseGeminiResponse(originalCode: string, response: string): RefactoringResult {
        try {
            // Try to extract JSON from the response
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No JSON found in response');
            }

            const jsonStr = jsonMatch[0];
            const parsed = JSON.parse(jsonStr);

            return {
                success: true,
                originalCode,
                refactoredCode: parsed.refactoredCode || originalCode,
                explanation: parsed.explanation || 'Code refactored successfully',
                securityImprovements: parsed.securityImprovements || []
            };
        } catch (error) {
            console.error('Failed to parse Gemini response:', error);
            // Fallback: try to extract code blocks
            const codeMatch = response.match(/```[\w]*\n([\s\S]*?)\n```/);
            const extractedCode = codeMatch ? codeMatch[1] : originalCode;

            return {
                success: extractedCode !== originalCode,
                originalCode,
                refactoredCode: extractedCode,
                explanation: 'Code refactored (parsed from response)',
                securityImprovements: ['Security improvements applied'],
                error: 'Response parsing partially failed'
            };
        }
    }

    async showApiKeySetup(): Promise<void> {
        const action = await vscode.window.showInformationMessage(
            'Gemini AI is not configured. Would you like to set up your free API key?',
            'Get API Key',
            'Configure',
            'Cancel'
        );

        switch (action) {
            case 'Get API Key':
                vscode.env.openExternal(vscode.Uri.parse('https://aistudio.google.com/app/apikey'));
                break;
            case 'Configure':
                const apiKey = await vscode.window.showInputBox({
                    prompt: 'Enter your Gemini API key',
                    password: true,
                    placeHolder: 'Your Gemini API key from https://aistudio.google.com/app/apikey'
                });
                
                if (apiKey) {
                    const config = vscode.workspace.getConfiguration('securecode');
                    await config.update('geminiApiKey', apiKey, vscode.ConfigurationTarget.Global);
                    vscode.window.showInformationMessage('Gemini API key saved! Reloading extension...');
                    await this.initializeGemini();
                }
                break;
        }
    }

    // Batch refactoring for multiple issues
    async refactorMultipleIssues(
        document: vscode.TextDocument,
        issues: SemgrepResult[]
    ): Promise<Map<SemgrepResult, RefactoringResult>> {
        const results = new Map<SemgrepResult, RefactoringResult>();
        
        for (const issue of issues) {
            try {
                // Get the code section for this issue
                const startLine = Math.max(0, issue.start.line - 3); // Include context
                const endLine = Math.min(document.lineCount - 1, issue.end.line + 2);
                const range = new vscode.Range(startLine, 0, endLine, 0);
                const codeSection = document.getText(range);

                const result = await this.refactorCode(
                    codeSection, 
                    issue, 
                    document.languageId
                );
                
                results.set(issue, result);
                
                // Add small delay to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 1000));
            } catch (error) {
                console.error(`Failed to refactor issue ${issue.check_id}:`, error);
                results.set(issue, {
                    success: false,
                    originalCode: '',
                    refactoredCode: '',
                    explanation: `Failed to refactor: ${error}`,
                    securityImprovements: [],
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }

        return results;
    }
}