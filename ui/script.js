// DOM Elements
const csvFileInput = document.getElementById('csvFile');
const nicheKeywordInput = document.getElementById('nicheKeyword');
const runBtn = document.getElementById('runBtn');
const btnText = document.getElementById('btnText');
const downloadBtn = document.getElementById('downloadBtn');
const logArea = document.getElementById('logArea');
const clearLogBtn = document.getElementById('clearLogBtn');
const statsRow = document.getElementById('statsRow');
const totalCount = document.getElementById('totalCount');
const successCount = document.getElementById('successCount');
const failedCount = document.getElementById('failedCount');

// State
let isRunning = false;
let resultsUrl = null;
let stats = {
    total: 0,
    success: 0,
    failed: 0
};

// Log functions
function clearLog() {
    logArea.innerHTML = '';
}

function addLog(message, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry log-${type}`;
    
    const timestamp = new Date().toLocaleTimeString();
    entry.innerHTML = `<span class="text-gray-400">[${timestamp}]</span> ${message}`;
    
    logArea.appendChild(entry);
    logArea.scrollTop = logArea.scrollHeight;
}

function updateStats(total, success, failed) {
    stats = { total, success, failed };
    totalCount.textContent = total;
    successCount.textContent = success;
    failedCount.textContent = failed;
    statsRow.classList.remove('hidden');
}

// Clear log button
clearLogBtn.addEventListener('click', () => {
    clearLog();
    addLog('Log cleared', 'info');
});

// Run automation
runBtn.addEventListener('click', async () => {
    // Validate
    if (!csvFileInput.files || csvFileInput.files.length === 0) {
        addLog('❌ Please upload a CSV file', 'error');
        return;
    }

    const file = csvFileInput.files[0];
    const keyword = nicheKeywordInput.value.trim();

    // Prepare form data
    const formData = new FormData();
    formData.append('csv', file);
    if (keyword) {
        formData.append('keyword', keyword);
    }

    // Start processing
    isRunning = true;
    runBtn.disabled = true;
    downloadBtn.disabled = true;
    resultsUrl = null;
    btnText.textContent = '⏳ Processing...';
    
    clearLog();
    addLog('🚀 Starting automation...', 'info');
    addLog(`📄 File: ${file.name}`, 'info');
    if (keyword) {
        addLog(`🔍 Filtering by niche: ${keyword}`, 'info');
    }
    addLog('', 'info');

    try {
        // Send request to backend
        const response = await fetch('/run', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const result = await response.json();
        
        // Start polling for logs
        if (result.jobId) {
            pollLogs(result.jobId);
        }

    } catch (error) {
        addLog(`❌ Error: ${error.message}`, 'error');
        isRunning = false;
        runBtn.disabled = false;
        btnText.textContent = '🚀 Run Automation';
    }
});

// Poll for logs (SSE alternative)
async function pollLogs(jobId) {
    const pollInterval = setInterval(async () => {
        try {
            const response = await fetch(`/logs/${jobId}`);
            const data = await response.json();
            
            // Add new logs
            if (data.logs && data.logs.length > 0) {
                data.logs.forEach(log => {
                    addLog(log.message, log.type || 'info');
                });
            }

            // Update stats
            if (data.stats) {
                updateStats(data.stats.total, data.stats.success, data.stats.failed);
            }

            // Check if complete
            if (data.status === 'completed') {
                clearInterval(pollInterval);
                onComplete(data.resultsUrl);
            } else if (data.status === 'failed') {
                clearInterval(pollInterval);
                onError(data.error);
            }

        } catch (error) {
            clearInterval(pollInterval);
            addLog(`❌ Polling error: ${error.message}`, 'error');
            isRunning = false;
            runBtn.disabled = false;
            btnText.textContent = '🚀 Run Automation';
        }
    }, 1000); // Poll every second
}

// On completion
function onComplete(url) {
    isRunning = false;
    runBtn.disabled = false;
    btnText.textContent = '🚀 Run Automation';
    
    addLog('', 'info');
    addLog('✅ Automation completed successfully!', 'success');
    addLog(`📊 Total processed: ${stats.total}`, 'success');
    addLog(`✅ Successful: ${stats.success}`, 'success');
    addLog(`❌ Failed: ${stats.failed}`, 'error');
    
    if (url) {
        resultsUrl = url;
        downloadBtn.disabled = false;
        addLog('📥 Results ready for download', 'success');
    }
}

// On error
function onError(errorMessage) {
    isRunning = false;
    runBtn.disabled = false;
    btnText.textContent = '🚀 Run Automation';
    
    addLog('', 'info');
    addLog(`❌ Automation failed: ${errorMessage}`, 'error');
}

// Download button
downloadBtn.addEventListener('click', () => {
    if (resultsUrl) {
        addLog('📥 Downloading results...', 'info');
        window.location.href = resultsUrl;
    }
});

// File upload feedback
csvFileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
        const file = e.target.files[0];
        addLog(`📁 File selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`, 'info');
    }
});

// Initial message
addLog('👋 Welcome to CMB List Signer', 'info');
addLog('Upload your lead list CSV and click Run Automation to begin', 'info');

