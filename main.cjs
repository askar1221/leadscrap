// main.cjs - CommonJS Electron main process
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;

const execAsync = promisify(exec);

let mainWindow;
let isRunning = false;
let currentPhase = 'idle';

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    title: 'Funnel Radar Pro - Lead Intelligence Platform',
    show: false,
    // Make it look like a real app
    titleBarStyle: 'hiddenInset',
    frame: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true
  });

  // Load the gui.html file
  mainWindow.loadFile('gui.html');

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
    
    // Open DevTools in development
    if (process.argv.includes('--dev')) {
      mainWindow.webContents.openDevTools();
    }
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Create application menu
  createMenu();
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Export Results',
          accelerator: 'CmdOrCtrl+E',
          click: () => {
            mainWindow.webContents.send('export-results');
          }
        },
        {
          label: 'Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow.webContents.send('open-settings');
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Run',
      submenu: [
        {
          label: 'Phase 1: Business Intelligence',
          accelerator: 'CmdOrCtrl+1',
          click: () => {
            mainWindow.webContents.send('run-phase', 'phase1');
          }
        },
        {
          label: 'Phase 2: Prospect Capture',
          accelerator: 'CmdOrCtrl+2',
          click: () => {
            mainWindow.webContents.send('run-phase', 'phase2');
          }
        },
        {
          label: 'Phase 3: Opportunity Analysis',
          accelerator: 'CmdOrCtrl+3',
          click: () => {
            mainWindow.webContents.send('run-phase', 'phase3');
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => {
            shell.openExternal('https://github.com/your-repo/funnel-radar');
          }
        },
        {
          label: 'About Funnel Radar Pro',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Funnel Radar Pro',
              message: 'Funnel Radar Pro v2.1.0',
              detail: 'Lead Intelligence Platform for Copywriters\n\nBuilt for copywriting coaches and copywriters who want to automate their lead generation process.\n\n© 2024 Funnel Radar Pro'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// IPC handlers for communication with renderer process
ipcMain.handle('run-phase', async (event, phase) => {
  if (isRunning) {
    return { success: false, error: 'Another phase is already running' };
  }

  try {
    isRunning = true;
    currentPhase = phase;
    
    let scriptPath;
    let description;
    
    switch (phase) {
      case 'phase1':
        scriptPath = 'main-ultra-simple.js';
        description = 'Business Intelligence Scan';
        break;
      case 'phase2':
        scriptPath = 'phase2.js';
        description = 'Automated Prospect Capture';
        break;
      case 'phase3':
        scriptPath = 'phase3.js';
        description = 'Opportunity Analysis Engine';
        break;
      default:
        throw new Error('Invalid phase specified');
    }

    // Check if script exists
    try {
      await fs.access(scriptPath);
    } catch {
      throw new Error(`${scriptPath} not found. Please ensure Phase ${phase.slice(-1)} is properly set up.`);
    }

    // Run the script
    const { stdout, stderr } = await execAsync(`node ${scriptPath}`);
    
    isRunning = false;
    currentPhase = 'idle';
    
    return { 
      success: true, 
      output: stdout, 
      warnings: stderr,
      phase: phase,
      description: description
    };
    
  } catch (error) {
    isRunning = false;
    currentPhase = 'idle';
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-status', () => {
  return {
    isRunning,
    currentPhase,
    timestamp: new Date().toISOString()
  };
});

ipcMain.handle('get-files', async () => {
  try {
    const files = await fs.readdir(__dirname);
    
    // Group files by type
    const leadFiles = files.filter(f => f.includes('leads') && !f.includes('phase'));
    const analysisFiles = files.filter(f => f.includes('analysis') || f.includes('outreach'));
    const screenshotFiles = files.filter(f => f.endsWith('.png'));
    const csvFiles = files.filter(f => f.endsWith('.csv'));
    
    return {
      leadFiles,
      analysisFiles,
      screenshotFiles,
      csvFiles
    };
  } catch (error) {
    return { error: error.message };
  }
});

ipcMain.handle('open-file', async (event, filename) => {
  try {
    const filePath = path.join(__dirname, filename);
    await fs.access(filePath);
    shell.openPath(filePath);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// App event handlers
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

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
