import * as vscode from 'vscode';
import * as fs from 'fs-extra';
import * as path from 'path';
import { SemgrepResult } from './semgrepScanner';

export interface ScanMetrics {
    totalScans: number;
    totalIssuesFound: number;
    totalIssuesFixed: number;
    issuesByType: { [key: string]: number };
    fixesByType: { [key: string]: number };
    scanHistory: ScanRecord[];
    lastScanDate: string;
    averageIssuesPerScan: number;
}

export interface ScanRecord {
    timestamp: string;
    fileName: string;
    issuesFound: number;
    issuesFixed: number;
    scanDuration: number; // in milliseconds
    issues: SemgrepResult[];
}

export class MetricsStorage {
    private storageFolder: string;
    private metricsFile: string;
    private context: vscode.ExtensionContext;

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
        this.storageFolder = path.join(context.globalStorageUri.fsPath, 'securecode');
        this.metricsFile = path.join(this.storageFolder, 'metrics.json');
        this.initializeStorage();
    }

    private async initializeStorage(): Promise<void> {
        try {
            await fs.ensureDir(this.storageFolder);
            
            // Initialize metrics file if it doesn't exist
            if (!(await fs.pathExists(this.metricsFile))) {
                const initialMetrics: ScanMetrics = {
                    totalScans: 0,
                    totalIssuesFound: 0,
                    totalIssuesFixed: 0,
                    issuesByType: {},
                    fixesByType: {},
                    scanHistory: [],
                    lastScanDate: new Date().toISOString(),
                    averageIssuesPerScan: 0
                };
                await this.saveMetrics(initialMetrics);
            }
        } catch (error) {
            console.error('Failed to initialize metrics storage:', error);
        }
    }

    async getMetrics(): Promise<ScanMetrics> {
        try {
            if (await fs.pathExists(this.metricsFile)) {
                const data = await fs.readJSON(this.metricsFile);
                return data as ScanMetrics;
            }
        } catch (error) {
            console.error('Failed to load metrics:', error);
        }

        // Return default metrics if file doesn't exist or failed to load
        return {
            totalScans: 0,
            totalIssuesFound: 0,
            totalIssuesFixed: 0,
            issuesByType: {},
            fixesByType: {},
            scanHistory: [],
            lastScanDate: new Date().toISOString(),
            averageIssuesPerScan: 0
        };
    }

    private async saveMetrics(metrics: ScanMetrics): Promise<void> {
        try {
            await fs.writeJSON(this.metricsFile, metrics, { spaces: 2 });
        } catch (error) {
            console.error('Failed to save metrics:', error);
        }
    }

    async recordScan(fileName: string, issues: SemgrepResult[], scanDuration: number): Promise<void> {
        const metrics = await this.getMetrics();
        
        const scanRecord: ScanRecord = {
            timestamp: new Date().toISOString(),
            fileName: path.basename(fileName),
            issuesFound: issues.length,
            issuesFixed: 0, // Will be updated when fixes are applied
            scanDuration,
            issues: issues.map(issue => ({
                ...issue,
                // Only keep essential data to avoid bloating storage
                extra: {
                    message: issue.extra?.message || issue.message,
                    severity: issue.extra?.severity
                }
            }))
        };

        // Update metrics
        metrics.totalScans++;
        metrics.totalIssuesFound += issues.length;
        metrics.lastScanDate = scanRecord.timestamp;
        
        // Update issues by type
        issues.forEach(issue => {
            const issueType = issue.check_id;
            metrics.issuesByType[issueType] = (metrics.issuesByType[issueType] || 0) + 1;
        });

        // Add to scan history (keep only last 100 scans)
        metrics.scanHistory.unshift(scanRecord);
        if (metrics.scanHistory.length > 100) {
            metrics.scanHistory = metrics.scanHistory.slice(0, 100);
        }

        // Update average
        metrics.averageIssuesPerScan = metrics.totalIssuesFound / metrics.totalScans;

        await this.saveMetrics(metrics);
    }

    async recordFix(issueType: string): Promise<void> {
        const metrics = await this.getMetrics();
        
        metrics.totalIssuesFixed++;
        metrics.fixesByType[issueType] = (metrics.fixesByType[issueType] || 0) + 1;

        // Update the most recent scan record if it matches
        if (metrics.scanHistory.length > 0) {
            const latestScan = metrics.scanHistory[0];
            const hasIssueType = latestScan.issues.some(issue => issue.check_id === issueType);
            if (hasIssueType && latestScan.issuesFixed < latestScan.issuesFound) {
                latestScan.issuesFixed++;
            }
        }

        await this.saveMetrics(metrics);
    }

    async getTopIssueTypes(limit: number = 5): Promise<Array<{type: string, count: number}>> {
        const metrics = await this.getMetrics();
        
        return Object.entries(metrics.issuesByType)
            .map(([type, count]) => ({ type, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, limit);
    }

    async getRecentScans(limit: number = 10): Promise<ScanRecord[]> {
        const metrics = await this.getMetrics();
        return metrics.scanHistory.slice(0, limit);
    }

    async exportMetrics(): Promise<string> {
        const metrics = await this.getMetrics();
        const exportData = {
            exportDate: new Date().toISOString(),
            summary: {
                totalScans: metrics.totalScans,
                totalIssuesFound: metrics.totalIssuesFound,
                totalIssuesFixed: metrics.totalIssuesFixed,
                fixRate: metrics.totalIssuesFound > 0 ? 
                    ((metrics.totalIssuesFixed / metrics.totalIssuesFound) * 100).toFixed(2) + '%' : '0%',
                averageIssuesPerScan: metrics.averageIssuesPerScan.toFixed(2)
            },
            topIssueTypes: await this.getTopIssueTypes(10),
            recentActivity: await this.getRecentScans(20)
        };

        const exportPath = path.join(this.storageFolder, `metrics-export-${Date.now()}.json`);
        await fs.writeJSON(exportPath, exportData, { spaces: 2 });
        
        return exportPath;
    }

    async clearMetrics(): Promise<void> {
        const initialMetrics: ScanMetrics = {
            totalScans: 0,
            totalIssuesFound: 0,
            totalIssuesFixed: 0,
            issuesByType: {},
            fixesByType: {},
            scanHistory: [],
            lastScanDate: new Date().toISOString(),
            averageIssuesPerScan: 0
        };
        
        await this.saveMetrics(initialMetrics);
        vscode.window.showInformationMessage('Metrics cleared successfully!');
    }

    async showMetricsDashboard(): Promise<void> {
        const metrics = await this.getMetrics();
        const topIssues = await this.getTopIssueTypes(5);
        const recentScans = await this.getRecentScans(10);

        const panel = vscode.window.createWebviewPanel(
            'securityMetrics',
            '📊 Security Metrics Dashboard',
            vscode.ViewColumn.One,
            {
                enableScripts: true
            }
        );

        panel.webview.html = this.getMetricsDashboardContent(metrics, topIssues, recentScans);

        // Handle dashboard actions
        panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'exportMetrics':
                    try {
                        const exportPath = await this.exportMetrics();
                        vscode.window.showInformationMessage(
                            `Metrics exported to: ${exportPath}`,
                            'Open Folder'
                        ).then(selection => {
                            if (selection === 'Open Folder') {
                                vscode.env.openExternal(vscode.Uri.file(path.dirname(exportPath)));
                            }
                        });
                    } catch (error) {
                        vscode.window.showErrorMessage(`Export failed: ${error}`);
                    }
                    break;
                case 'clearMetrics':
                    const confirmation = await vscode.window.showWarningMessage(
                        'Are you sure you want to clear all metrics data?',
                        'Yes, Clear All',
                        'Cancel'
                    );
                    if (confirmation === 'Yes, Clear All') {
                        await this.clearMetrics();
                        panel.dispose();
                    }
                    break;
            }
        });
    }

    private getMetricsDashboardContent(
        metrics: ScanMetrics, 
        topIssues: Array<{type: string, count: number}>,
        recentScans: ScanRecord[]
    ): string {
        const fixRate = metrics.totalIssuesFound > 0 ? 
            ((metrics.totalIssuesFixed / metrics.totalIssuesFound) * 100).toFixed(1) : '0';

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Metrics Dashboard</title>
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
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .metric-card {
            background-color: var(--vscode-textBlockQuote-background);
            border: 1px solid var(--vscode-textBlockQuote-border);
            border-radius: 8px;
            padding: 20px;
            text-align: center;
        }
        .metric-value {
            font-size: 2em;
            font-weight: bold;
            color: var(--vscode-textLink-foreground);
            margin-bottom: 5px;
        }
        .metric-label {
            color: var(--vscode-descriptionForeground);
            font-size: 0.9em;
        }
        .section {
            background-color: var(--vscode-textCodeBlock-background);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .section h3 {
            color: var(--vscode-textLink-foreground);
            margin-top: 0;
        }
        .issue-item, .scan-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            border-bottom: 1px solid var(--vscode-textBlockQuote-border);
        }
        .issue-item:last-child, .scan-item:last-child {
            border-bottom: none;
        }
        .badge {
            background-color: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 0.8em;
        }
        .actions {
            margin-top: 30px;
            text-align: center;
        }
        .btn {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            cursor: pointer;
            margin: 0 10px;
        }
        .btn:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .btn-danger {
            background-color: var(--vscode-errorForeground);
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📊 SecureCode Assistant Metrics</h1>
        <p>Your security scanning statistics and insights</p>
    </div>

    <div class="metrics-grid">
        <div class="metric-card">
            <div class="metric-value">${metrics.totalScans}</div>
            <div class="metric-label">Total Scans</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${metrics.totalIssuesFound}</div>
            <div class="metric-label">Issues Found</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${metrics.totalIssuesFixed}</div>
            <div class="metric-label">Issues Fixed</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${fixRate}%</div>
            <div class="metric-label">Fix Rate</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${metrics.averageIssuesPerScan.toFixed(1)}</div>
            <div class="metric-label">Avg Issues/Scan</div>
        </div>
    </div>

    <div class="section">
        <h3>🔥 Top Security Issues</h3>
        ${topIssues.map(issue => `
            <div class="issue-item">
                <span>${issue.type}</span>
                <span class="badge">${issue.count}</span>
            </div>
        `).join('')}
        ${topIssues.length === 0 ? '<p>No issues found yet. Great job! 🎉</p>' : ''}
    </div>

    <div class="section">
        <h3>📝 Recent Scan Activity</h3>
        ${recentScans.map(scan => `
            <div class="scan-item">
                <div>
                    <strong>${scan.fileName}</strong><br>
                    <small>${new Date(scan.timestamp).toLocaleString()}</small>
                </div>
                <div>
                    <span class="badge">${scan.issuesFound} found</span>
                    ${scan.issuesFixed > 0 ? `<span class="badge">${scan.issuesFixed} fixed</span>` : ''}
                </div>
            </div>
        `).join('')}
        ${recentScans.length === 0 ? '<p>No scan history yet. Start scanning to see activity here!</p>' : ''}
    </div>

    <div class="actions">
        <button class="btn" onclick="exportMetrics()">📊 Export Metrics</button>
        <button class="btn btn-danger" onclick="clearMetrics()">🗑️ Clear All Data</button>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        function exportMetrics() {
            vscode.postMessage({ command: 'exportMetrics' });
        }
        
        function clearMetrics() {
            vscode.postMessage({ command: 'clearMetrics' });
        }
    </script>
</body>
</html>`;
    }
}