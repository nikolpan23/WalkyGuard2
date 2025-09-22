// Enhanced Firebase configuration with better authentication handling
console.log('🔥 Loading enhanced Firebase configuration...');

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyAtxJnrIZAJrsDyDNfyQz1FHcBQlc_5wKA",
    authDomain: "walkyguard.firebaseapp.com",
    projectId: "walkyguard",
    storageBucket: "walkyguard.appspot.com",
    messagingSenderId: "69249378368",
    appId: "1:69249378368:web:20e588cbb57a04d6add7a5",
    measurementId: "G-P05TLXPEJP"
};

// Initialize Firebase with enhanced error handling
try {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
        console.log('✅ Firebase initialized successfully');
    } else {
        console.log('✅ Firebase already initialized');
    }
} catch (error) {
    console.error('❌ Firebase initialization error:', error);
}

// Initialize Firebase services with error handling
try {
    const auth = firebase.auth();
    const db = firebase.firestore();
    const storage = firebase.storage();
    
    console.log('✅ Firebase services initialized');
    
    // Configure auth settings for better reliability
    auth.settings = {
        appVerificationDisabledForTesting: true
    };
    
    // Set auth persistence
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
        .then(() => {
            console.log('✅ Auth persistence set to LOCAL');
        })
        .catch((error) => {
            console.log('⚠️ Auth persistence warning:', error.message);
        });

} catch (error) {
    console.error('❌ Firebase services initialization error:', error);
}

// Enhanced auth state observer with better error handling
firebase.auth().onAuthStateChanged(async (user) => {
    try {
        if (user) {
            // User is signed in
            console.log('✅ User signed in:', user.uid);
            console.log('🔐 Anonymous:', user.isAnonymous);
            console.log('📧 Email:', user.email || 'No email');
            
            // Create/update user profile with anonymous username
            let userProfile = null;
            if (window.anonymousUserManager) {
                try {
                    userProfile = await window.anonymousUserManager.createUserProfile(user);
                } catch (profileError) {
                    console.log('⚠️ Profile creation warning:', profileError.message);
                }
            }
            
            // Store user data in localStorage
            const userData = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || user.email,
                anonymousUsername: userProfile?.anonymousUsername || `Guard${Math.floor(Math.random() * 9999)}`,
                userNumber: userProfile?.userNumber || null,
                isAnonymous: user.isAnonymous
            };
            
            localStorage.setItem('user', JSON.stringify(userData));
            console.log('📱 User profile stored:', userData.anonymousUsername);
            
            // Update UI for authenticated user
            updateAuthUI(true);
            
            // Test storage access
            testStorageAccess();
            
        } else {
            // User is signed out
            console.log('❌ User signed out');
            localStorage.removeItem('user');
            updateAuthUI(false);
            
            // Try anonymous sign-in if we're not on index page
            if (!window.location.pathname.includes('index.html') && 
                !window.location.pathname.endsWith('/') &&
                !window.location.pathname.includes('test') &&
                !window.location.pathname.includes('diagnostic')) {
                
                console.log('🔐 Attempting automatic anonymous sign-in...');
                try {
                    await firebase.auth().signInAnonymously();
                    console.log('✅ Automatic anonymous sign-in successful');
                } catch (authError) {
                    console.error('❌ Automatic sign-in failed:', authError);
                    // Only redirect if it's not a test page
                    if (!window.location.pathname.includes('test') && 
                        !window.location.pathname.includes('diagnostic')) {
                        setTimeout(() => {
                            window.location.href = 'index.html';
                        }, 2000);
                    }
                }
            }
        }
    } catch (error) {
        console.error('❌ Auth state change error:', error);
    }
});

// Test storage access function
async function testStorageAccess() {
    try {
        console.log('🔍 Testing storage access...');
        const storage = firebase.storage();
        const testRef = storage.ref('test/connection-test.txt');
        
        // Try to get metadata (this tests read permissions)
        try {
            await testRef.getMetadata();
            console.log('✅ Storage read access confirmed');
        } catch (metadataError) {
            if (metadataError.code === 'storage/object-not-found') {
                console.log('✅ Storage access confirmed (test file not found is OK)');
            } else {
                console.log('⚠️ Storage access issue:', metadataError.message);
            }
        }
        
    } catch (error) {
        console.error('❌ Storage access test failed:', error);
    }
}

// Helper function to update UI based on auth state
function updateAuthUI(isAuthenticated) {
    const authElements = document.querySelectorAll('.auth-required');
    const guestElements = document.querySelectorAll('.guest-only');
    
    authElements.forEach(el => {
        el.style.display = isAuthenticated ? 'block' : 'none';
    });
    
    guestElements.forEach(el => {
        el.style.display = isAuthenticated ? 'none' : 'block';
    });
}

// Enhanced getCurrentUser function
function getCurrentUser() {
    const user = firebase.auth().currentUser;
    if (user) {
        console.log('👤 Current user:', user.uid, user.isAnonymous ? '(anonymous)' : '(authenticated)');
    } else {
        console.log('👤 No current user');
    }
    return user;
}

// Get user data from localStorage
function getUserData() {
    try {
        const userData = localStorage.getItem('user');
        return userData ? JSON.parse(userData) : null;
    } catch (error) {
        console.error('❌ Error reading user data:', error);
        return null;
    }
}

// Enhanced sign-in function
async function ensureAuthentication() {
    console.log('🔐 Ensuring user authentication...');
    
    try {
        let user = getCurrentUser();
        
        if (!user) {
            console.log('🔐 No user found, signing in anonymously...');
            const userCredential = await firebase.auth().signInAnonymously();
            user = userCredential.user;
            console.log('✅ Anonymous sign-in successful:', user.uid);
        } else {
            console.log('✅ User already authenticated:', user.uid);
        }
        
        return user;
        
    } catch (error) {
        console.error('❌ Authentication failed:', error);
        throw error;
    }
}

// Make functions globally available
window.getCurrentUser = getCurrentUser;
window.getUserData = getUserData;
window.ensureAuthentication = ensureAuthentication;
window.testStorageAccess = testStorageAccess;

console.log('🎯 Enhanced Firebase configuration loaded successfully');
