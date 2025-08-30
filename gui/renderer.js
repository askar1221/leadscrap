// renderer.js
// Frontend logic for Funnel Radar Desktop App

const { ipcRenderer } = require('electron');

// Global state
let currentPhase = 'idle';
let isRunning = false;
let startTime = null;
let progressInterval = null;

// DOM elements
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const currentPhaseElement = document.getElementById('current-phase');
const runningStatusElement = document.getElementById('running-status');
const lastUpdateElement = document.getElementById('last-update');
const progressSection = document.getElementById('progress-section');
const progressTitle = document.getElementById('progress-title');
const progressTime = document.getElementById('progress-time');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const logContent = document.getElementById('log-content');

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    refreshFiles();
    updateStatus();
});

// Initialize app
function initializeApp() {
    addLogEntry('Funnel Radar started successfully', 'info');
    addLogEntry('Ready to run automation phases', 'info');
    
    // Set up event listeners
    setupEventListeners();
    
    // Start status update loop
    setInterval(updateStatus, 5000);
}

// Set up event listeners
function setupEventListeners() {
    // Listen for messages from main process
    ipcRenderer.on('run-phase', (event, data) => {
        handlePhaseResult(data);
    });
    
    ipcRenderer.on('export-results', () => {
        exportAllResults();
    });
    
    ipcRenderer.on('open-settings', () => {
        openSettings();
    });
}

// Run a specific phase
async function runPhase(phase) {
    if (isRunning) {
        showNotification('Another phase is already running', 'warning');
        return;
    }
    
    try {
        // Update UI state
        setRunningState(true, phase);
        showProgressSection(phase);
        
        addLogEntry(`Starting ${phase}...`, 'info');
        
        // Call main process
        const result = await ipcRenderer.invoke('run-phase', phase);
        
        if (result.success) {
            handlePhaseSuccess(result);
        } else {
            handlePhaseError(result.error);
        }
        
    } catch (error) {
        handlePhaseError(error.message);
    } finally {
        setRunningState(false);
        hideProgressSection();
    }
}

// Handle phase success
function handlePhaseSuccess(result) {
    addLogEntry(`${result.description} completed successfully`, 'success');
    showNotification(`${result.description} completed!`, 'success');
    
    // Update phase status
    updatePhaseStatus(result.phase, 'completed');
    
    // Refresh files
    refreshFiles();
    
    // Show output in log
    if (result.output) {
        addLogEntry(`Output: ${result.output}`, 'info');
    }
    
    if (result.warnings) {
        addLogEntry(`Warnings: ${result.warnings}`, 'warning');
    }
}

// Handle phase error
function handlePhaseError(error) {
    addLogEntry(`Error: ${error}`, 'error');
    showNotification(`Phase failed: ${error}`, 'error');
    
    // Update phase status
    updatePhaseStatus(currentPhase, 'error');
}

// Set running state
function setRunningState(running, phase = null) {
    isRunning = running;
    currentPhase = phase || 'idle';
    
    // Update UI elements
    const buttons = document.querySelectorAll('.btn-primary');
    buttons.forEach(btn => {
        btn.disabled = running;
        if (running) {
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Running...';
        } else {
            // Reset button text based on phase
            const phaseId = btn.closest('.phase-card').id;
            if (phaseId === 'phase1-card') {
                btn.innerHTML = '<i class="fas fa-play"></i> Start Phase 1';
            } else if (phaseId === 'phase2-card') {
                btn.innerHTML = '<i class="fas fa-play"></i> Start Phase 2';
            } else if (phaseId === 'phase3-card') {
                btn.innerHTML = '<i class="fas fa-play"></i> Start Phase 3';
            }
        }
    });
    
    // Update status indicators
    updateStatusIndicators();
}

// Update status indicators
function updateStatusIndicators() {
    if (isRunning) {
        statusDot.className = 'status-dot running';
        statusText.textContent = 'Running';
        currentPhaseElement.textContent = currentPhase.replace('phase', 'Phase ');
        runningStatusElement.textContent = 'Yes';
    } else {
        statusDot.className = 'status-dot idle';
        statusText.textContent = 'Ready';
        currentPhaseElement.textContent = 'Idle';
        runningStatusElement.textContent = 'No';
    }
    
    lastUpdateElement.textContent = new Date().toLocaleTimeString();
}

// Show progress section
function showProgressSection(phase) {
    const phaseNames = {
        'phase1': 'Phase 1: Lead Finding & Qualification',
        'phase2': 'Phase 2: Email Signup Automation',
        'phase3': 'Phase 3: Email Analysis & Founder Detection'
    };
    
    progressTitle.textContent = phaseNames[phase] || 'Running Phase...';
    progressSection.style.display = 'block';
    
    // Start progress timer
    startTime = Date.now();
    progressInterval = setInterval(updateProgress, 1000);
    
    // Simulate progress (since we don't have real-time progress from scripts)
    simulateProgress();
}

// Hide progress section
function hideProgressSection() {
    progressSection.style.display = 'none';
    
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

// Update progress
function updateProgress() {
    if (startTime) {
        const elapsed = Date.now() - startTime;
        const minutes = Math.floor(elapsed / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        progressTime.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
}

// Simulate progress bar
function simulateProgress() {
    let progress = 0;
    const progressStep = setInterval(() => {
        if (!isRunning) {
            clearInterval(progressStep);
            return;
        }
        
        progress += Math.random() * 15;
        if (progress > 90) progress = 90;
        
        progressFill.style.width = `${progress}%`;
        
        const messages = [
            'Initializing...',
            'Processing data...',
            'Running automation...',
            'Almost complete...'
        ];
        
        const messageIndex = Math.floor(progress / 25);
        if (messageIndex < messages.length) {
            progressText.textContent = messages[messageIndex];
        }
    }, 2000);
}

// Update phase status
function updatePhaseStatus(phase, status) {
    const phaseCard = document.getElementById(`${phase}-card`);
    if (!phaseCard) return;
    
    const statusElement = phaseCard.querySelector('.phase-status .status-text');
    if (!statusElement) return;
    
    const statusTexts = {
        'completed': '✅ Completed successfully',
        'error': '❌ Failed - check log',
        'running': '🔄 Running...',
        'ready': 'Ready to run'
    };
    
    statusElement.textContent = statusTexts[status] || 'Ready to run';
    statusElement.className = `status-text ${status}`;
}

// Refresh files
async function refreshFiles() {
    try {
        const files = await ipcRenderer.invoke('get-files');
        
        if (files.error) {
            addLogEntry(`Error loading files: ${files.error}`, 'error');
            return;
        }
        
        updateFileLists(files);
        
    } catch (error) {
        addLogEntry(`Error refreshing files: ${error.message}`, 'error');
    }
}

// Update file lists
function updateFileLists(files) {
    // Lead files
    updateFileList('lead-files', files.leadFiles, 'lead');
    
    // Analysis files
    updateFileList('analysis-files', files.analysisFiles, 'analysis');
    
    // Screenshot files
    updateFileList('screenshot-files', files.screenshotFiles, 'screenshot');
    
    // CSV files
    updateFileList('csv-files', files.csvFiles, 'csv');
}

// Update a specific file list
function updateFileList(containerId, files, fileType) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    if (!files || files.length === 0) {
        container.innerHTML = '<p class="no-files">No files found</p>';
        return;
    }
    
    container.innerHTML = '';
    
    files.forEach(file => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        
        const fileName = document.createElement('span');
        fileName.className = 'file-name';
        fileName.textContent = file;
        
        const fileActions = document.createElement('div');
        fileActions.className = 'file-actions';
        
        // Open button
        const openBtn = document.createElement('button');
        openBtn.className = 'btn-icon';
        openBtn.innerHTML = '<i class="fas fa-external-link-alt"></i>';
        openBtn.title = 'Open file';
        openBtn.onclick = () => openFile(file);
        
        // Download button for CSV files
        if (fileType === 'csv') {
            const downloadBtn = document.createElement('button');
            downloadBtn.className = 'btn-icon';
            downloadBtn.innerHTML = '<i class="fas fa-download"></i>';
            downloadBtn.title = 'Download CSV';
            downloadBtn.onclick = () => downloadFile(file);
            fileActions.appendChild(downloadBtn);
        }
        
        fileActions.appendChild(openBtn);
        fileItem.appendChild(fileName);
        fileItem.appendChild(fileActions);
        container.appendChild(fileItem);
    });
}

// Open a file
async function openFile(filename) {
    try {
        const result = await ipcRenderer.invoke('open-file', filename);
        if (result.success) {
            addLogEntry(`Opened file: ${filename}`, 'info');
        } else {
            addLogEntry(`Error opening file: ${result.error}`, 'error');
        }
    } catch (error) {
        addLogEntry(`Error opening file: ${error.message}`, 'error');
    }
}

// Download a file
function downloadFile(filename) {
    // Create a temporary link to download the file
    const link = document.createElement('a');
    link.href = `file://${require('path').join(__dirname, '..', filename)}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    addLogEntry(`Downloaded file: ${filename}`, 'info');
}

// View phase details
function viewPhaseDetails(phase) {
    const modal = document.getElementById('phase-details-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    
    const phaseDetails = {
        'phase1': {
            title: 'Phase 1: Lead Finding & Qualification',
            description: 'This phase searches for potential clients and qualifies businesses for email opt-ins.',
            features: [
                'Google search automation',
                'Business qualification',
                'Lead scoring',
                'Export to CSV'
            ],
            requirements: [
                'SERP API key configured',
                'Internet connection',
                'Valid search queries'
            ],
            output: 'leads.txt, qualified-leads.txt'
        },
        'phase2': {
            title: 'Phase 2: Email Signup Automation',
            description: 'Automatically signs up to email lists and handles various types of captchas.',
            features: [
                'Puppeteer automation',
                'Captcha detection',
                'Multiple submission strategies',
                'Screenshot capture',
                'Retry system'
            ],
            requirements: [
                'DeepSeek API key configured',
                'Chrome/Chromium browser',
                'Valid lead URLs'
            ],
            output: 'leads-signed-up.txt, screenshots'
        },
        'phase3': {
            title: 'Phase 3: Email Analysis & Founder Detection',
            description: 'Analyzes emails, detects founder names, and generates outreach-ready CSV files.',
            features: [
                'Gmail API integration',
                'Email content analysis',
                'Founder name detection',
                'Welcome sequence quality assessment',
                'Personalized outreach templates',
                'Instantly.ai ready CSV'
            ],
            requirements: [
                'Gmail API credentials',
                'OAuth2 authentication',
                'Completed Phase 2'
            ],
            output: 'email-analysis.csv, outreach templates'
        }
    };
    
    const details = phaseDetails[phase];
    if (!details) return;
    
    modalTitle.textContent = details.title;
    
    modalBody.innerHTML = `
        <div class="phase-details">
            <p class="description">${details.description}</p>
            
            <div class="details-section">
                <h4>Key Features</h4>
                <ul>
                    ${details.features.map(feature => `<li>${feature}</li>`).join('')}
                </ul>
            </div>
            
            <div class="details-section">
                <h4>Requirements</h4>
                <ul>
                    ${details.requirements.map(req => `<li>${req}</li>`).join('')}
                </ul>
            </div>
            
            <div class="details-section">
                <h4>Output Files</h4>
                <p><strong>${details.output}</strong></p>
            </div>
        </div>
    `;
    
    modal.style.display = 'block';
}

// Close modal
function closeModal() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.style.display = 'none';
    });
}

// Open settings
function openSettings() {
    const modal = document.getElementById('settings-modal');
    modal.style.display = 'block';
    
    // Load current settings
    loadSettings();
}

// Load settings
function loadSettings() {
    // This would load from a config file or environment
    // For now, just set defaults
    document.getElementById('test-mode-enabled').checked = false;
    document.getElementById('test-sites-count').value = '3';
}

// Save settings
function saveSettings() {
    const testMode = document.getElementById('test-mode-enabled').checked;
    const testCount = document.getElementById('test-sites-count').value;
    
    // Save settings (this would save to a config file)
    addLogEntry('Settings saved', 'info');
    showNotification('Settings saved successfully', 'success');
    
    closeModal();
}

// Refresh files
function refreshFiles() {
    refreshFiles();
    addLogEntry('Files refreshed', 'info');
}

// Export all results
function exportAllResults() {
    addLogEntry('Exporting all results...', 'info');
    showNotification('Export started', 'info');
    
    // This would trigger a comprehensive export
    // For now, just refresh files
    refreshFiles();
}

// Clear log
function clearLog() {
    logContent.innerHTML = '';
    addLogEntry('Log cleared', 'info');
}

// Export log
function exportLog() {
    const logText = Array.from(logContent.children)
        .map(entry => `${entry.querySelector('.log-time').textContent} - ${entry.querySelector('.log-message').textContent}`)
        .join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `funnel-radar-log-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
    addLogEntry('Log exported', 'info');
}

// Add log entry
function addLogEntry(message, type = 'info') {
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = new Date().toLocaleTimeString();
    
    const msg = document.createElement('span');
    msg.className = 'log-message';
    msg.textContent = message;
    
    // Add type-specific styling
    if (type === 'error') {
        msg.style.color = 'var(--error-color)';
    } else if (type === 'warning') {
        msg.style.color = 'var(--warning-color)';
    } else if (type === 'success') {
        msg.style.color = 'var(--success-color)';
    }
    
    entry.appendChild(time);
    entry.appendChild(msg);
    
    logContent.appendChild(entry);
    
    // Auto-scroll to bottom
    logContent.scrollTop = logContent.scrollHeight;
    
    // Limit log entries to prevent memory issues
    if (logContent.children.length > 100) {
        logContent.removeChild(logContent.firstChild);
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    // Style the notification
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: var(--radius);
        color: white;
        font-weight: 500;
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
    `;
    
    // Set background color based on type
    if (type === 'error') {
        notification.style.backgroundColor = 'var(--error-color)';
    } else if (type === 'warning') {
        notification.style.backgroundColor = 'var(--warning-color)';
    } else if (type === 'success') {
        notification.style.backgroundColor = 'var(--success-color)';
    } else {
        notification.style.backgroundColor = 'var(--primary-color)';
    }
    
    document.body.appendChild(notification);
    
    // Remove notification after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }, 5000);
}

// Update status
async function updateStatus() {
    try {
        const status = await ipcRenderer.invoke('get-status');
        
        if (status.isRunning !== isRunning || status.currentPhase !== currentPhase) {
            isRunning = status.isRunning;
            currentPhase = status.currentPhase;
            updateStatusIndicators();
        }
        
    } catch (error) {
        console.error('Error updating status:', error);
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
};

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
    
    .phase-details .description {
        font-size: 1rem;
        color: var(--text-secondary);
        margin-bottom: 1.5rem;
        line-height: 1.6;
    }
    
    .details-section {
        margin-bottom: 1.5rem;
    }
    
    .details-section h4 {
        font-size: 1rem;
        font-weight: 600;
        margin-bottom: 0.75rem;
        color: var(--text-primary);
    }
    
    .details-section ul {
        list-style: none;
        padding-left: 0;
    }
    
    .details-section li {
        padding: 0.5rem 0;
        border-bottom: 1px solid var(--border-color);
        position: relative;
        padding-left: 1.5rem;
    }
    
    .details-section li::before {
        content: '✓';
        position: absolute;
        left: 0;
        color: var(--success-color);
        font-weight: 600;
    }
    
    .details-section li:last-child {
        border-bottom: none;
    }
`;
document.head.appendChild(style);
