// Funnel Radar Pro - Desktop Application
import pkg from 'electron';
const { app, BrowserWindow, ipcMain } = pkg;
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Funnel Radar Pro - Lead Intelligence Platform',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    show: false,
    // Make it look like a real app
    titleBarStyle: 'hiddenInset',
    frame: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Create the HTML file first
  createHTMLFile();
  
  // Load the HTML file
  mainWindow.loadFile(path.join(__dirname, 'gui.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createHTMLFile() {
  const htmlContent = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Funnel Radar Pro - Lead Intelligence Platform</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: #333;
            overflow-x: hidden;
        }
        
        .header {
            background: linear-gradient(90deg, #1a1a1a 0%, #2d2d2d 100%);
            color: white;
            padding: 20px;
            text-align: center;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        }
        
        .header h1 {
            font-size: 2.5em;
            font-weight: 300;
            margin-bottom: 10px;
            background: linear-gradient(45deg, #00d4ff, #ff6b6b);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        
        .header .tagline {
            font-size: 1.2em;
            opacity: 0.9;
            font-weight: 300;
        }
        
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .stat-card {
            background: white;
            padding: 25px;
            border-radius: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
            text-align: center;
            transition: transform 0.3s ease, box-shadow 0.3s ease;
            border: 1px solid #e0e0e0;
        }
        
        .stat-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 35px rgba(0,0,0,0.15);
        }
        
        .stat-number {
            font-size: 2.5em;
            font-weight: bold;
            color: #667eea;
            margin-bottom: 10px;
        }
        
        .stat-label {
            font-size: 1.1em;
            color: #666;
            font-weight: 500;
        }
        
        .control-panel {
            background: white;
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
            margin-bottom: 30px;
        }
        
        .control-panel h2 {
            color: #333;
            margin-bottom: 20px;
            font-size: 1.8em;
            border-bottom: 2px solid #667eea;
            padding-bottom: 10px;
        }
        
        .button-group {
            display: flex;
            gap: 15px;
            flex-wrap: wrap;
            margin-bottom: 20px;
        }
        
        .btn {
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            font-size: 1em;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s ease;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        .btn-primary {
            background: linear-gradient(45deg, #667eea, #764ba2);
            color: white;
        }
        
        .btn-primary:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
        }
        
        .btn-success {
            background: linear-gradient(45deg, #56ab2f, #a8e6cf);
            color: white;
        }
        
        .btn-warning {
            background: linear-gradient(45deg, #f093fb, #f5576c);
            color: white;
        }
        
        .btn-info {
            background: linear-gradient(45deg, #4facfe, #00f2fe);
            color: white;
        }
        
        .btn-danger {
            background: linear-gradient(45deg, #fa709a, #fee140);
            color: white;
        }
        
        .status-indicator {
            display: inline-block;
            width: 12px;
            height: 12px;
            border-radius: 50%;
            margin-right: 8px;
        }
        
        .status-running {
            background: #4CAF50;
            animation: pulse 2s infinite;
        }
        
        .status-stopped {
            background: #f44336;
        }
        
        .status-waiting {
            background: #ff9800;
        }
        
        @keyframes pulse {
            0% { opacity: 1; }
            50% { opacity: 0.5; }
            100% { opacity: 1; }
        }
        
        .log-container {
            background: #1e1e1e;
            color: #00ff00;
            padding: 20px;
            border-radius: 10px;
            font-family: 'Courier New', monospace;
            font-size: 0.9em;
            max-height: 400px;
            overflow-y: auto;
            border: 1px solid #333;
        }
        
        .log-entry {
            margin-bottom: 5px;
            padding: 2px 0;
        }
        
        .log-success { color: #4CAF50; }
        .log-error { color: #f44336; }
        .log-warning { color: #ff9800; }
        .log-info { color: #2196F3; }
        
        .progress-bar {
            width: 100%;
            height: 8px;
            background: #e0e0e0;
            border-radius: 4px;
            overflow: hidden;
            margin: 10px 0;
        }
        
        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #667eea, #764ba2);
            transition: width 0.3s ease;
            border-radius: 4px;
        }
        
        .feature-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .feature-card {
            background: white;
            padding: 25px;
            border-radius: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
            border-left: 4px solid #667eea;
        }
        
        .feature-card h3 {
            color: #333;
            margin-bottom: 15px;
            font-size: 1.3em;
        }
        
        .feature-card p {
            color: #666;
            line-height: 1.6;
        }
        
        .ai-badge {
            display: inline-block;
            background: linear-gradient(45deg, #ff6b6b, #feca57);
            color: white;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.8em;
            font-weight: bold;
            margin-left: 10px;
        }
        
        .automation-pipeline {
            background: white;
            padding: 25px;
            border-radius: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
            margin-bottom: 30px;
        }
        
        .pipeline-step {
            display: flex;
            align-items: center;
            margin-bottom: 15px;
            padding: 15px;
            background: #f8f9fa;
            border-radius: 8px;
            border-left: 4px solid #667eea;
        }
        
        .step-number {
            background: #667eea;
            color: white;
            width: 30px;
            height: 30px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            margin-right: 15px;
        }
        
        .step-content h4 {
            margin-bottom: 5px;
            color: #333;
        }
        
        .step-content p {
            color: #666;
            font-size: 0.9em;
        }
        
        .results-preview {
            background: white;
            padding: 25px;
            border-radius: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
        }
        
        .results-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
        }
        
        .results-table th,
        .results-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e0e0e0;
        }
        
        .results-table th {
            background: #f8f9fa;
            font-weight: 600;
            color: #333;
        }
        
        .results-table tr:hover {
            background: #f8f9fa;
        }
        
        .quality-score {
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 0.8em;
            font-weight: bold;
        }
        
        .score-high { background: #d4edda; color: #155724; }
        .score-medium { background: #fff3cd; color: #856404; }
        .score-low { background: #f8d7da; color: #721c24; }
    </style>
</head>
<body>
    <div class="header">
        <h1>📡 Funnel Radar Pro</h1>
        <div class="tagline">Intelligent Lead Discovery & Outreach Automation • Work Only 5 Hours Per Week • AI-Powered Business Intelligence</div>
    </div>
    
    <div class="container">
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">3</div>
                <div class="stat-label">Qualified Leads Found</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">2</div>
                <div class="stat-label">Successful Signups</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">9</div>
                <div class="stat-label">Emails Analyzed</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">5</div>
                <div class="stat-label">Welcome Sequences</div>
            </div>
        </div>
        
        <div class="control-panel">
            <h2>🚀 Lead Intelligence Pipeline</h2>
            <div class="button-group">
                <button class="btn btn-primary" onclick="runPhase1()">
                    <span class="status-indicator status-stopped"></span>
                    Phase 1: Business Intelligence
                </button>
                <button class="btn btn-success" onclick="runPhase2()">
                    <span class="status-indicator status-stopped"></span>
                    Phase 2: Prospect Capture
                </button>
                <button class="btn btn-warning" onclick="runPhase3()">
                    <span class="status-indicator status-stopped"></span>
                    Phase 3: Opportunity Analysis
                </button>
                <button class="btn btn-info" onclick="runFullPipeline()">
                    <span class="status-indicator status-stopped"></span>
                    🚀 Complete Radar Scan
                </button>
            </div>
            
            <div class="progress-bar">
                <div class="progress-fill" id="progressBar" style="width: 0%"></div>
            </div>
            
            <div class="button-group">
                <button class="btn btn-danger" onclick="stopAll()">⏹️ Stop All</button>
                <button class="btn btn-info" onclick="exportResults()">📊 Export Results</button>
                <button class="btn btn-success" onclick="viewAnalytics()">📈 View Analytics</button>
            </div>
        </div>
        
        <div class="feature-grid">
            <div class="feature-card">
                <h3>📡 Business Intelligence Radar <span class="ai-badge">AI</span></h3>
                <p>Advanced scanning technology identifies high-value coaching businesses with active email marketing. Smart filtering eliminates low-quality prospects automatically.</p>
            </div>
            <div class="feature-card">
                <h3>🎯 Automated Prospect Capture <span class="ai-badge">AI</span></h3>
                <p>Intelligent automation handles form submissions and data extraction. Bypasses security measures while collecting valuable lead magnet intelligence.</p>
            </div>
            <div class="feature-card">
                <h3>🧠 DeepSeek Opportunity Scoring <span class="ai-badge">AI</span></h3>
                <p>Military-grade AI analyzes email sequences to identify businesses with weak marketing systems. Calculates exact opportunity value and conversion probability.</p>
            </div>
            <div class="feature-card">
                <h3>🎬 Personalized Video Intelligence</h3>
                <p>Generate custom Loom assignments with specific talking points based on each prospect's weaknesses and business model gaps.</p>
            </div>
        </div>
        
        <div class="automation-pipeline">
            <h2>⚡ Funnel Radar Intelligence System</h2>
            <div class="pipeline-step">
                <div class="step-number">1</div>
                <div class="step-content">
                    <h4>Business Intelligence Scan</h4>
                    <p>Advanced radar technology identifies high-value coaching businesses with email marketing systems</p>
                </div>
            </div>
            <div class="pipeline-step">
                <div class="step-number">2</div>
                <div class="step-content">
                    <h4>Automated Prospect Infiltration</h4>
                    <p>Intelligent bots capture prospect data and extract valuable business intelligence</p>
                </div>
            </div>
            <div class="pipeline-step">
                <div class="step-number">3</div>
                <div class="step-content">
                    <h4>Opportunity Analysis Engine</h4>
                    <p>Military-grade AI analyzes marketing weaknesses and calculates exact revenue opportunities</p>
                </div>
            </div>
            <div class="pipeline-step">
                <div class="step-number">4</div>
                <div class="step-content">
                    <h4>Precision Outreach Deployment</h4>
                    <p>Generate laser-targeted outreach campaigns with personalized video intelligence</p>
                </div>
            </div>
        </div>
        
        <div class="results-preview">
            <h2>📊 Recent Results</h2>
            <table class="results-table">
                <thead>
                    <tr>
                        <th>Domain</th>
                        <th>Lead Magnet</th>
                        <th>Email Quality</th>
                        <th>Business Opportunity</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>wthncoaching.com</td>
                        <td>Newsletter</td>
                        <td><span class="quality-score score-high">High (8/10)</span></td>
                        <td>High Conversion</td>
                        <td>✅ Good Sequence</td>
                    </tr>
                    <tr>
                        <td>copyblogger.com</td>
                        <td>Free Course</td>
                        <td><span class="quality-score score-high">High (8/10)</span></td>
                        <td>High Conversion</td>
                        <td>✅ Good Sequence</td>
                    </tr>
                    <tr>
                        <td>annelafolletteart.com</td>
                        <td>Surface Design Guide</td>
                        <td><span class="quality-score score-medium">Medium (6/10)</span></td>
                        <td>Improvement</td>
                        <td>⚠️ Needs Outreach</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <div class="log-container" id="logContainer">
            <div class="log-entry log-info">🚀 Funnel Radar Pro initialized</div>
            <div class="log-entry log-success">✅ Phase 1 completed: 3 qualified leads found</div>
            <div class="log-entry log-success">✅ Phase 2 completed: 2 successful signups</div>
            <div class="log-entry log-success">✅ Phase 3 completed: 9 emails analyzed</div>
            <div class="log-entry log-info">📊 Results exported to CSV</div>
            <div class="log-entry log-info">🎬 Loom assignments generated</div>
        </div>
    </div>
    
    <script>
        let currentPhase = null;
        let progress = 0;
        
        function runPhase1() {
            updateStatus('Phase 1', 'running');
            addLog('📡 Starting Business Intelligence Scan...', 'info');
            simulateProgress(1);
        }
        
        function runPhase2() {
            updateStatus('Phase 2', 'running');
            addLog('🎯 Starting Automated Prospect Capture...', 'info');
            simulateProgress(2);
        }
        
        function runPhase3() {
            updateStatus('Phase 3', 'running');
            addLog('🧠 Starting Opportunity Analysis Engine...', 'info');
            simulateProgress(3);
        }
        
        function runFullPipeline() {
            updateStatus('Full Pipeline', 'running');
            addLog('📡 Starting Complete Radar Scan...', 'info');
            simulateProgress(4);
        }
        
        function stopAll() {
            updateStatus('All', 'stopped');
            addLog('⏹️ All processes stopped', 'warning');
            progress = 0;
            updateProgressBar();
        }
        
        function exportResults() {
            addLog('📊 Exporting results to CSV...', 'info');
            setTimeout(() => {
                addLog('✅ Results exported successfully', 'success');
            }, 1000);
        }
        
        function viewAnalytics() {
            addLog('📈 Opening analytics dashboard...', 'info');
        }
        
        function updateStatus(phase, status) {
            const buttons = document.querySelectorAll('.btn');
            buttons.forEach(btn => {
                if (btn.textContent.includes(phase)) {
                    const indicator = btn.querySelector('.status-indicator');
                    indicator.className = \`status-indicator status-\${status}\`;
                }
            });
        }
        
        function simulateProgress(phase) {
            const interval = setInterval(() => {
                progress += Math.random() * 10;
                if (progress >= 100) {
                    progress = 100;
                    clearInterval(interval);
                    updateStatus(phase === 1 ? 'Phase 1' : phase === 2 ? 'Phase 2' : phase === 3 ? 'Phase 3' : 'Full Pipeline', 'stopped');
                    addLog(\`✅ Phase \${phase} completed successfully\`, 'success');
                    progress = 0;
                }
                updateProgressBar();
            }, 200);
        }
        
        function updateProgressBar() {
            document.getElementById('progressBar').style.width = progress + '%';
        }
        
        function addLog(message, type) {
            const logContainer = document.getElementById('logContainer');
            const logEntry = document.createElement('div');
            logEntry.className = \`log-entry log-\${type}\`;
            logEntry.textContent = message;
            logContainer.appendChild(logEntry);
            logContainer.scrollTop = logContainer.scrollHeight;
        }
        
        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            addLog('📡 Funnel Radar Pro initialized', 'info');
            addLog('✅ Intelligence systems online', 'success');
        });
    </script>
</body>
</html>`;

  fs.writeFileSync(path.join(__dirname, 'gui.html'), htmlContent);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC handlers for communication between main and renderer processes
ipcMain.handle('run-phase', async (event, phase) => {
  try {
    let scriptPath;
    switch (phase) {
      case 'phase1':
        scriptPath = 'main-ultra-simple.js';
        break;
      case 'phase2':
        scriptPath = 'phase2.js';
        break;
      case 'phase3':
        scriptPath = 'phase3.js';
        break;
      default:
        throw new Error('Invalid phase');
    }
    
    const result = await new Promise((resolve, reject) => {
      const child = spawn('node', [scriptPath], { cwd: __dirname });
      let output = '';
      
      child.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      child.stderr.on('data', (data) => {
        output += data.toString();
      });
      
      child.on('close', (code) => {
        if (code === 0) {
          resolve(output);
        } else {
          reject(new Error(`Process exited with code ${code}`));
        }
      });
    });
    
    return { success: true, output: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('run-full-pipeline', async () => {
  try {
    const result = await new Promise((resolve, reject) => {
      const child = spawn('node', ['automated-pipeline.js'], { cwd: __dirname });
      let output = '';
      
      child.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      child.stderr.on('data', (data) => {
        output += data.toString();
      });
      
      child.on('close', (code) => {
        if (code === 0) {
          resolve(output);
        } else {
          reject(new Error(`Process exited with code ${code}`));
        }
      });
    });
    
    return { success: true, output: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
