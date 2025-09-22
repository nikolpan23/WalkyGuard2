/**
 * Firebase Upload Helper
 * 
 * A unified utility to handle file uploads to Firebase Storage
 * with consistent error handling and cross-platform support.
 */

// Firebase Upload Helper
const FirebaseUploadHelper = {
    
    /**
     * Upload a file to Firebase Storage
     * @param {File} file - The file to upload
     * @param {string} [path='reports'] - The storage path
     * @returns {Promise<Object>} Upload result with URL
     */
    uploadFile: async function(file, path = 'reports') {
        console.log('🔥 Starting unified Firebase upload for:', file.name);
        
        try {
            // Ensure user is authenticated
            await this.ensureAuthentication();
            
            // Generate filename with timestamp
            const timestamp = Date.now();
            const fileExt = file.name.split('.').pop();
            const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
            const fileName = `evidence_${timestamp}_${sanitizedName}`;
            const fullPath = `${path}/${fileName}`;
            
            console.log('📁 Upload path:', fullPath);
            
            // Try v9 Firebase SDK first (better CORS handling)
            if (window.firebaseV9 && window.firebaseV9.storage) {
                try {
                    console.log('🔄 Attempting v9 upload...');
                    return await this.uploadWithV9SDK(file, fullPath);
                } catch (v9Error) {
                    console.error('❌ v9 upload failed:', v9Error);
                    console.log('🔄 Falling back to v8...');
                }
            }
            
            // Fallback to v8 Firebase SDK
            try {
                console.log('🔄 Attempting v8 upload...');
                return await this.uploadWithV8SDK(file, fullPath);
            } catch (v8Error) {
                console.error('❌ v8 upload failed:', v8Error);
                
                // Try PHP fallback if it seems to be a CORS issue
                if (v8Error.message.includes('CORS') || 
                    v8Error.message.includes('network') ||
                    v8Error.message.includes('failed')) {
                    console.log('🔄 Falling back to PHP upload...');
                    return await this.uploadWithPHP(file);
                }
                
                throw v8Error;
            }
        } catch (error) {
            console.error('❌ Upload failed completely:', error);
            throw error;
        }
    },
    
    /**
     * Upload with Firebase v9 SDK
     * @private
     */
    uploadWithV9SDK: async function(file, fullPath) {
        if (!window.firebaseV9 || !window.firebaseV9.storage) {
            throw new Error('Firebase v9 SDK not available');
        }
        
        const { ref, uploadBytesResumable, getDownloadURL } = window.firebaseV9.storage;
        const storageRef = ref(window.firebaseV9.storage, fullPath);
        
        // Metadata with content type
        const metadata = {
            contentType: file.type || 'application/octet-stream'
        };
        
        // Start upload with progress
        const uploadTask = uploadBytesResumable(storageRef, file, metadata);
        
        // Use progress tracking if available
        if (typeof window.updateUploadProgress === 'function') {
            uploadTask.on('state_changed', snapshot => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                window.updateUploadProgress(progress);
            });
        }
        
        // Wait for completion
        await new Promise((resolve, reject) => {
            uploadTask.on('state_changed', 
                null, 
                reject, 
                resolve
            );
        });
        
        // Get download URL
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        
        return {
            url: downloadURL,
            path: fullPath,
            fileName: file.name,
            size: file.size,
            type: file.type,
            method: 'firebase_v9'
        };
    },
    
    /**
     * Upload with Firebase v8 SDK
     * @private
     */
    uploadWithV8SDK: async function(file, fullPath) {
        if (!firebase || !firebase.storage) {
            throw new Error('Firebase v8 SDK not available');
        }
        
        const storageRef = firebase.storage().ref();
        const fileRef = storageRef.child(fullPath);
        
        // Metadata with content type
        const metadata = {
            contentType: file.type || 'application/octet-stream'
        };
        
        // Upload with progress
        const uploadTask = fileRef.put(file, metadata);
        
        // Use progress tracking if available
        if (typeof window.updateUploadProgress === 'function') {
            uploadTask.on('state_changed', snapshot => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                window.updateUploadProgress(progress);
            });
        }
        
        // Wait for completion
        await new Promise((resolve, reject) => {
            uploadTask.on('state_changed', 
                null, 
                reject, 
                resolve
            );
        });
        
        // Get download URL
        const downloadURL = await uploadTask.snapshot.ref.getDownloadURL();
        
        return {
            url: downloadURL,
            path: fullPath,
            fileName: file.name,
            size: file.size,
            type: file.type,
            method: 'firebase_v8'
        };
    },
    
    /**
     * Upload with PHP server fallback
     * @private
     */
    uploadWithPHP: async function(file) {
        console.log('📡 Starting PHP server upload for:', file.name);
        
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch('api/media/upload.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Server upload failed: ${response.status} ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.error || 'Server upload failed');
        }
        
        console.log('✅ PHP upload successful:', result);
        
        // Return standardized result
        return {
            url: result.data.upload_path,
            path: result.data.upload_path,
            fileName: result.data.filename,
            size: result.data.file_size,
            type: result.data.file_type,
            method: 'php_server'
        };
    },
    
    /**
     * Ensure user is authenticated for uploads
     * @private
     */
    ensureAuthentication: async function() {
        // Check current user
        let user = null;
        
        // Try v9 auth first
        if (window.firebaseV9 && window.firebaseV9.auth) {
            user = window.firebaseV9.auth.currentUser;
        }
        
        // Fall back to v8 auth
        if (!user && firebase && firebase.auth) {
            user = firebase.auth().currentUser;
        }
        
        // If still no user, sign in anonymously
        if (!user) {
            console.log('🔐 No authenticated user, signing in anonymously...');
            
            try {
                // Try v9 auth first
                if (window.firebaseV9 && window.firebaseV9.auth) {
                    const { signInAnonymously } = window.firebaseV9.auth;
                    await signInAnonymously(window.firebaseV9.auth);
                    return;
                }
                
                // Fall back to v8 auth
                if (firebase && firebase.auth) {
                    await firebase.auth().signInAnonymously();
                    return;
                }
                
                throw new Error('No Firebase auth available');
            } catch (authError) {
                console.error('❌ Anonymous sign-in failed:', authError);
                throw new Error('Authentication required for upload: ' + authError.message);
            }
        }
    }
};

// Make available globally
window.FirebaseUploadHelper = FirebaseUploadHelper;