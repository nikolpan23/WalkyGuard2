// Report Chatbot Implementation
let chatState = {
    step: 'initial',
    incidentType: null,
    severity: null,
    location: null,
    description: '',
    evidence: [],
    timestamp: null,
    currentQuestion: 0,
    answers: {}
};

let currentLocationCoords = null;
let reportMap = null;

// Initialize the report page
document.addEventListener('DOMContentLoaded', function() {
    console.log('Report page DOM loaded');
    
    // Check Firebase authentication state
    firebase.auth().onAuthStateChanged((user) => {
        if (user) {
            console.log('User is authenticated:', user.uid);
            console.log('User email:', user.email);
        } else {
            console.log('User is not authenticated');
            // Still allow the report page to load, but uploads will fail with a clear message
        }
    });
    
    initializeChat();
    requestLocation(); // Location functionality
    loadUserInfo(); // Load user's anonymous username
});

function loadUserInfo() {
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const usernameDisplay = document.getElementById('reporterUsername');
    
    if (usernameDisplay) {
        if (userData.anonymousUsername) {
            usernameDisplay.textContent = userData.anonymousUsername;
        } else {
            usernameDisplay.textContent = 'Loading...';
            // Try to get it after a delay
            setTimeout(() => {
                const updatedUserData = JSON.parse(localStorage.getItem('user') || '{}');
                if (updatedUserData.anonymousUsername) {
                    usernameDisplay.textContent = updatedUserData.anonymousUsername;
                } else {
                    usernameDisplay.textContent = `Guard${Math.floor(Math.random() * 999)}`;
                }
            }, 2000);
        }
    }
}

function goBack() {
    window.history.back();
}

function initializeChat() {
    chatState.timestamp = new Date().toISOString();
    
    // Add notification about report expiry
    addBotMessage("ðŸ“‹ Welcome to the incident reporting system! Please note that reports are automatically removed after 12 hours to protect privacy.");
    
    // Ensure chat starts at the top to show welcome message
    scrollToTop();
    
    // Add initial load class for CSS styling
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
        chatMessages.classList.add('initial-load');
        // Remove the class after a short delay
        setTimeout(() => {
            chatMessages.classList.remove('initial-load');
        }, 1000);
    }
}

// Incident type selection
function selectIncidentType(type) {
    chatState.incidentType = type;
    chatState.step = 'severity';
    
    addUserMessage(getIncidentTypeText(type));
    
    setTimeout(() => {
        askSeverityLevel();
    }, 500);
}

function getIncidentTypeText(type) {
    const types = {
        'suspicious': 'Suspicious Activity',
        'lighting': 'Poor Lighting',
        'harassment': 'Street Harassment',
        'road': 'Unsafe Road Conditions',
        'other': 'Other Safety Concern'
    };
    return types[type] || type;
}

function askSeverityLevel() {
    addBotMessage("How urgent is this situation?");
    
    const severityOptions = [
        { id: 'low', text: 'Low Priority', icon: 'fas fa-info-circle', color: '#28a745' },
        { id: 'medium', text: 'Medium Priority', icon: 'fas fa-exclamation', color: '#ffc107' },
        { id: 'high', text: 'High Priority', icon: 'fas fa-exclamation-triangle', color: '#fd7e14' },
        { id: 'emergency', text: 'Emergency', icon: 'fas fa-bolt', color: '#dc3545' }
    ];
    
    addQuickReplies(severityOptions, selectSeverity);
}

function selectSeverity(severity) {
    chatState.severity = severity;
    chatState.step = 'details';
    
    const severityTexts = {
        'low': 'Low Priority',
        'medium': 'Medium Priority', 
        'high': 'High Priority',
        'emergency': 'Emergency'
    };
    
    addUserMessage(severityTexts[severity]);
    
    setTimeout(() => {
        askForDetails();
    }, 500);
}

function askForDetails() {
    addBotMessage("Can you provide more details about what happened? (Optional - you can skip this)");
    
    enableTextInput();
    
    const skipOptions = [
        { id: 'skip', text: 'Skip Description', icon: 'fas fa-forward' }
    ];
    
    addQuickReplies(skipOptions, () => {
        chatState.step = 'evidence';
        disableTextInput();
        setTimeout(() => {
            askForEvidence();
        }, 500);
    });
}

function askForEvidence() {
    addBotMessage("Would you like to add any photos, videos, or other evidence to support your report? You can upload multiple files.");
    showMediaUploadSection();
}

function askForLocation() {
    addBotMessage("Where did this incident occur? You can search for a location below or I'll use your current location. You can also drag the marker to adjust the exact spot.");
    showLocationSection();
    
    if (currentLocationCoords) {
        displayLocation(currentLocationCoords.lat, currentLocationCoords.lng);
    }
    
    setTimeout(() => {
        askForFinalSubmission();
    }, 3000);
}

function askForFinalSubmission() {
    addBotMessage("Great! Let me summarize your report before submitting:");
    showReportSummary();
    showSubmitSection();
}

// Message handling
function addBotMessage(text) {
    const messagesContainer = document.getElementById('chatMessages');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message bot-message';
    
    messageDiv.innerHTML = `
        <div class="message-avatar">
            <img src="assets/images/chatbot_mascot.png" alt="Walky" class="chatbot-profile">
        </div>
        <div class="message-content">
            <p>${text}</p>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

function addUserMessage(text) {
    const messagesContainer = document.getElementById('chatMessages');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message user-message';
    
    messageDiv.innerHTML = `
        <div class="message-content">
            <p>${text}</p>
        </div>
        <div class="message-avatar">
            <i class="fas fa-user"></i>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

function addQuickReplies(options, callback) {
    const quickRepliesDiv = document.getElementById('quickReplies');
    quickRepliesDiv.innerHTML = '';
    
    options.forEach(option => {
        const button = document.createElement('button');
        button.className = 'quick-reply-btn';
        button.innerHTML = `
            ${option.icon ? `<i class="${option.icon}"></i>` : ''}
            ${option.text}
        `;
        
        if (option.color) {
            button.style.borderColor = option.color;
            button.style.color = option.color;
        }
        
        button.onclick = () => {
            if (typeof callback === 'function') {
                callback(option.id);
            } else {
                callback();
            }
            quickRepliesDiv.classList.add('hidden');
        };
        
        quickRepliesDiv.appendChild(button);
    });
    
    quickRepliesDiv.classList.remove('hidden');
    scrollToBottom();
}

function enableTextInput() {
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const inputContainer = document.querySelector('.input-container');
    
    // Show the input container
    inputContainer.classList.remove('hidden');
    
    chatInput.disabled = false;
    sendBtn.disabled = false;
    chatInput.placeholder = "Type your description here...";
    chatInput.focus();
}

function disableTextInput() {
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    
    chatInput.disabled = true;
    sendBtn.disabled = true;
    chatInput.value = '';
    chatInput.placeholder = "Type your message...";
}

function sendMessage() {
    const chatInput = document.getElementById('chatInput');
    const message = chatInput.value.trim();
    
    if (!message) return;
    
    addUserMessage(message);
    
    if (chatState.step === 'details') {
        chatState.description = message;
        chatState.step = 'evidence';
        disableTextInput();
        
        setTimeout(() => {
            askForEvidence();
        }, 500);
    }
    
    chatInput.value = '';
}

// Handle Enter key in location search input
document.addEventListener('DOMContentLoaded', function() {
    const locationSearchInput = document.getElementById('locationSearchInput');
    if (locationSearchInput) {
        locationSearchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchLocationManually();
            }
        });
    }
});

// Handle Enter key in chat input
document.addEventListener('DOMContentLoaded', function() {
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && !chatInput.disabled) {
                sendMessage();
            }
        });
    }
});

// Media upload functionality
function showMediaUploadSection() {
    document.getElementById('mediaUploadSection').classList.remove('hidden');
    scrollToBottom();
}

function triggerPhotoUpload() {
    console.log('triggerPhotoUpload called');
    const photoInput = document.getElementById('photoUpload');
    if (photoInput) {
        console.log('Photo input found, triggering click');
        photoInput.click();
    } else {
        console.error('Photo input element not found');
        addBotMessage("Error: Photo upload not available. Please refresh the page.");
    }
}

function triggerVideoUpload() {
    document.getElementById('videoUpload').click();
}

function recordVoiceNote() {
    addBotMessage("Voice recording feature coming soon! For now, you can add a photo/video or skip this step.");
}

function skipEvidence() {
    chatState.step = 'location';
    document.getElementById('mediaUploadSection').classList.add('hidden');
    
    setTimeout(() => {
        askForLocation();
    }, 500);
}

function continueAfterMedia() {
    chatState.step = 'location';
    document.getElementById('mediaUploadSection').classList.add('hidden');
    
    if (chatState.evidence.length > 0) {
        const mediaCount = chatState.evidence.length;
        const mediaTypes = chatState.evidence.map(e => e.type).join(', ');
        addBotMessage(`Great! You've uploaded ${mediaCount} file(s) (${mediaTypes}). Now let's set the location for this incident.`);
    } else {
        addBotMessage("No worries! Let's continue without evidence. Now let's set the location for this incident.");
    }
    
    setTimeout(() => {
        askForLocation();
    }, 500);
}

// Handle photo and video upload
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM Content Loaded - setting up file upload listeners');
    
    const photoUpload = document.getElementById('photoUpload');
    const videoUpload = document.getElementById('videoUpload');
    
    if (photoUpload) {
        console.log('Photo upload element found, adding event listener');
        photoUpload.addEventListener('change', function(e) {
            console.log('Photo upload change event triggered');
            const files = Array.from(e.target.files);
            console.log('Files selected:', files.length);
            
            if (files.length > 0) {
                files.forEach(file => {
                    console.log('Processing file:', file.name, file.type, file.size);
                    handleMediaUpload(file, 'photo');
                });
            } else {
                console.log('No files selected');
            }
        });
    } else {
        console.error('Photo upload element not found!');
    }
    
    if (videoUpload) {
        console.log('Video upload element found, adding event listener');
        videoUpload.addEventListener('change', function(e) {
            console.log('Video upload change event triggered');
            const files = Array.from(e.target.files);
            console.log('Files selected:', files.length);
            
            if (files.length > 0) {
                files.forEach(file => {
                    console.log('Processing file:', file.name, file.type, file.size);
                    handleMediaUpload(file, 'video');
                });
            } else {
                console.log('No files selected');
            }
        });
    } else {
        console.error('Video upload element not found!');
    }
});

// Display media preview for desktop
function createMediaPreview(file, type, uploadResult = null) {
    const preview = document.createElement('div');
    preview.className = 'media-preview';
    
    if (type === 'photo') {
        const img = document.createElement('img');
        img.alt = 'Evidence photo';
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
        img.style.borderRadius = '8px';
        
        // Create object URL for immediate preview
        const objectURL = URL.createObjectURL(file);
        img.src = objectURL;
        
        // Clean up object URL when image loads
        img.onload = () => {
            URL.revokeObjectURL(objectURL);
        };
        
        preview.appendChild(img);
    } else if (type === 'video') {
        const video = document.createElement('video');
        video.controls = true;
        video.muted = true;
        video.style.maxWidth = '100%';
        video.style.height = 'auto';
        video.style.borderRadius = '8px';
        
        // Create object URL for immediate preview
        const objectURL = URL.createObjectURL(file);
        video.src = objectURL;
        
        // Clean up object URL when video loads
        video.onloadeddata = () => {
            URL.revokeObjectURL(objectURL);
        };
        
        preview.appendChild(video);
    }
    
    // Add type indicator
    const typeIndicator = document.createElement('div');
    typeIndicator.className = 'media-type-indicator';
    typeIndicator.textContent = type === 'photo' ? 'Photo' : 'Video';
    typeIndicator.style.position = 'absolute';
    typeIndicator.style.top = '8px';
    typeIndicator.style.left = '8px';
    typeIndicator.style.background = 'rgba(0,0,0,0.7)';
    typeIndicator.style.color = 'white';
    typeIndicator.style.padding = '4px 8px';
    typeIndicator.style.borderRadius = '4px';
    typeIndicator.style.fontSize = '12px';
    preview.appendChild(typeIndicator);
    
    // Add remove button
    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-media';
    removeBtn.innerHTML = '<i class="fas fa-times"></i>';
    removeBtn.style.position = 'absolute';
    removeBtn.style.top = '8px';
    removeBtn.style.right = '8px';
    removeBtn.style.background = 'rgba(255,0,0,0.8)';
    removeBtn.style.color = 'white';
    removeBtn.style.border = 'none';
    removeBtn.style.borderRadius = '50%';
    removeBtn.style.width = '24px';
    removeBtn.style.height = '24px';
    removeBtn.style.cursor = 'pointer';
    removeBtn.style.display = 'flex';
    removeBtn.style.alignItems = 'center';
    removeBtn.style.justifyContent = 'center';
    removeBtn.onclick = () => removeMedia(removeBtn);
    preview.appendChild(removeBtn);
    
    // Style the preview container
    preview.style.position = 'relative';
    preview.style.display = 'inline-block';
    preview.style.margin = '8px';
    preview.style.maxWidth = '200px';
    preview.style.border = '2px solid #e0e0e0';
    preview.style.borderRadius = '8px';
    preview.style.overflow = 'hidden';
    
    return preview;
}

function handleMediaUpload(file, type) {
    console.log('handleMediaUpload called with:', file.name, type);
    const uploadedMedia = document.getElementById('uploadedMedia');
    
    if (!uploadedMedia) {
        console.error('uploadedMedia element not found');
        addBotMessage("Error: Upload area not found. Please refresh the page.");
        return;
    }
    
    // Validate file size (max 50MB for videos, 10MB for photos)
    const maxSize = type === 'video' ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxSize) {
        const sizeLimit = type === 'video' ? '50MB' : '10MB';
        console.log('File too large:', file.size, 'bytes, limit:', maxSize);
        addBotMessage(`File too large! ${type === 'video' ? 'Videos' : 'Photos'} must be under ${sizeLimit}.`);
        return;
    }
    
    // Validate file type
    const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const validVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/avi'];
    
    console.log('File type:', file.type);
    
    if (type === 'photo' && !validImageTypes.includes(file.type)) {
        console.log('Invalid image type:', file.type);
        addBotMessage("Please upload a valid image file (JPEG, PNG, GIF, or WebP).");
        return;
    }
    
    if (type === 'video' && !validVideoTypes.includes(file.type)) {
        console.log('Invalid video type:', file.type);
        addBotMessage("Please upload a valid video file (MP4, WebM, QuickTime, or AVI).");
        return;
    }
    
    console.log('File validation passed');
    
    // Show upload progress
    const mediaType = type === 'photo' ? 'Photo' : 'Video';
    if (chatState.evidence.length === 0) {
        addBotMessage(`Uploading ${mediaType.toLowerCase()}... Please wait.`);
    }
    
    // Create preview using the new function
    console.log('Creating media preview...');
    const preview = createMediaPreview(file, type);
    uploadedMedia.appendChild(preview);
    console.log('Preview added to DOM');
    
    // Check Firebase authentication before upload
    const user = firebase.auth().currentUser;
    console.log('Current user:', user ? user.uid : 'Not authenticated');
    
    if (!user) {
        preview.remove();
        addBotMessage("âš ï¸ Upload requires authentication. Attempting to sign in...");
        
        // Try to sign in anonymously as fallback
        firebase.auth().signInAnonymously()
            .then((userCredential) => {
                console.log('Anonymous sign-in successful:', userCredential.user.uid);
                addBotMessage("âœ… Signed in successfully! Please try uploading again.");
            })
            .catch((error) => {
                console.error('Anonymous sign-in failed:', error);
                addBotMessage("âŒ Sign-in failed. Please refresh the page and log in first.");
            });
        return;
    }
    
    console.log('Starting upload process...');
    
    // Check if we're on localhost to show appropriate message
    const isLocalhost = window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1' ||
                       window.location.hostname.includes('192.168.');
    
    if (isLocalhost) {
        console.log('Running on localhost - will prioritize PHP uploads');
    }
    
    // Use our enhanced upload system with multiple fallbacks
    (window.safewalkUploadFile ? 
        window.safewalkUploadFile(file, type) : 
        (window.FirebaseUploadHelper ? 
            window.FirebaseUploadHelper.uploadFile(file, 'reports') : 
            Promise.reject(new Error('No upload method available')))
    )
    .then(uploadResult => {
        console.log('Upload successful:', uploadResult);
        
        // Store file reference with upload data
        chatState.evidence.push({
            type: type,
            file: file,
            preview: URL.createObjectURL(file),
            name: file.name,
            size: file.size,
            url: uploadResult.url,
            firebaseURL: uploadResult.url,
            firebasePath: uploadResult.path || '',
            fileName: uploadResult.fileName || uploadResult.name || file.name,
            serverPath: uploadResult.path || '',
            method: uploadResult.method || 'unknown'
        });
        
        console.log('Evidence stored, total files:', chatState.evidence.length);
        
        // Get method description
        let methodText = 'server';
        if (uploadResult.method) {
            if (uploadResult.method.includes('firebase') || uploadResult.method.includes('v9')) {
                methodText = 'Firebase';
            } else if (uploadResult.method.includes('php') || uploadResult.method.includes('base64')) {
                methodText = 'server';
            } else if (uploadResult.method.includes('local')) {
                methodText = 'temporary storage';
            }
        }
        
        // Add warning for local storage
        let successMessage = `${mediaType} uploaded successfully to ${methodText}!`;
        if (uploadResult.warning) {
            successMessage += ` (Note: ${uploadResult.warning})`;
        }
        
        successMessage += ` ${chatState.evidence.length === 1 ? 'You can add more or click Continue when ready.' : `You now have ${chatState.evidence.length} files uploaded.`}`;
        
        addBotMessage(successMessage);
    })
    .catch(error => {
        console.error('Upload failed:', error);
        
        // Remove preview if upload failed
        preview.remove();
        
        // Provide specific error messages for common issues
        let errorMessage = `Failed to upload ${mediaType.toLowerCase()}: `;
        
        if (error.message.includes('Authentication')) {
            errorMessage += "Please ensure you're logged in.";
        } else if (error.message.includes('CORS') || error.message.includes('blocked')) {
            errorMessage += "Upload blocked by browser security. The system will try a different method next time.";
        } else if (error.code === 'storage/unauthorized') {
            errorMessage += "Permission denied. Please ensure you're logged in.";
        } else if (error.code === 'storage/canceled') {
            errorMessage += "Upload was canceled.";
        } else if (error.code === 'storage/quota-exceeded') {
            errorMessage += "Storage quota exceeded.";
        } else if (error.code === 'storage/invalid-format') {
            errorMessage += "Invalid file format.";
        } else if (error.message.includes('network')) {
            errorMessage += "Network error. Please check your connection.";
        } else {
            errorMessage += error.message;
        }
        
        errorMessage += " Please try again or skip adding media.";
        addBotMessage(errorMessage);
    });
    
    // Clear the input so same file can be selected again
    if (type === 'photo') {
        document.getElementById('photoUpload').value = '';
    } else {
        document.getElementById('videoUpload').value = '';
    }
}

function removeMedia(button) {
    const preview = button.parentElement;
    const index = Array.from(preview.parentElement.children).indexOf(preview);
    
    chatState.evidence.splice(index, 1);
    preview.remove();
}

// Enhanced hybrid upload function - tries Firebase v9 first, then v8, then PHP
async function uploadFileToStorage(file) {
    console.log('ðŸš€ Enhanced uploadFileToStorage called for:', file.name);
    
    try {
        // Method 1: Try Firebase v9 modular SDK first (best CORS handling)
        if (window.uploadToFirebaseV9) {
            console.log('ðŸ”¥ Attempting Firebase v9 modular upload...');
            try {
                const result = await window.uploadToFirebaseV9(file);
                console.log('âœ… Firebase v9 upload successful!');
                return {
                    fileName: result.name,
                    downloadURL: result.url,
                    fullPath: result.path,
                    size: result.size,
                    type: result.contentType,
                    method: 'firebase_v9'
                };
            } catch (v9Error) {
                console.log('âŒ Firebase v9 failed:', v9Error.message);
                console.log('ðŸ”„ Falling back to Firebase v8 compat...');
            }
        }

        // Method 2: Try Firebase v8 compat (existing method)
        console.log('ðŸ”¥ Attempting Firebase v8 compat upload...');
        try {
            const firebaseResult = await uploadFileToFirebaseStorage(file);
            console.log('âœ… Firebase v8 upload successful!');
            return {
                fileName: firebaseResult.fileName,
                downloadURL: firebaseResult.downloadURL,
                fullPath: firebaseResult.fullPath,
                size: firebaseResult.size,
                type: firebaseResult.type,
                method: 'firebase_v8'
            };
        } catch (firebaseError) {
            console.log('âŒ Firebase v8 failed:', firebaseError.message);
            
            // Check if it's a CORS or network error
            if (firebaseError.message.includes('CORS') || 
                firebaseError.message.includes('network') ||
                firebaseError.message.includes('blocked') ||
                firebaseError.message.includes('fetch') ||
                firebaseError.code === 'storage/unknown' ||
                firebaseError.name === 'TypeError') {
                
                console.log('ðŸš§ CORS/Network issue detected, falling back to PHP upload...');
            } else {
                console.log('ðŸ”„ Other Firebase error, trying PHP fallback...');
            }
        }

        // Method 3: PHP server fallback
        console.log('ðŸ›¡ï¸ Using PHP server upload as fallback...');
        try {
            const phpResult = await uploadFileToServer(file);
            console.log('âœ… PHP upload successful!');
            return {
                fileName: phpResult.filename,
                downloadURL: null, // PHP doesn't provide direct URL
                fullPath: null,
                size: file.size,
                type: file.type,
                serverPath: phpResult.upload_path,
                method: 'php'
            };
        } catch (phpError) {
            console.error('âŒ PHP upload also failed:', phpError);
            throw new Error(`All upload methods failed. Please check your internet connection and try again.`);
        }

    } catch (error) {
        console.error('âŒ Upload process failed:', error);
        throw new Error(`Upload failed: ${error.message}`);
    }
}

// Enhanced PHP upload function (restored as fallback)
async function uploadFileToServer(file) {
    console.log('ðŸ›¡ï¸ Starting PHP server upload for:', file.name);
    
    const formData = new FormData();
    formData.append('evidence', file); // Use 'evidence' to match PHP endpoint
    formData.append('type', 'report'); // Add type identifier
    
    try {
        const response = await fetch('api/media/upload.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('ðŸ“„ PHP response:', result);
        
        if (result.success) {
            console.log('âœ… PHP upload successful:', result.filename);
            return {
                filename: result.filename,
                upload_path: result.path,
                size: result.size || file.size,
                url: result.url || null
            };
        } else {
            throw new Error(result.error || 'PHP upload failed');
        }
    } catch (error) {
        console.error('âŒ PHP upload error:', error);
        throw error;
    }
}
// Enhanced Firebase v8 upload function with better authentication
async function uploadFileToFirebaseStorage(file) {
    console.log('ðŸ”¥ uploadFileToFirebaseStorage called with:', file.name);
    
    try {
        // Ensure authentication using enhanced function
        let user = getCurrentUser();
        if (!user) {
            console.log('ðŸ” No user authenticated, using ensureAuthentication...');
            user = await ensureAuthentication();
        }
        
        console.log('âœ… User authenticated for upload:', user.uid);

        // Create a unique file name with timestamp and user ID
        const timestamp = Date.now();
        const fileExtension = file.name.split('.').pop();
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const fileName = `evidence_${user.uid}_${timestamp}_${sanitizedName}`;
        
        console.log('ðŸ“ Generated filename:', fileName);
        
        // Check if Firebase Storage is available
        if (!firebase.storage) {
            throw new Error('Firebase Storage not available');
        }
        
        // Create storage reference with proper error handling
        const storageRef = firebase.storage().ref();
        console.log('ðŸ“ Storage reference created');
        
        const fileRef = storageRef.child(`reports/${fileName}`);
        console.log('ðŸ“ File reference created:', `reports/${fileName}`);
        
        // Enhanced metadata
        const metadata = {
            contentType: file.type || 'application/octet-stream',
            customMetadata: {
                'uploaded-by': user.uid,
                'upload-timestamp': timestamp.toString(),
                'original-name': file.name,
                'file-size': file.size.toString(),
                'anonymous-user': user.isAnonymous.toString()
            }
        };
        
        console.log('â¬†ï¸ Starting upload task with enhanced metadata...');
        
        // Start upload with enhanced error handling
        let uploadTask;
        try {
            uploadTask = fileRef.put(file, metadata);
            console.log('âœ… Upload task created successfully');
        } catch (uploadError) {
            console.log('âš ï¸ Standard upload failed, trying without metadata...');
            uploadTask = fileRef.put(file);
        }
        
        // Return a promise with enhanced progress tracking
        return new Promise((resolve, reject) => {
            uploadTask.on('state_changed',
                (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    console.log(`ðŸ“Š Upload progress: ${progress.toFixed(1)}%`);
                    
                    // Update UI progress if available
                    if (window.updateUploadProgress) {
                        window.updateUploadProgress(progress);
                    }
                },
                (error) => {
                    console.error('âŒ Upload error details:', {
                        code: error.code,
                        message: error.message,
                        serverResponse: error.serverResponse
                    });
                    
                    // Enhanced CORS and error detection
                    if (error.code === 'storage/unknown' || 
                        error.message.includes('CORS') ||
                        error.message.includes('blocked') ||
                        error.message.includes('fetch') ||
                        error.message.includes('network')) {
                        
                        console.log('ðŸš§ CORS/Network error detected');
                        reject(new Error('CORS_ERROR: ' + error.message));
                    } else if (error.code === 'storage/unauthorized') {
                        console.log('ðŸ” Authorization error detected');
                        reject(new Error('AUTH_ERROR: ' + error.message));
                    } else {
                        reject(error);
                    }
                },
                async () => {
                    try {
                        console.log('âœ… Upload completed, getting download URL...');
                        const downloadURL = await uploadTask.snapshot.ref.getDownloadURL();
                        console.log('ðŸ”— File available at:', downloadURL);
                        
                        resolve({
                            fileName: fileName,
                            downloadURL: downloadURL,
                            fullPath: uploadTask.snapshot.ref.fullPath,
                            size: file.size,
                            type: file.type,
                            uploadedBy: user.uid,
                            timestamp: timestamp
                        });
                    } catch (urlError) {
                        console.error('âŒ Error getting download URL:', urlError);
                        reject(urlError);
                    }
                }
            );
        });
        
    } catch (error) {
        console.error('âŒ Firebase Storage upload error:', error);
        throw error;
    }
}

// Mobile-optimized file upload handling
function initializeMobileFileHandling() {
    console.log('ðŸ“± Initializing mobile file handling...');
    
    // Detect if we're on a mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);
    
    console.log(`ðŸ“± Device detection: Mobile=${isMobile}, iOS=${isIOS}, Android=${isAndroid}`);
    
    // Mobile-specific optimizations
    if (isMobile) {
        // Enhance file input for mobile
        const fileInputs = document.querySelectorAll('input[type="file"]');
        fileInputs.forEach(input => {
            // Add mobile-specific attributes
            input.setAttribute('capture', 'environment'); // Use rear camera by default
            input.setAttribute('multiple', 'true'); // Allow multiple file selection
            
            // iOS-specific optimizations
            if (isIOS) {
                input.setAttribute('accept', 'image/*,video/*'); // Broader acceptance for iOS
            }
            
            // Android-specific optimizations
            if (isAndroid) {
                input.setAttribute('accept', 'image/*,video/*,audio/*'); // Include audio for Android
            }
            
            // Enhanced change event with mobile feedback
            input.addEventListener('change', function(e) {
                handleMobileFileSelection(e, this);
            });
        });
        
        // Add mobile-friendly upload progress feedback
        addMobileUploadFeedback();
        
        // Optimize touch interactions
        optimizeTouchInteractions();
    }
    
    console.log('âœ… Mobile file handling initialized');
}

// Handle mobile file selection with enhanced feedback
function handleMobileFileSelection(event, input) {
    const files = Array.from(event.target.files);
    console.log(`ðŸ“± Mobile file selection: ${files.length} files`);
    
    if (files.length === 0) {
        showMobileNotification('âš ï¸ No files selected', 'warning');
        return;
    }
    
    // Mobile-specific file validation
    let validFiles = [];
    let invalidFiles = [];
    
    files.forEach(file => {
        console.log(`ðŸ“„ Processing file: ${file.name} (${(file.size/1024/1024).toFixed(2)}MB, ${file.type})`);
        
        // Enhanced mobile file validation
        if (validateMobileFile(file)) {
            validFiles.push(file);
        } else {
            invalidFiles.push(file);
        }
    });
    
    if (invalidFiles.length > 0) {
        showMobileNotification(`âŒ ${invalidFiles.length} files rejected (size/type)`, 'error');
    }
    
    if (validFiles.length > 0) {
        showMobileNotification(`âœ… Selected ${validFiles.length} files for upload`, 'success');
        
        // Process files one by one for better mobile performance
        processMobileFilesSequentially(validFiles);
    }
    
    // Clear input for reuse
    input.value = '';
}

// Validate files for mobile upload
function validateMobileFile(file) {
    // Mobile-specific size limits (smaller for mobile networks)
    const maxSizeMB = 25; // 25MB for mobile
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    
    // Enhanced type checking for mobile
    const allowedTypes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/bmp',
        'video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/webm',
        'audio/mp3', 'audio/wav', 'audio/m4a', 'audio/aac'
    ];
    
    if (file.size > maxSizeBytes) {
        console.log(`âŒ File too large: ${file.name} (${(file.size/1024/1024).toFixed(2)}MB > ${maxSizeMB}MB)`);
        return false;
    }
    
    if (!allowedTypes.includes(file.type)) {
        console.log(`âŒ Invalid file type: ${file.name} (${file.type})`);
        return false;
    }
    
    return true;
}

// Process files sequentially for better mobile performance
async function processMobileFilesSequentially(files) {
    console.log(`ðŸ“± Processing ${files.length} files sequentially...`);
    
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
            showMobileNotification(`â¬†ï¸ Uploading ${i + 1}/${files.length}: ${file.name}`, 'info');
            
            // Upload with mobile-optimized settings
            const result = await uploadFileToStorage(file);
            
            showMobileNotification(`âœ… Upload ${i + 1}/${files.length} complete!`, 'success');
            
            // Add to evidence list with mobile-friendly preview
            addMobileEvidenceItem(result, file);
            
            // Small delay between uploads for mobile performance
            await new Promise(resolve => setTimeout(resolve, 500));
            
        } catch (error) {
            console.error(`âŒ Upload failed for ${file.name}:`, error);
            showMobileNotification(`âŒ Upload ${i + 1}/${files.length} failed: ${error.message}`, 'error');
        }
    }
    
    showMobileNotification(`ðŸŽ‰ All uploads complete! (${files.length} files)`, 'success');
}

// Add mobile-friendly evidence item to the list
function addMobileEvidenceItem(uploadResult, originalFile) {
    console.log('ðŸ“± Adding mobile evidence item:', uploadResult);
    
    const evidenceList = document.getElementById('evidenceList');
    if (!evidenceList) return;
    
    const item = document.createElement('div');
    item.className = 'evidence-item mobile-optimized';
    
    const isImage = originalFile.type.startsWith('image/');
    const isVideo = originalFile.type.startsWith('video/');
    const fileSize = (originalFile.size / 1024 / 1024).toFixed(2);
    
    item.innerHTML = `
        <div class="evidence-preview">
            ${isImage ? 
                `<img src="${uploadResult.downloadURL || uploadResult.url}" alt="${uploadResult.fileName}" 
                      onclick="openMobilePreview('${uploadResult.downloadURL || uploadResult.url}', '${uploadResult.fileName}', 'image')"
                      style="max-width: 100px; max-height: 100px; object-fit: cover; border-radius: 8px; cursor: pointer;">` :
                isVideo ? 
                `<video src="${uploadResult.downloadURL || uploadResult.url}" 
                        onclick="openMobilePreview('${uploadResult.downloadURL || uploadResult.url}', '${uploadResult.fileName}', 'video')"
                        style="max-width: 100px; max-height: 100px; object-fit: cover; border-radius: 8px; cursor: pointer;"
                        muted preload="metadata">
                 </video>` :
                `<div style="width: 100px; height: 100px; background: #f0f0f0; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #666;">
                    ðŸ“„ ${originalFile.type.split('/')[1].toUpperCase()}
                 </div>`
            }
        </div>
        <div class="evidence-info">
            <strong>${uploadResult.fileName || originalFile.name}</strong><br>
            <small>${fileSize}MB â€¢ ${uploadResult.method || 'Unknown'}</small><br>
            <small style="color: #28a745;">âœ… Uploaded successfully</small>
        </div>
        <button onclick="removeMobileEvidence(this)" class="remove-btn mobile-btn">
            ðŸ—‘ï¸ Remove
        </button>
    `;
    
    evidenceList.appendChild(item);
    
    // Add to global evidence array
    if (!window.evidenceFiles) {
        window.evidenceFiles = [];
    }
    
    window.evidenceFiles.push({
        file: originalFile,
        uploadResult: uploadResult,
        timestamp: new Date().toISOString()
    });
    
    console.log(`ðŸ“± Evidence item added. Total: ${window.evidenceFiles.length}`);
}

// Open mobile-optimized preview
function openMobilePreview(url, name, type) {
    console.log(`ðŸ“± Opening mobile preview: ${name} (${type})`);
    
    // Create mobile-friendly modal
    const modal = document.createElement('div');
    modal.className = 'mobile-preview-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.95);
        z-index: 10000;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 20px;
    `;
    
    const content = document.createElement('div');
    content.style.cssText = `
        max-width: 95%;
        max-height: 85%;
        position: relative;
    `;
    
    if (type === 'image') {
        content.innerHTML = `
            <img src="${url}" alt="${name}" style="max-width: 100%; max-height: 100%; border-radius: 8px;">
        `;
    } else if (type === 'video') {
        content.innerHTML = `
            <video src="${url}" controls autoplay muted style="max-width: 100%; max-height: 100%; border-radius: 8px;">
                <source src="${url}">
            </video>
        `;
    }
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = 'âœ• Close';
    closeBtn.style.cssText = `
        position: absolute;
        top: -50px;
        right: 0;
        background: rgba(255,255,255,0.2);
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 20px;
        font-size: 16px;
        cursor: pointer;
    `;
    closeBtn.onclick = () => document.body.removeChild(modal);
    
    const info = document.createElement('div');
    info.innerHTML = name;
    info.style.cssText = `
        color: white;
        text-align: center;
        margin-top: 15px;
        font-size: 14px;
    `;
    
    content.appendChild(closeBtn);
    modal.appendChild(content);
    modal.appendChild(info);
    
    modal.onclick = (e) => {
        if (e.target === modal) {
            document.body.removeChild(modal);
        }
    };
    
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    
    // Auto-close after removing modal
    modal.addEventListener('DOMNodeRemoved', () => {
        document.body.style.overflow = 'auto';
    });
}

// Remove mobile evidence item
function removeMobileEvidence(button) {
    const item = button.closest('.evidence-item');
    if (item) {
        item.remove();
        showMobileNotification('ðŸ—‘ï¸ Evidence removed', 'info');
    }
}

// Add mobile upload progress feedback
function addMobileUploadFeedback() {
    // Create mobile progress indicator
    if (!document.getElementById('mobileProgress')) {
        const progressContainer = document.createElement('div');
        progressContainer.id = 'mobileProgress';
        progressContainer.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 4px;
            background: rgba(255,255,255,0.2);
            z-index: 9999;
            display: none;
        `;
        
        const progressBar = document.createElement('div');
        progressBar.id = 'mobileProgressBar';
        progressBar.style.cssText = `
            height: 100%;
            width: 0%;
            background: linear-gradient(90deg, #667eea, #764ba2);
            transition: width 0.3s ease;
        `;
        
        progressContainer.appendChild(progressBar);
        document.body.appendChild(progressContainer);
    }
    
    // Global progress update function
    window.updateUploadProgress = function(percentage) {
        const progressContainer = document.getElementById('mobileProgress');
        const progressBar = document.getElementById('mobileProgressBar');
        
        if (progressContainer && progressBar) {
            progressContainer.style.display = 'block';
            progressBar.style.width = percentage + '%';
            
            if (percentage >= 100) {
                setTimeout(() => {
                    progressContainer.style.display = 'none';
                    progressBar.style.width = '0%';
                }, 1000);
            }
        }
    };
}

// Show mobile notifications
function showMobileNotification(message, type = 'info') {
    console.log(`ðŸ“± Mobile notification: ${message} (${type})`);
    
    // Create or update notification
    let notification = document.getElementById('mobileNotification');
    if (!notification) {
        notification = document.createElement('div');
        notification.id = 'mobileNotification';
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: #333;
            color: white;
            padding: 12px 20px;
            border-radius: 25px;
            z-index: 10000;
            font-size: 14px;
            max-width: 90%;
            text-align: center;
            transition: all 0.3s ease;
            opacity: 0;
            pointer-events: none;
        `;
        document.body.appendChild(notification);
    }
    
    // Set color based on type
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    
    notification.style.background = colors[type] || colors.info;
    notification.textContent = message;
    notification.style.opacity = '1';
    notification.style.pointerEvents = 'auto';
    
    // Auto-hide after 3 seconds
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.pointerEvents = 'none';
    }, 3000);
}

// Optimize touch interactions for mobile
function optimizeTouchInteractions() {
    // Prevent zoom on double-tap
    document.addEventListener('touchend', function(e) {
        const now = (new Date()).getTime();
        if (now - window.lastTouchEnd <= 300) {
            e.preventDefault();
        }
        window.lastTouchEnd = now;
    }, false);
    
    // Enhance button touch feedback
    const buttons = document.querySelectorAll('button, .btn, .upload-btn');
    buttons.forEach(button => {
        button.style.touchAction = 'manipulation';
        button.addEventListener('touchstart', function() {
            this.style.transform = 'scale(0.98)';
        });
        button.addEventListener('touchend', function() {
            this.style.transform = 'scale(1)';
        });
    });
    
    console.log('âœ… Touch interactions optimized for mobile');
}

function showLocationSection() {
    document.getElementById('locationSection').classList.remove('hidden');
    document.getElementById('mediaUploadSection').classList.add('hidden');
    
    // Show the search input by default
    document.getElementById('locationSearchContainer').classList.remove('hidden');
    
    // Initialize location search functionality with Google Maps check
    waitForGoogleMaps(initializeLocationSearch);
    
    scrollToBottom();
}

function displayLocation(lat, lng) {
    chatState.location = { lat, lng };
    
    // Update location text
    document.getElementById('locationText').textContent = `Location: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    
    // Initialize map if Google Maps is available
    if (typeof google !== 'undefined' && google.maps) {
        initLocationMap(lat, lng);
    } else {
        console.log('Google Maps not available for map display');
        // Try to initialize after a delay
        setTimeout(() => {
            if (typeof google !== 'undefined' && google.maps) {
                initLocationMap(lat, lng);
            }
        }, 1000);
    }
}

function initLocationMap(lat, lng) {
    const mapContainer = document.getElementById('locationMap');
    
    if (!mapContainer) {
        console.error('Location map container not found');
        return;
    }
    
    try {
        reportMap = new google.maps.Map(mapContainer, {
            center: { lat, lng },
            zoom: 16,
            mapTypeId: 'roadmap',
            gestureHandling: 'cooperative'
        });
        
        const marker = new google.maps.Marker({
            position: { lat, lng },
            map: reportMap,
            draggable: true,
            title: 'Incident Location',
            icon: {
                path: google.maps.SymbolPath.CIRCLE,
                fillColor: '#dc3545',
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeWeight: 3,
                scale: 8
            }
        });
        
        marker.addListener('dragend', function() {
            const newPos = marker.getPosition();
            const newLat = newPos.lat();
            const newLng = newPos.lng();
            
            chatState.location = {
                lat: newLat,
                lng: newLng
            };
            
            document.getElementById('locationText').textContent = 
                `Location: ${newLat.toFixed(6)}, ${newLng.toFixed(6)}`;
                
            console.log('Marker moved to:', newLat, newLng);
        });
        
        console.log('Location map initialized successfully');
        
    } catch (error) {
        console.error('Error initializing location map:', error);
        addBotMessage("Map display error. The location has been saved, but the map view may not be available.");
    }
}

function useCurrentLocationQuick() {
    if (currentLocationCoords) {
        displayLocation(currentLocationCoords.lat, currentLocationCoords.lng);
        addBotMessage("Location updated to your current position.");
    } else {
        addBotMessage("Getting your current location...");
        
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                function(position) {
                    currentLocationCoords = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                    displayLocation(currentLocationCoords.lat, currentLocationCoords.lng);
                    addBotMessage("Location updated to your current position.");
                },
                function(error) {
                    console.error('Geolocation error:', error);
                    let errorMessage = "Unable to get your current location. ";
                    
                    switch(error.code) {
                        case error.PERMISSION_DENIED:
                            errorMessage += "Location access was denied. Please enable location permissions and try again.";
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMessage += "Location information is unavailable.";
                            break;
                        case error.TIMEOUT:
                            errorMessage += "Location request timed out.";
                            break;
                        default:
                            errorMessage += "An unknown error occurred.";
                            break;
                    }
                    
                    addBotMessage(errorMessage + " Please try searching for the location instead.");
                }
            );
        } else {
            addBotMessage("Geolocation is not supported by this browser. Please search for the location manually.");
        }
    }
}

// Debug function to test location search
function debugLocationSearch() {
    console.log('=== Location Search Debug ===');
    console.log('Google Maps available:', typeof google !== 'undefined');
    console.log('Google Maps object:', typeof google !== 'undefined' ? !!google.maps : 'N/A');
    console.log('Google Places available:', typeof google !== 'undefined' && google.maps ? !!google.maps.places : 'N/A');
    console.log('Location input element:', !!document.getElementById('locationSearchInput'));
    console.log('Map container element:', !!document.getElementById('locationMap'));
    console.log('Current location coords:', currentLocationCoords);
    console.log('Chat state location:', chatState.location);
    
    // Test search with "New York"
    if (typeof google !== 'undefined' && google.maps) {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ address: 'New York' }, function(results, status) {
            console.log('Test geocode status:', status);
            console.log('Test geocode results:', results);
        });
    }
}

// Make debug function available globally
window.debugLocationSearch = debugLocationSearch;

// Utility functions to check and wait for Google Maps API
function checkGoogleMapsAPI() {
    // Check if Google Maps API is loaded
    if (typeof google === 'undefined') {
        console.log('Google Maps API not loaded');
        return false;
    }
    
    if (!google.maps) {
        console.log('Google Maps object not available');
        return false;
    }
    
    if (!google.maps.places) {
        console.log('Google Places API not available');
        return false;
    }
    
    console.log('Google Maps API is available');
    return true;
}

function waitForGoogleMaps(callback, maxAttempts = 10, attempt = 0) {
    if (checkGoogleMapsAPI()) {
        callback();
        return;
    }
    
    if (attempt < maxAttempts) {
        console.log(`Waiting for Google Maps API... Attempt ${attempt + 1}/${maxAttempts}`);
        setTimeout(() => {
            waitForGoogleMaps(callback, maxAttempts, attempt + 1);
        }, 1000);
    } else {
        console.error('Google Maps API failed to load after maximum attempts');
        addBotMessage("Maps service is temporarily unavailable. You can still submit your report with the location coordinates.");
    }
}

// Location search functionality
function initializeLocationSearch() {
    const locationInput = document.getElementById('locationSearchInput');
    
    // Check if Google Maps is available
    if (!window.googleMapsReady || typeof google === 'undefined' || !google.maps) {
        console.log('Google Maps not available, setting up manual search');
        setupManualLocationSearch(locationInput);
        return;
    }
    
    // Initialize Google Places Autocomplete if available
    if (google.maps.places) {
        const autocomplete = new google.maps.places.Autocomplete(locationInput, {
            types: ['geocode'] // Restrict to geographical locations
        });
        
        autocomplete.addListener('place_changed', function() {
            const place = autocomplete.getPlace();
            if (place.geometry) {
                const location = place.geometry.location;
                displayLocation(location.lat(), location.lng());
                addBotMessage(`Great! I've updated the location to: ${place.formatted_address || place.name}. You can still adjust by dragging the marker.`);
                
                // Clear input but keep it visible for further searches
                locationInput.value = '';
            }
        });
        
        console.log('Google Places Autocomplete initialized');
    } else {
        console.log('Google Places API not available, using manual search');
        setupManualLocationSearch(locationInput);
    }
}

function setupManualLocationSearch(locationInput) {
    if (!locationInput) {
        console.error('Location input element not found');
        return;
    }
    
    locationInput.placeholder = 'Enter address manually (e.g., "123 Main St, City")';
    
    // Remove any existing event listeners
    locationInput.removeEventListener('keypress', handleManualLocationSearch);
    locationInput.addEventListener('keypress', handleManualLocationSearch);
}

function handleManualLocationSearch(e) {
    if (e.key === 'Enter') {
        const address = this.value.trim();
        if (address) {
            addBotMessage(`Location set to: "${address}". Since map services are unavailable, please ensure this address is accurate.`);
            console.log('Manual location set:', address);
            
            // Store the manual address for form submission
            window.manualLocationAddress = address;
            
            // Clear input
            this.value = '';
        }
    }
}

function searchLocationManually() {
    console.log('searchLocationManually function called');
    
    const locationInput = document.getElementById('locationSearchInput');
    if (!locationInput) {
        console.error('Location input element not found');
        addBotMessage("Error: Location search input not found.");
        return;
    }
    
    const query = locationInput.value.trim();
    console.log('Search query:', query);
    
    if (!query) {
        addBotMessage("Please enter a location to search for.");
        return;
    }
    
    addBotMessage("Searching for location...");
    
    // Debug Google Maps availability
    console.log('Google Maps check:');
    console.log('- typeof google:', typeof google);
    console.log('- google.maps available:', typeof google !== 'undefined' && !!google.maps);
    console.log('- google.maps.Geocoder available:', typeof google !== 'undefined' && google.maps && !!google.maps.Geocoder);
    
    // Use the wait utility to ensure Google Maps is available
    waitForGoogleMaps(() => {
        console.log('Google Maps confirmed available, starting geocoding...');
        performGeocode(query, locationInput);
    });
}

function performGeocode(query, locationInput) {
    console.log('performGeocode called with query:', query);
    
    if (typeof google === 'undefined' || !google.maps || !google.maps.Geocoder) {
        console.error('Google Maps Geocoder not available');
        addBotMessage("Google Maps service is not available. Please try again later.");
        return;
    }
    
    const geocoder = new google.maps.Geocoder();
    console.log('Geocoder created, starting geocoding request...');
    
    geocoder.geocode({ 
        address: query,
        componentRestrictions: {
            // You can restrict to specific countries if needed
            // country: 'US'
        }
    }, function(results, status) {
        console.log('Geocoding status:', status);
        console.log('Geocoding results:', results);
        
        if (status === 'OK' && results && results.length > 0) {
            const result = results[0];
            const location = result.geometry.location;
            const lat = location.lat();
            const lng = location.lng();
            
            console.log('Found location coordinates:', { lat, lng });
            console.log('Formatted address:', result.formatted_address);
            
            displayLocation(lat, lng);
            addBotMessage(`Found location: ${result.formatted_address}. You can drag the marker to adjust if needed.`);
            
            // Clear input but keep it visible for further searches
            locationInput.value = '';
        } else {
            console.error('Geocoding failed:', status);
            let errorMessage = "Sorry, I couldn't find that location. ";
            
            if (status === 'ZERO_RESULTS') {
                errorMessage += "Please try a different search term or be more specific.";
            } else if (status === 'OVER_QUERY_LIMIT') {
                errorMessage += "Too many requests. Please try again later.";
            } else if (status === 'REQUEST_DENIED') {
                errorMessage += "Location search is not available.";
            } else {
                errorMessage += "Please try a different search term or use the current location button.";
            }
            
            addBotMessage(errorMessage);
        }
    });
}

// Report summary and submission
function showReportSummary() {
    const summaryDiv = document.getElementById('reportSummary');
    
    const summary = `
        <div class="summary-item">
            <strong>Incident Type:</strong> ${getIncidentTypeText(chatState.incidentType)}
        </div>
        <div class="summary-item">
            <strong>Priority:</strong> ${chatState.severity.charAt(0).toUpperCase() + chatState.severity.slice(1)}
        </div>
        ${chatState.description ? `
        <div class="summary-item">
            <strong>Description:</strong> ${chatState.description}
        </div>
        ` : ''}
        <div class="summary-item">
            <strong>Evidence:</strong> ${chatState.evidence.length} file(s) attached
        </div>
        <div class="summary-item">
            <strong>Time:</strong> ${new Date(chatState.timestamp).toLocaleString()}
        </div>
        ${chatState.location ? `
        <div class="summary-item">
            <strong>Location:</strong> ${chatState.location.lat.toFixed(4)}, ${chatState.location.lng.toFixed(4)}
        </div>
        ` : ''}
    `;
    
    summaryDiv.innerHTML = summary;
}

function showSubmitSection() {
    document.getElementById('submitSection').classList.remove('hidden');
    // Scroll the entire chatbot container to make submit section visible
    setTimeout(() => {
        const submitSection = document.getElementById('submitSection');
        const chatbotContainer = document.querySelector('.chatbot-container');
        
        // Scroll to the submit section with smooth behavior
        submitSection.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'end',
            inline: 'nearest'
        });
        
        // Alternative: scroll the chatbot container to the bottom
        setTimeout(() => {
            chatbotContainer.scrollTop = chatbotContainer.scrollHeight;
        }, 300);
    }, 100);
}

async function submitReport() {
    const submitBtn = document.querySelector('.btn-submit-final');
    const originalText = submitBtn.innerHTML;
    
    try {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
        
        const now = new Date();
        const expiryTime = new Date(now.getTime() + (12 * 60 * 60 * 1000)); // 12 hours from now
        
        // Get user data including anonymous username
        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const currentUser = firebase.auth().currentUser;
        
        // Prepare evidence data for both Firebase and PHP uploads
        const evidenceFiles = chatState.evidence.map(evidence => ({
            type: evidence.type,
            fileName: evidence.fileName || evidence.name,
            firebaseURL: evidence.firebaseURL || null,
            firebasePath: evidence.firebasePath || null,
            serverPath: evidence.serverPath || null,
            originalName: evidence.name,
            size: evidence.size,
            mimeType: evidence.file ? evidence.file.type : 'unknown',
            uploadMethod: evidence.uploadMethod || 'unknown'
        }));
        
        // Prepare report data with automatic expiry and anonymous username
        const reportData = {
            type: chatState.incidentType,
            severity: chatState.severity,
            description: chatState.description || '',
            location: chatState.location,
            timestamp: chatState.timestamp,
            expiresAt: expiryTime.toISOString(), // Add expiry timestamp
            anonymous: document.getElementById('anonymousReport').checked,
            evidenceCount: chatState.evidence.length,
            evidenceFiles: evidenceFiles, // Include evidence file data
            status: 'submitted',
            userId: currentUser?.uid || 'anonymous',
            // Use anonymous username for safety
            reporterName: userData.anonymousUsername || `Guard${Math.floor(Math.random() * 9999)}`,
            // Store user number for consistency
            userNumber: userData.userNumber || null,
            // Create guard display name
            guard_display_name: userData.userNumber ? `Guard #${String(userData.userNumber).padStart(4, '0')}` : (userData.anonymousUsername || `Guard #${Math.floor(Math.random() * 9000) + 1000}`),
            // Privacy flag
            isAnonymousReport: true // Always treat as anonymous for public display
        };
        
        // Submit to Firestore
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            console.log('Submitting report data:', reportData);
            
            const docRef = await firebase.firestore().collection('safetyReports').add(reportData);
            console.log('Report submitted successfully with ID:', docRef.id);
            
            const reporterName = userData.anonymousUsername || `Guard${Math.floor(Math.random() * 9999)}`;
            addBotMessage(`âœ… Report submitted successfully by ${reporterName}! Thank you for helping keep our community safe.`);
            addBotMessage("ðŸ“… Note: Your report will automatically expire after 12 hours to protect privacy.");
            
            // Hide submit section and show success
            document.getElementById('submitSection').classList.add('hidden');
            
            // Reset form after delay
            setTimeout(() => {
                window.location.href = 'map.html';
            }, 3000);
        } else {
            throw new Error('Firebase not available');
        }
        
    } catch (error) {
        console.error('Error submitting report:', error);
        addBotMessage("âŒ Sorry, there was an error submitting your report. Please try again.");
        
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

function scrollToBottom() {
    setTimeout(() => {
        // Scroll the main chatbot container to ensure submit section is visible
        const chatbotContainer = document.querySelector('.chatbot-container');
        if (chatbotContainer) {
            chatbotContainer.scrollTop = chatbotContainer.scrollHeight;
        }
        
        // Also scroll chat messages for regular message flow
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    }, 100);
}

function scrollToTop() {
    setTimeout(() => {
        const chatMessages = document.getElementById('chatMessages');
        chatMessages.scrollTop = 0;
    }, 100);
}

// Ensure submit section is always reachable
function ensureSubmitSectionVisible() {
    const submitSection = document.getElementById('submitSection');
    if (submitSection && !submitSection.classList.contains('hidden')) {
        submitSection.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'end',
            inline: 'nearest'
        });
    }
}

// Add event listener to automatically scroll when content changes
document.addEventListener('DOMContentLoaded', function() {
    // Watch for changes in the chatbot container
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.type === 'childList' || mutation.type === 'attributes') {
                const submitSection = document.getElementById('submitSection');
                if (submitSection && !submitSection.classList.contains('hidden')) {
                    // Delay to ensure DOM is updated
                    setTimeout(() => {
                        ensureSubmitSectionVisible();
                    }, 200);
                }
            }
        });
    });
    
    const chatbotContainer = document.querySelector('.chatbot-container');
    if (chatbotContainer) {
        observer.observe(chatbotContainer, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class']
        });
    }
});

// Initialize map callback for Google Maps API
function initReportMap() {
    // This function is called when Google Maps API loads
    console.log('Google Maps API loaded for report page');
    
    // Set a flag to indicate Maps API is ready
    window.googleMapsReady = true;
    
    // If location section is already visible, initialize search
    const locationSection = document.getElementById('locationSection');
    if (locationSection && !locationSection.classList.contains('hidden')) {
        initializeLocationSearch();
    }
}

// Handle Google Maps loading errors
function handleMapsError() {
    console.error('Google Maps failed to load');
    window.googleMapsReady = false;
    
    // Show fallback location input
    const locationInput = document.getElementById('locationInput');
    if (locationInput) {
        locationInput.placeholder = 'Enter address manually (Maps unavailable)';
        
        // Add manual search functionality
        locationInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const address = this.value.trim();
                if (address) {
                    addBotMessage(`Location set to: ${address}`);
                    console.log('Manual location set:', address);
                }
            }
        });
    }
    
    // Hide map container if it exists
    const mapContainer = document.getElementById('reportMapContainer');
    if (mapContainer) {
        mapContainer.style.display = 'none';
    }
    
    // Show manual location message
    addBotMessage('âš ï¸ Map service is temporarily unavailable. You can still enter your location manually in the search box.');
}

// Make error handler globally available
window.handleMapsError = handleMapsError;

// Make functions globally available for HTML onclick handlers
window.searchLocationManually = searchLocationManually;
window.useCurrentLocationQuick = useCurrentLocationQuick;
window.editLocation = editLocation;
window.debugLocationSearch = debugLocationSearch;

function editLocation() {
    addBotMessage("You can adjust the location using the search box above, get your current location, or drag the marker on the map:");
    
    const locationOptions = [
        { id: 'current', text: 'Use Current Location', icon: 'fas fa-crosshairs' },
        { id: 'drag', text: 'Drag Marker on Map', icon: 'fas fa-arrows-alt' },
        { id: 'keep', text: 'Keep Current Selection', icon: 'fas fa-check' }
    ];
    
    addQuickReplies(locationOptions, function(choice) {
        if (choice === 'current') {
            useCurrentLocationQuick();
        } else if (choice === 'drag') {
            addBotMessage("You can now drag the red marker on the map to the exact location of the incident.");
        }
    });
}

// Initialize mobile optimizations when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    console.log('📱 Mobile initialization complete');
});
