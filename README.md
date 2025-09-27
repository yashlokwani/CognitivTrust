# SecureCode Assistant

[![VS Code Extension](https://img.shields.io/badge/VS%20Code-Extension-blue.svg)](https://code.visualstudio.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-4.9.4-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A powerful VS Code extension that enhances developer productivity with intelligent security scanning, AI-powered code refactoring, and real-time prompt enrichment.

## 🚀 Features

### 🔍 **Automatic Security Scanning**
- **Real-time detection** of security vulnerabilities using Semgrep
- **Auto-scan on save** - automatically scans files when you press Ctrl+S
- **Multi-language support** - JavaScript, TypeScript, Python, Java
- **Custom security rules** for detecting hardcoded secrets, API keys, SQL injection, and more

### 🤖 **AI-Powered Code Refactoring**
- **Google Gemini integration** for intelligent security improvements
- **Context-aware suggestions** based on detected security issues
- **One-click fixes** with detailed explanations
- **Free tier support** - uses Google's free Gemini API

### 💡 **Intelligent Prompt Enrichment**
- **Dynamic security context** - hover over any code to see security insights
- **Smart detection** of credentials, database operations, user input, file operations
- **Real-time guidance** for writing secure code
- **Contextual advice** tailored to your specific code patterns

### 📊 **Security Metrics & Analytics**
- **Comprehensive dashboard** showing scan history and issue trends
- **Export functionality** for security reports and compliance
- **Issue tracking** across your entire workspace
- **Performance metrics** for scan duration and success rates

## 📦 Installation

### Prerequisites
- VS Code 1.75.0 or higher
- Node.js 16+ (for development)
- Semgrep CLI (auto-installed if missing)

### From Source
1. Clone the repository:
   ```bash
   git clone https://github.com/yashlokwani/CognitivTrust.git
   cd CognitivTrust
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Compile the extension:
   ```bash
   npm run compile
   ```

4. Press `F5` to run the extension in a new Extension Development Host window

### Package Installation
```bash
npm run package
code --install-extension securecode-assistant-1.0.0.vsix
```

## ⚙️ Configuration

### Required Settings
1. **Google Gemini API Key** (for AI features):
   - Get a free API key from [Google AI Studio](https://aistudio.google.com/app/apikey)
   - Set in VS Code: `Ctrl+,` → Search "securecode.geminiApiKey"

### Optional Settings
| Setting | Default | Description |
|---------|---------|-------------|
| `securecode.autoScanOnSave` | `true` | Automatically scan files on save |
| `securecode.enablePromptEnrichment` | `true` | Enable hover security insights |
| `securecode.enableAiRefactoring` | `true` | Enable AI-powered refactoring |
| `securecode.semgrepPath` | `""` | Custom Semgrep executable path |

## 🎯 Usage

### Basic Workflow
1. **Open a JavaScript/TypeScript/Python/Java file**
2. **Write code with potential security issues**:
   ```javascript
   const apiKey = "sk-1234567890abcdef";
   const query = "SELECT * FROM users WHERE id = " + userId;
   ```
3. **Save the file** (`Ctrl+S`) - automatic scanning begins
4. **See red squiggly underlines** on security issues
5. **Right-click → Quick Fix** to see options:
   - 🔧 **Fix:** Apply automatic security fix
   - 🤖 **AI Refactor:** Get AI-powered improvement
   - ℹ️ **Learn more:** View detailed security information

### Hover for Security Context
Hover over any line of code to see contextual security advice:
- **Credentials**: Warnings about hardcoded secrets
- **Database operations**: SQL injection prevention tips
- **User input**: Validation and sanitization advice
- **Network requests**: HTTPS and security best practices

### Commands
Access via `Ctrl+Shift+P`:
- **SecureCode: Scan Current File** - Manual file scan
- **SecureCode: Scan Workspace** - Scan entire workspace
- **SecureCode: Show Metrics Dashboard** - View security analytics
- **SecureCode: Export Metrics** - Export security reports

## 🛡️ Security Rules

The extension detects various security issues:

| Category | Examples | Severity |
|----------|----------|----------|
| **Hardcoded Secrets** | API keys, passwords, tokens | High |
| **SQL Injection** | Dynamic query construction | High |
| **Cross-Site Scripting** | Unsafe HTML rendering | Medium |
| **Path Traversal** | Unsafe file operations | Medium |
| **Weak Cryptography** | MD5, weak random functions | Low |

## 📊 Metrics Dashboard

View comprehensive security metrics:
- **Total scans performed**
- **Issues found by category**
- **Resolution rates**
- **Scan performance statistics**
- **Workspace security trends**

## 🔧 Development

### Project Structure
```
├── src/
│   ├── extension.ts           # Main extension entry point
│   ├── semgrepScanner.ts      # Security scanning engine
│   ├── geminiRefactor.ts      # AI-powered refactoring
│   ├── promptEnrichment.ts    # Hover security insights
│   ├── securityDiagnostics.ts # VS Code diagnostics integration
│   ├── securityCodeActionProvider.ts # Quick Fix provider
│   └── metricsStorage.ts      # Analytics and metrics
├── semgrep-rules/             # Custom security rules
├── out/                       # Compiled JavaScript
├── package.json              # Extension manifest
└── tsconfig.json             # TypeScript configuration
```

### Build Commands
```bash
npm run compile          # Compile TypeScript
npm run watch           # Watch mode for development
npm run lint            # Run ESLint
npm run test            # Run tests
npm run package         # Create .vsix package
```

### Adding Custom Rules
1. Create `.yml` files in `semgrep-rules/` directory
2. Follow [Semgrep rule syntax](https://semgrep.dev/docs/writing-rules/overview/)
3. Rules are automatically loaded on extension activation

## 🚀 Demo Video Script (5 minutes)

### Step 1: Introduction (0:00-0:30)
- Show VS Code with extension loaded
- Demonstrate auto-activation when opening JS/TS files

### Step 2: Prompt Enrichment (0:30-1:30)
- Write code with security issues
- Hover over lines to show security context
- Demonstrate dynamic security insights

### Step 3: Auto-Scan on Save (1:30-2:30)
- Save file to trigger automatic scanning
- Show security issues highlighted with squiggles
- Display Problems panel with detected issues

### Step 4: Quick Fix Options (2:30-3:30)
- Right-click on security issue
- Show three options: Fix, AI Refactor, Learn More
- Apply basic fix and show result

### Step 5: AI-Powered Refactoring (3:30-4:15)
- Add more complex security issue
- Use AI Refactor option
- Show intelligent code improvement

### Step 6: Metrics Dashboard (4:15-5:00)
- Open metrics dashboard
- Show security analytics and trends
- Demonstrate export functionality

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes** and add tests
4. **Run tests**: `npm run test`
5. **Commit your changes**: `git commit -m 'Add amazing feature'`
6. **Push to branch**: `git push origin feature/amazing-feature`
7. **Open a Pull Request**

### Development Setup
```bash
git clone https://github.com/yashlokwani/CognitivTrust.git
cd CognitivTrust
npm install
npm run compile
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **[Semgrep](https://semgrep.dev/)** - Static analysis security scanner
- **[Google Gemini](https://ai.google.dev/)** - AI-powered code improvements
- **[VS Code Extension API](https://code.visualstudio.com/api)** - Extension development platform

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yashlokwani/CognitivTrust/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yashlokwani/CognitivTrust/discussions)
- **Documentation**: [VS Code Extension Guide](https://code.visualstudio.com/api)

## 🚀 Roadmap

- [ ] **Additional language support** (C#, Go, Rust)
- [ ] **Custom rule editor** with GUI
- [ ] **Team collaboration features**
- [ ] **CI/CD integration** for automated security checks
- [ ] **Advanced AI models** support (Claude, GPT-4)
- [ ] **Security training modules** and interactive tutorials

---

**Made with ❤️ by [Yash Lokwani](https://github.com/yashlokwani)**