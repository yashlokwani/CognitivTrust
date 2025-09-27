import * as vscode from 'vscode';

export class PromptEnrichment {
    private securityHints = [
        "Ensure no hardcoded secrets or API keys",
        "Validate and sanitize all user inputs",
        "Implement proper authentication and authorization",
        "Use parameterized queries to prevent SQL injection",
        "Implement proper error handling without exposing sensitive info",
        "Use HTTPS for all external communications",
        "Validate file uploads and restrict file types",
        "Implement rate limiting for API endpoints",
        "Use secure session management",
        "Implement proper CORS configuration"
    ];
    
    private promptKeywords = [
        '// prompt:',
        '# prompt:',
        '/* prompt:',
        '// TODO:',
        '# TODO:',
        '/* TODO:'
    ];
    
    provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | null {
        const line = document.lineAt(position);
        const lineText = line.text.toLowerCase();
        
        // Check if this line contains a prompt keyword (original functionality)
        const isPromptLine = this.promptKeywords.some(keyword => 
            lineText.includes(keyword.toLowerCase())
        );
        
        if (isPromptLine) {
            const enrichedPrompt = this.enrichPrompt(line.text);
            if (enrichedPrompt) {
                const markdown = new vscode.MarkdownString();
                markdown.appendMarkdown('### 🔒 Security-Enhanced Prompt\n\n');
                markdown.appendMarkdown(`**Original:** ${line.text.trim()}\n\n`);
                markdown.appendMarkdown(`**Enhanced:** ${enrichedPrompt}\n\n`);
                markdown.appendMarkdown('*Security hints have been automatically added to your prompt.*');
                return new vscode.Hover(markdown);
            }
        }
        
        // NEW: Provide security context for any code line
        const securityContext = this.getSecurityContextForCode(line.text);
        if (securityContext) {
            const markdown = new vscode.MarkdownString();
            markdown.appendMarkdown('### 🛡️ Security Context\n\n');
            markdown.appendMarkdown(`**Code:** \`${line.text.trim()}\`\n\n`);
            markdown.appendMarkdown(`**Security Insights:**\n${securityContext}\n\n`);
            markdown.appendMarkdown('*🔒 SecureCode Assistant - Security guidance for your code*');
            return new vscode.Hover(markdown);
        }
        
        return null;
    }
    
    onTextChange(event: vscode.TextDocumentChangeEvent): void {
        const config = vscode.workspace.getConfiguration('securecode');
        if (!config.get('enablePromptEnrichment')) {
            return;
        }
        
        // Check if any of the changes involve prompt keywords
        for (const change of event.contentChanges) {
            const text = change.text.toLowerCase();
            const hasPromptKeyword = this.promptKeywords.some(keyword => 
                text.includes(keyword.toLowerCase())
            );
            
            if (hasPromptKeyword) {
                // Show a quick notification about prompt enrichment
                vscode.window.showInformationMessage(
                    'SecureCode: Hover over your prompt to see security-enhanced version',
                    'Learn More'
                ).then(selection => {
                    if (selection === 'Learn More') {
                        this.showPromptEnrichmentInfo();
                    }
                });
                break;
            }
        }
    }
    
    private enrichPrompt(originalPrompt: string): string | null {
        const cleanPrompt = originalPrompt.replace(/^[\s\/\*#]*prompt:\s*/i, '').trim();
        
        if (!cleanPrompt) {
            return null;
        }
        
        // Analyze the prompt to determine relevant security hints
        const relevantHints = this.getRelevantSecurityHints(cleanPrompt);
        
        if (relevantHints.length === 0) {
            // Add general security hints
            relevantHints.push(...this.securityHints.slice(0, 3));
        }
        
        const hintsText = relevantHints.map(hint => `- ${hint}`).join('\n');
        
        return `${cleanPrompt}\n\nSecurity considerations:\n${hintsText}`;
    }
    
    private getRelevantSecurityHints(prompt: string): string[] {
        const hints: string[] = [];
        const lowerPrompt = prompt.toLowerCase();
        
        // Authentication/authorization related
        if (lowerPrompt.includes('login') || lowerPrompt.includes('auth') || 
            lowerPrompt.includes('user') || lowerPrompt.includes('session')) {
            hints.push("Implement proper authentication and authorization");
            hints.push("Use secure session management");
        }
        
        // API/endpoint related
        if (lowerPrompt.includes('api') || lowerPrompt.includes('endpoint') || 
            lowerPrompt.includes('route') || lowerPrompt.includes('server')) {
            hints.push("Implement rate limiting for API endpoints");
            hints.push("Validate and sanitize all user inputs");
            hints.push("Use HTTPS for all external communications");
        }
        
        // Database related
        if (lowerPrompt.includes('database') || lowerPrompt.includes('sql') || 
            lowerPrompt.includes('query') || lowerPrompt.includes('db')) {
            hints.push("Use parameterized queries to prevent SQL injection");
            hints.push("Validate and sanitize all user inputs");
        }
        
        // File handling
        if (lowerPrompt.includes('file') || lowerPrompt.includes('upload') || 
            lowerPrompt.includes('download')) {
            hints.push("Validate file uploads and restrict file types");
            hints.push("Implement proper error handling without exposing sensitive info");
        }
        
        // Configuration/secrets
        if (lowerPrompt.includes('config') || lowerPrompt.includes('key') || 
            lowerPrompt.includes('secret') || lowerPrompt.includes('password')) {
            hints.push("Ensure no hardcoded secrets or API keys");
            hints.push("Use environment variables for sensitive configuration");
        }
        
        // Web/frontend related
        if (lowerPrompt.includes('web') || lowerPrompt.includes('frontend') || 
            lowerPrompt.includes('client') || lowerPrompt.includes('browser')) {
            hints.push("Implement proper CORS configuration");
            hints.push("Validate and sanitize all user inputs");
        }
        
        return hints;
    }

    private getSecurityContextForCode(code: string): string | null {
        const lowerCode = code.toLowerCase().trim();
        const securityInsights: string[] = [];
        
        // Skip empty lines, comments, and very short lines
        if (!lowerCode || lowerCode.length < 3 || lowerCode.startsWith('//') || 
            lowerCode.startsWith('/*') || lowerCode.startsWith('#') || lowerCode.startsWith('*')) {
            return null;
        }
        
        // Hardcoded secrets/credentials
        if (lowerCode.includes('password') || lowerCode.includes('secret') || 
            lowerCode.includes('apikey') || lowerCode.includes('api_key') ||
            lowerCode.includes('token') || lowerCode.includes('key')) {
            securityInsights.push('⚠️ **Potential credential detected** - Use environment variables instead of hardcoding');
        }
        
        // Database operations
        if (lowerCode.includes('select') || lowerCode.includes('insert') || 
            lowerCode.includes('update') || lowerCode.includes('delete') ||
            lowerCode.includes('query') || lowerCode.includes('sql')) {
            securityInsights.push('🗄️ **Database operation** - Use parameterized queries to prevent SQL injection');
        }
        
        // User input handling
        if (lowerCode.includes('input') || lowerCode.includes('req.body') || 
            lowerCode.includes('request') || lowerCode.includes('params') ||
            lowerCode.includes('form') || lowerCode.includes('.value')) {
            securityInsights.push('🔍 **User input detected** - Always validate and sanitize user data');
        }
        
        // File operations
        if (lowerCode.includes('file') || lowerCode.includes('fs.') || 
            lowerCode.includes('readfile') || lowerCode.includes('writefile') ||
            lowerCode.includes('upload') || lowerCode.includes('path')) {
            securityInsights.push('📁 **File operation** - Validate file paths and restrict access to prevent directory traversal');
        }
        
        // Network requests
        if (lowerCode.includes('fetch') || lowerCode.includes('axios') || 
            lowerCode.includes('http') || lowerCode.includes('https') ||
            lowerCode.includes('request') || lowerCode.includes('ajax')) {
            securityInsights.push('🌐 **Network request** - Validate URLs and use HTTPS for sensitive data');
        }
        
        // Authentication/session
        if (lowerCode.includes('login') || lowerCode.includes('auth') || 
            lowerCode.includes('session') || lowerCode.includes('cookie') ||
            lowerCode.includes('jwt') || lowerCode.includes('bearer')) {
            securityInsights.push('🔐 **Authentication code** - Implement secure session management and proper token handling');
        }
        
        // Evaluation/execution
        if (lowerCode.includes('eval') || lowerCode.includes('exec') || 
            lowerCode.includes('system') || lowerCode.includes('shell')) {
            securityInsights.push('⚡ **Code execution** - Avoid eval() and validate any dynamic code execution');
        }
        
        // CORS/Headers
        if (lowerCode.includes('cors') || lowerCode.includes('origin') || 
            lowerCode.includes('header') || lowerCode.includes('access-control')) {
            securityInsights.push('🔗 **CORS/Headers** - Configure proper CORS policy and security headers');
        }
        
        if (securityInsights.length === 0) {
            return null;
        }
        
        return securityInsights.join('\n\n');
    }

    private showPromptEnrichmentInfo(): void {
        const panel = vscode.window.createWebviewPanel(
            'secureCodePromptInfo',
            'SecureCode: Prompt Enrichment',
            vscode.ViewColumn.Beside,
            {
                enableScripts: true
            }
        );
        
        panel.webview.html = this.getPromptInfoWebviewContent();
    }
    
    private getPromptInfoWebviewContent(): string {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Prompt Enrichment</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            line-height: 1.6;
        }
        h1 {
            color: var(--vscode-textLink-foreground);
        }
        .hint-box {
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textBlockQuote-border);
            padding: 10px;
            margin: 10px 0;
        }
        code {
            background-color: var(--vscode-textCodeBlock-background);
            padding: 2px 4px;
            border-radius: 3px;
        }
        ul {
            margin-left: 20px;
        }
    </style>
</head>
<body>
    <h1>🔒 SecureCode Prompt Enrichment</h1>
    
    <div class="hint-box">
        <h3>What is Prompt Enrichment?</h3>
        <p>SecureCode Assistant automatically enhances your coding prompts with relevant security considerations to help you write more secure code from the start.</p>
    </div>
    
    <h3>How it works:</h3>
    <ol>
        <li>Write a comment with <code>// prompt:</code>, <code># prompt:</code>, or <code>/* prompt:</code></li>
        <li>Hover over the comment to see the security-enhanced version</li>
        <li>The enhanced prompt includes relevant security hints based on your prompt content</li>
    </ol>
    
    <h3>Supported Keywords:</h3>
    <ul>
        <li><code>// prompt:</code> (JavaScript/TypeScript)</li>
        <li><code># prompt:</code> (Python)</li>
        <li><code>/* prompt:</code> (Multi-line comments)</li>
        <li><code>// TODO:</code> and <code># TODO:</code> (Also supported)</li>
    </ul>
    
    <h3>Security Hints Include:</h3>
    <ul>
        <li>Authentication and authorization best practices</li>
        <li>Input validation and sanitization</li>
        <li>Secure configuration management</li>
        <li>SQL injection prevention</li>
        <li>File upload security</li>
        <li>Rate limiting and CORS configuration</li>
        <li>Error handling without information disclosure</li>
    </ul>
    
    <div class="hint-box">
        <h3>Example:</h3>
        <p><strong>Original:</strong> <code>// prompt: Create a login endpoint</code></p>
        <p><strong>Enhanced:</strong> Create a login endpoint</p>
        <p>Security considerations:</p>
        <ul>
            <li>Implement proper authentication and authorization</li>
            <li>Use secure session management</li>
            <li>Implement rate limiting for API endpoints</li>
        </ul>
    </div>
</body>
</html>`;
    }
}