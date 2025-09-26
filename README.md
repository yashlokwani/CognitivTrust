# SecureCode Assistant

A powerful Visual Studio Code extension that enhances developer productivity by scanning code for security issues using Semgrep, providing intelligent prompt enrichment, and suggesting automated fixes.

## 🔒 Features

- **Real-time Security Scanning**: Automatic code analysis using Semgrep rules
- **Prompt Enrichment**: Intelligent security hints for developer comments and prompts
- **Quick Fix Suggestions**: Automated security fixes with one-click application
- **Comprehensive Rule Set**: Built-in rules for common security vulnerabilities
- **Multi-language Support**: JavaScript, TypeScript, Python, and Java
- **Auto-rescan**: Automatic re-scanning after applying fixes

## 🚀 Quick Start

### Prerequisites

1. **Install Semgrep**:
   ```bash
   # Using pip
   pip install semgrep
   
   # Using homebrew (macOS)
   brew install semgrep
   
   # Using conda
   conda install -c conda-forge semgrep
   ```

2. **Verify Installation**:
   ```bash
   semgrep --version
   ```

### Installation

1. **Install the Extension**:
   - Open VS Code
   - Go to Extensions (Ctrl+Shift+X)
   - Search for "SecureCode Assistant"
   - Click Install

2. **Manual Installation** (Development):
   ```bash
   # Clone the repository
   git clone <repository-url>
   cd securecode-assistant
   
   # Install dependencies
   npm install
   
   # Compile the extension
   npm run compile
   
   # Package the extension
   npm run package
   ```

3. **Install from VSIX**:
   - Open VS Code
   - Press Ctrl+Shift+P
   - Type "Extensions: Install from VSIX"
   - Select the generated .vsix file

## 📖 Usage

### Command Palette

Access SecureCode features through the Command Palette (Ctrl+Shift+P):

- `SecureCode: Scan Current File` - Scan the active file
- `SecureCode: Scan Workspace` - Scan all files in workspace

### Automatic Scanning

The extension automatically scans files when:
- Files are saved (configurable)
- JavaScript, TypeScript, Python, or Java files are opened

### Prompt Enrichment

1. **Write a comment with a prompt**:
   ```javascript
   // prompt: Create a login endpoint
   ```

2. **Hover over the comment** to see security-enhanced version:
   ```
   Original: Create a login endpoint
   
   Enhanced: Create a login endpoint
   
   Security considerations:
   - Implement proper authentication and authorization
   - Use secure session management  
   - Implement rate limiting for API endpoints
   ```

3. **Supported prompt keywords**:
   - `// prompt:` (JavaScript/TypeScript)
   - `# prompt:` (Python)
   - `/* prompt:` (Multi-line)
   - `// TODO:` and `# TODO:`

### Security Issue Detection

The extension detects various security issues:

#### 🔑 Hardcoded Secrets
- API keys, passwords, tokens
- Database credentials
- JWT secrets

#### 🛡️ Missing Authorization
- Unprotected API endpoints
- Admin routes without auth checks
- Missing user authentication

#### 📦 Outdated Dependencies
- Vulnerable package versions
- Deprecated libraries
- Security advisories

#### 💉 Injection Vulnerabilities
- SQL injection risks
- Command injection
- Path traversal
- XSS vulnerabilities

### Quick Fixes

1. **View Security Issues**:
   - Issues appear as squiggly underlines
   - Check the Problems panel (Ctrl+Shift+M)

2. **Apply Quick Fixes**:
   - Click on the lightbulb icon (💡)
   - Select "🔧 Fix: [issue-type]"
   - The fix is applied automatically

3. **Learn More**:
   - Click "ℹ️ Learn more about: [issue-type]"
   - View detailed security guidance

### Configuration

Configure the extension in VS Code settings:

```json
{
  "securecode.semgrepPath": "semgrep",
  "securecode.enablePromptEnrichment": true,
  "securecode.autoScanOnSave": true
}
```

## 🛠️ Development

### Setup Development Environment

1. **Clone and Install**:
   ```bash
   git clone <repository-url>
   cd securecode-assistant
   npm install
   ```

2. **Open in VS Code**:
   ```bash
   code .
   ```

3. **Run Extension**:
   - Press F5 to launch Extension Development Host
   - Test the extension in the new VS Code window

### Project Structure

```
securecode-assistant/
├── src/
│   ├── extension.ts              # Main extension entry point
│   ├── semgrepScanner.ts         # Semgrep integration
│   ├── promptEnrichment.ts       # Prompt enhancement logic
│   ├── securityDiagnostics.ts    # VS Code diagnostics
│   └── securityCodeActionProvider.ts # Quick fix provider
├── semgrep-rules/
│   ├── hardcoded-secrets.yaml    # Secret detection rules
│   ├── missing-authorization.yaml # Auth check rules
│   ├── outdated-dependencies.yaml # Dependency rules
│   └── common-vulnerabilities.yaml # General security rules
├── test-files/
│   ├── insecure.js               # JavaScript test file
│   ├── insecure.py               # Python test file
│   ├── package.json              # Vulnerable dependencies
│   └── requirements.txt          # Outdated Python packages
├── package.json                  # Extension manifest
├── tsconfig.json                 # TypeScript config
└── README.md                     # This file
```

### Building and Packaging

```bash
# Compile TypeScript
npm run compile

# Build for production
npm run build

# Package extension
npm run package

# Run tests
npm test
```

## 🔧 Demo Workflow

### Step 1: Open Test Files

1. Open `test-files/insecure.js` in VS Code
2. The extension will automatically scan and highlight security issues

### Step 2: View Security Issues

1. Check the Problems panel (Ctrl+Shift+M)
2. See various security warnings and errors
3. Click on issues to navigate to problem locations

### Step 3: Prompt Enrichment

1. Find the comment: `// prompt: Create a user authentication system`
2. Hover over it to see the enhanced version with security hints
3. Notice how context-aware security considerations are added

### Step 4: Apply Quick Fixes

1. **Fix Hardcoded Secret**:
   - Click on the hardcoded API key line
   - Click the lightbulb icon (💡)
   - Select "🔧 Fix: hardcoded-secret"
   - The secret is replaced with `process.env.API_KEY`

2. **Fix Missing Authorization**:
   - Navigate to an unprotected route
   - Apply the "🔧 Fix: missing-authorization" quick fix
   - Authorization check is automatically added

### Step 5: Verify Fixes

1. After applying fixes, the extension automatically re-scans
2. Fixed issues disappear from the Problems panel
3. Remaining issues are still highlighted

### Step 6: Learn More

1. Click "ℹ️ Learn more about: [issue-type]" for any issue
2. A detailed information panel opens
3. Review security guidance and best practices

## 📋 Security Rules

### Hardcoded Secrets
- Detects API keys, passwords, tokens
- Suggests environment variable usage
- Supports multiple languages and formats

### Authorization Issues
- Missing auth middleware in Express routes
- Unprotected admin endpoints
- Missing user authentication checks

### Dependency Vulnerabilities
- Outdated package versions
- Known vulnerable dependencies  
- Deprecated libraries

### Injection Vulnerabilities
- SQL injection patterns
- Command injection risks
- Path traversal attempts
- XSS vulnerabilities

## ⚙️ Configuration

### Extension Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `securecode.semgrepPath` | `"semgrep"` | Path to Semgrep executable |
| `securecode.enablePromptEnrichment` | `true` | Enable prompt enhancement |
| `securecode.autoScanOnSave` | `true` | Auto-scan files on save |

### Custom Semgrep Rules

Add custom rules to the `semgrep-rules/` directory:

```yaml
rules:
  - id: custom-rule
    pattern: |
      dangerous_function($ARG)
    message: "Dangerous function usage detected"
    languages:
      - javascript
    severity: WARNING
```

## 🐛 Troubleshooting

### Common Issues

1. **"Semgrep not found" error**:
   - Install Semgrep: `pip install semgrep`
   - Verify installation: `semgrep --version`
   - Check PATH configuration

2. **No issues detected**:
   - Ensure file is saved
   - Check if language is supported
   - Verify Semgrep rules are present

3. **Extension not activating**:
   - Check VS Code version compatibility
   - Reload window (Ctrl+Shift+P → "Developer: Reload Window")

### Debug Mode

1. Open Developer Tools (Help → Toggle Developer Tools)
2. Check Console for error messages
3. Enable verbose logging in settings

### Performance Issues

- Disable auto-scan on save for large files
- Use single-file scanning instead of workspace scanning
- Adjust Semgrep timeout settings

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

### Adding New Rules

1. Create a new YAML file in `semgrep-rules/`
2. Define your security rules
3. Test with sample vulnerable code
4. Update documentation

## 📄 License

MIT License - see LICENSE file for details

## 🔗 Resources

- [Semgrep Documentation](https://semgrep.dev/docs/)
- [VS Code Extension API](https://code.visualstudio.com/api)
- [Security Best Practices](https://owasp.org/www-project-top-ten/)
- [CWE Database](https://cwe.mitre.org/)

## 📞 Support

- Report issues on GitHub
- Check documentation and FAQ
- Join community discussions

---

**Made with ❤️ for secure coding practices**