/**
 * Enhanced Media Upload Handler
 * This script adds robust fallbacks for Firebase Storage uploads
 * to work around CORS limitations on localhost
 */

// Use this function to directly trigger file uploads with fallbacks
window.safewalkUploadFile = async function(file, type) {
    console.log('🔄 Starting safewalk upload with fallbacks for:', file.name);
    
    // Try each method in sequence, but prioritize PHP methods for local development
    try {
        // Check if we're running locally (localhost)
        const isLocalhost = window.location.hostname === 'localhost' || 
                           window.location.hostname === '127.0.0.1' ||
                           window.location.hostname.includes('192.168.');
        
        // If running locally, try PHP methods first to avoid CORS issues
        if (isLocalhost) {
            console.log('📍 Running on localhost - prioritizing PHP upload methods');
            
            // Try PHP methods first for localhost to avoid CORS issues
            try {
                const result = await tryPhpUploadMethods(file);
                if (result) {
                    console.log('✅ PHP upload method succeeded!');
                    return result;
                }
            } catch (phpError) {
                console.log('❌ All PHP methods failed, falling back to Firebase:', phpError);
            }
        }
        
        // For non-localhost or if PHP methods failed, try Firebase methods
        // Method 1: Try Firebase v9 modular SDK
        if (window.uploadToFirebaseV9) {
            try {
                console.log('🔥 Trying Firebase v9 upload...');
                const result = await window.uploadToFirebaseV9(file);
                console.log('✅ Firebase v9 upload successful!');
                return result;
            } catch (v9Error) {
                console.log('❌ Firebase v9 upload failed:', v9Error);
                // Continue to next method
            }
        }
        
        // Method 2: Try firebase-config-enhanced.js upload helper
        if (window.FirebaseUploadHelper) {
            try {
                console.log('🔥 Trying FirebaseUploadHelper...');
                const result = await window.FirebaseUploadHelper.uploadFile(file, 'reports');
                console.log('✅ FirebaseUploadHelper upload successful!');
                return result;
            } catch (helperError) {
                console.log('❌ FirebaseUploadHelper upload failed:', helperError);
                // Continue to next method
            }
        }
        
        // If we're not on localhost but Firebase methods failed, try PHP methods now
        if (!isLocalhost) {
            try {
                const result = await tryPhpUploadMethods(file);
                if (result) {
                    console.log('✅ PHP upload method succeeded!');
                    return result;
                }
            } catch (phpError) {
                console.log('❌ All PHP methods failed:', phpError);
            }
        }
        
        // Method 3: Try direct PHP upload
        try {
            console.log('🌐 Trying direct PHP upload...');
            
            const formData = new FormData();
            formData.append('file', file);
            
            const response = await fetch('api/media/upload.php', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
            }
            
            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || 'Unknown server error');
            }
            
            console.log('✅ PHP upload successful!');
            return {
                url: result.url || result.downloadURL,
                path: result.path,
                fileName: result.filename,
                name: result.filename,
                size: file.size,
                contentType: file.type,
                method: 'php_direct'
            };
        } catch (phpError) {
            console.log('❌ PHP direct upload failed:', phpError);
            // Continue to next method
        }
        
        // Method 4: Try base64 upload
        try {
            console.log('🔡 Trying base64 upload...');
            
            // Read file as base64
            const base64Data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            
            const formData = new FormData();
            formData.append('file_data', base64Data);
            formData.append('file_name', file.name);
            formData.append('content_type', file.type);
            
            const response = await fetch('api/media/base64_upload.php', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
            }
            
            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || 'Unknown server error');
            }
            
            console.log('✅ Base64 upload successful!');
            return {
                url: result.url || result.downloadURL,
                path: result.path,
                fileName: result.name,
                name: result.name,
                size: file.size,
                contentType: file.type,
                method: 'base64'
            };
        } catch (base64Error) {
            console.log('❌ Base64 upload failed:', base64Error);
            // Continue to final fallback
        }
        
        // Final fallback: Local storage in localStorage (emergency only)
        console.log('⚠️ All remote uploads failed, using local storage fallback');
        const objectUrl = URL.createObjectURL(file);
        
        // Store a reference in localStorage
        const fileId = `local_file_${Date.now()}`;
        const fileEntry = {
            id: fileId,
            name: file.name,
            type: file.type,
            size: file.size,
            objectUrl: objectUrl,
            timestamp: new Date().toISOString()
        };
        
        // Store metadata (can't store the actual file in localStorage)
        try {
            const localFiles = JSON.parse(localStorage.getItem('localFiles') || '[]');
            localFiles.push(fileEntry);
            localStorage.setItem('localFiles', JSON.stringify(localFiles));
        } catch (e) {
            console.error('Failed to store in localStorage:', e);
        }
        
        return {
            url: objectUrl,
            path: `local/${fileId}`,
            fileName: file.name,
            name: file.name,
            size: file.size,
            contentType: file.type,
            method: 'local_fallback',
            warning: 'This file is only stored locally and will be lost when the page refreshes'
        };
        
    } catch (error) {
        console.error('❌ All upload methods failed:', error);
        throw error;
    }
};

// Helper function to try both PHP upload methods
async function tryPhpUploadMethods(file) {
    console.log('🌐 Trying PHP upload methods for:', file.name);
    
    // Method 1: Try direct PHP upload first
    try {
        console.log('🌐 Trying direct PHP upload...');
        
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch('api/media/upload.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error || 'Unknown server error');
        }
        
        console.log('✅ PHP direct upload successful!');
        return {
            url: result.url || result.downloadURL,
            path: result.path,
            fileName: result.filename,
            name: result.filename,
            size: file.size,
            contentType: file.type,
            method: 'php_direct'
        };
    } catch (phpError) {
        console.log('❌ PHP direct upload failed:', phpError);
        
        // Method 2: Try base64 upload as fallback
        try {
            console.log('🔡 Trying base64 upload...');
            
            // Read file as base64
            const base64Data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            
            const formData = new FormData();
            formData.append('file_data', base64Data);
            formData.append('file_name', file.name);
            formData.append('content_type', file.type);
            
            const response = await fetch('api/media/base64_upload.php', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
            }
            
            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || 'Unknown server error');
            }
            
            console.log('✅ Base64 upload successful!');
            return {
                url: result.url || result.downloadURL,
                path: result.path,
                fileName: result.name,
                name: result.name,
                size: file.size,
                contentType: file.type,
                method: 'base64'
            };
        } catch (base64Error) {
            console.log('❌ Base64 upload failed:', base64Error);
            throw new Error('All PHP upload methods failed');
        }
    }
}

// Initialize when the document is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('Upload fallback system initialized');
});