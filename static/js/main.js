document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const uploadBtn = document.getElementById('upload-btn');
    const uploadSection = document.getElementById('upload-section');
    const progressSection = document.getElementById('progress-section');
    const logSection = document.getElementById('log-section');
    const resultSection = document.getElementById('result-section');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    const progressStatus = document.getElementById('progress-status');
    const logContainer = document.getElementById('log-container');
    const textResult = document.getElementById('text-result');
    const charCount = document.getElementById('char-count');
    const wordCount = document.getElementById('word-count');
    const copyBtn = document.getElementById('copy-btn');
    const downloadBtn = document.getElementById('download-btn');
    const searchBtn = document.getElementById('search-btn');
    const restartBtn = document.getElementById('restart-btn');
    const clearLogBtn = document.getElementById('clear-log');
    const downloadLogBtn = document.getElementById('download-log');
    const fileInfo = document.getElementById('file-info');
    const fileName = document.getElementById('file-name');
    const fileSize = document.getElementById('file-size');
    const removeFileBtn = document.getElementById('remove-file');
    const searchContainer = document.getElementById('search-container');
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');
    const notificationContainer = document.getElementById('notification-container');
    
    // Progress steps
    const stepUpload = document.getElementById('step-upload');
    const stepExtract = document.getElementById('step-extract');
    const stepScan = document.getElementById('step-scan');
    const stepOCR = document.getElementById('step-ocr');
    const stepComplete = document.getElementById('step-complete');
    
    // Socket.IO connection
    const socket = io();
    
    // State
    let currentJobId = null;
    let progress = 0;
    let currentFile = null;
    let logEntries = [];
    
    // Event listeners
    uploadBtn.addEventListener('click', () => fileInput.click());
    
    dropZone.addEventListener('click', () => fileInput.click());
    
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });
    
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });
    
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        
        if (e.dataTransfer.files.length) {
            handleFile(e.dataTransfer.files[0]);
        }
    });
    
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
            handleFile(fileInput.files[0]);
        }
    });
    
    removeFileBtn.addEventListener('click', () => {
        resetFileSelection();
    });
    
    copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(textResult.textContent)
            .then(() => {
                showNotification('Text copied to clipboard!', 'success');
            })
            .catch(err => {
                console.error('Failed to copy text: ', err);
                showNotification('Failed to copy text', 'error');
            });
    });
    
    downloadBtn.addEventListener('click', () => {
        const blob = new Blob([textResult.textContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'extracted_text.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showNotification('Text file downloaded!', 'success');
    });
    
    searchBtn.addEventListener('click', () => {
        searchContainer.classList.toggle('hidden');
        if (!searchContainer.classList.contains('hidden')) {
            searchInput.focus();
        }
    });
    
    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        if (searchTerm.length < 2) {
            searchResults.textContent = '';
            return;
        }
        
        const text = textResult.textContent;
        const regex = new RegExp(searchTerm, 'gi');
        const matches = text.match(regex);
        
        if (matches) {
            searchResults.textContent = `Found ${matches.length} occurrence(s) of "${searchTerm}"`;
        } else {
            searchResults.textContent = `No matches found for "${searchTerm}"`;
        }
    });
    
    restartBtn.addEventListener('click', resetApp);
    
    clearLogBtn.addEventListener('click', () => {
        logContainer.innerHTML = '';
        logEntries = [];
        showNotification('Log cleared', 'info');
    });
    
    downloadLogBtn.addEventListener('click', () => {
        const logText = logEntries.map(entry => 
            `[${entry.timestamp}] ${entry.severity}: ${entry.message}`
        ).join('\n');
        
        const blob = new Blob([logText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'process_log.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showNotification('Log file downloaded!', 'success');
    });
    
    // Socket.IO event handlers
    socket.on('connect', () => {
        console.log('Connected to server');
    });
    
    socket.on('job_update', (data) => {
        if (data.job_id === currentJobId) {
            handleJobUpdate(data.event);
        }
    });
    
    // Functions
    function handleFile(file) {
        if (!file.name.endsWith('.zip')) {
            showNotification('Please upload a ZIP file', 'error');
            return;
        }
        
        if (file.size > 50 * 1024 * 1024) { // 50MB limit
            showNotification('File size exceeds 50MB limit', 'error');
            return;
        }
        
        // Store file info
        currentFile = file;
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
        fileInfo.classList.remove('hidden');
        
        // Show file selected state
        dropZone.style.borderColor = 'var(--secondary-color)';
        dropZone.style.backgroundColor = 'rgba(46, 204, 113, 0.1)';
        dropZone.querySelector('i').className = 'fas fa-check-circle fa-3x';
        dropZone.querySelector('p').textContent = 'File selected successfully';
    }
    
    function resetFileSelection() {
        currentFile = null;
        fileInput.value = '';
        fileInfo.classList.add('hidden');
        
        // Reset drop zone
        dropZone.style.borderColor = '';
        dropZone.style.backgroundColor = '';
        dropZone.querySelector('i').className = 'fas fa-cloud-upload-alt fa-3x';
        dropZone.querySelector('p').textContent = 'Drag & drop your ZIP file here';
    }
    
    function startProcessing() {
        if (!currentFile) {
            showNotification('Please select a file first', 'error');
            return;
        }
        
        resetApp();
        showProgress();
        
        const formData = new FormData();
        formData.append('file', currentFile);
        
        fetch('/upload', {
            method: 'POST',
            body: formData
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Upload failed');
            }
            return response.json();
        })
        .then(data => {
            currentJobId = data.job_id;
            addLogEntry('INFO', 'Upload successful', 'File uploaded successfully');
            updateStepStatus('upload', 'completed');
            updateStepStatus('extract', 'active');
        })
        .catch(error => {
            showNotification('Upload failed: ' + error.message, 'error');
            resetApp();
        });
    }
    
    function handleJobUpdate(event) {
        addLogEntry(event.severity, event.event, event.message);
        
        switch (event.event) {
            case 'JOB_STARTED':
                updateProgress(5);
                progressStatus.textContent = 'Initializing...';
                break;
            case 'VALIDATION_SUCCESS':
                updateProgress(10);
                progressStatus.textContent = 'Validating ZIP file...';
                break;
            case 'EXTRACTION_STARTED':
                updateProgress(15);
                progressStatus.textContent = 'Extracting files...';
                updateStepStatus('extract', 'active');
                break;
            case 'FILE_EXTRACTED':
                progressStatus.textContent = `Extracting: ${event.data.filename}`;
                break;
            case 'EXTRACTION_COMPLETED':
                updateProgress(30);
                progressStatus.textContent = 'Files extracted successfully';
                updateStepStatus('extract', 'completed');
                updateStepStatus('scan', 'active');
                break;
            case 'IMAGE_SCAN_STARTED':
                updateProgress(35);
                progressStatus.textContent = 'Scanning for images...';
                break;
            case 'IMAGE_FOUND':
                progressStatus.textContent = `Found image: ${event.data.filename}`;
                break;
            case 'IMAGE_SCAN_COMPLETED':
                updateProgress(50);
                progressStatus.textContent = `Found ${event.data.count} images`;
                updateStepStatus('scan', 'completed');
                updateStepStatus('ocr', 'active');
                break;
            case 'OCR_STARTED':
                updateProgress(55);
                progressStatus.textContent = `Processing image ${event.data.current}/${event.data.total}: ${event.data.filename}`;
                break;
            case 'OCR_SUCCESS':
                updateProgress(progress + (40 / event.data.total));
                progressStatus.textContent = `Processed: ${event.data.filename}`;
                break;
            case 'OCR_FAILED':
                progressStatus.textContent = `Failed to process: ${event.data.filename}`;
                break;
            case 'AGGREGATION_STARTED':
                updateProgress(90);
                progressStatus.textContent = 'Aggregating text...';
                break;
            case 'JOB_COMPLETED':
                updateProgress(100);
                progressStatus.textContent = 'Processing completed!';
                updateStepStatus('ocr', 'completed');
                updateStepStatus('complete', 'active');
                showResult(event.data.result);
                break;
            case 'JOB_FAILED':
                progressStatus.textContent = 'Processing failed!';
                showNotification('Processing failed: ' + event.message, 'error');
                break;
        }
    }
    
    function addLogEntry(severity, event, message) {
        const logEntry = {
            timestamp: new Date().toLocaleTimeString(),
            severity: severity,
            event: event,
            message: message
        };
        
        logEntries.push(logEntry);
        
        const logElement = document.createElement('div');
        logElement.className = `log-entry ${severity}`;
        logElement.innerHTML = `
            <span class="timestamp">[${logEntry.timestamp}]</span>
            <span class="event">${event}:</span>
            <span class="message">${message}</span>
        `;
        
        logContainer.appendChild(logElement);
        logContainer.scrollTop = logContainer.scrollHeight;
    }
    
    function updateProgress(value) {
        progress = Math.min(100, Math.max(progress, value));
        progressBar.style.width = `${progress}%`;
        progressText.textContent = `${progress}%`;
    }
    
    function updateStepStatus(step, status) {
        const stepElement = {
            'upload': stepUpload,
            'extract': stepExtract,
            'scan': stepScan,
            'ocr': stepOCR,
            'complete': stepComplete
        }[step];
        
        if (!stepElement) return;
        
        // Remove all status classes
        stepElement.classList.remove('active', 'completed');
        
        // Add the new status class
        if (status === 'active') {
            stepElement.classList.add('active');
        } else if (status === 'completed') {
            stepElement.classList.add('completed');
        }
    }
    
    function showProgress() {
        uploadSection.classList.add('hidden');
        progressSection.classList.remove('hidden');
        logSection.classList.remove('hidden');
        progress = 0;
        updateProgress(0);
        progressStatus.textContent = 'Initializing...';
        logContainer.innerHTML = '';
        logEntries = [];
        
        // Reset all steps
        [stepUpload, stepExtract, stepScan, stepOCR, stepComplete].forEach(step => {
            step.classList.remove('active', 'completed');
        });
        
        // Set first step as active
        updateStepStatus('upload', 'active');
    }
    
    function showResult(text) {
        resultSection.classList.remove('hidden');
        textResult.textContent = text;
        
        // Update character and word count
        const chars = text.length;
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        charCount.textContent = `${chars} characters`;
        wordCount.textContent = `${words} words`;
        
        showNotification('Text extraction completed!', 'success');
    }
    
    function resetApp() {
        uploadSection.classList.remove('hidden');
        progressSection.classList.add('hidden');
        logSection.classList.add('hidden');
        resultSection.classList.add('hidden');
        currentJobId = null;
        progress = 0;
        resetFileSelection();
    }
    
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const iconClass = {
            'success': 'fa-check-circle',
            'error': 'fa-exclamation-circle',
            'warning': 'fa-exclamation-triangle',
            'info': 'fa-info-circle'
        }[type] || 'fa-info-circle';
        
        notification.innerHTML = `
            <i class="fas ${iconClass}"></i>
            <span>${message}</span>
        `;
        
        notificationContainer.appendChild(notification);
        
        // Auto remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
    
    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    // Add a button to start processing after file selection
    const startProcessingBtn = document.createElement('button');
    startProcessingBtn.className = 'btn primary-btn';
    startProcessingBtn.innerHTML = '<i class="fas fa-play"></i> Start Processing';
    startProcessingBtn.style.marginTop = '15px';
    startProcessingBtn.style.width = '100%';
    
    startProcessingBtn.addEventListener('click', startProcessing);
    
    // Insert the button after the file info
    fileInfo.parentNode.insertBefore(startProcessingBtn, fileInfo.nextSibling);
});
