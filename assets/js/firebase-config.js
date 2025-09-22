// Firebase configuration for WalkyGuard application
console.log('🔥 Loading Firebase configuration...');

// Firebase configuration
export const firebaseConfig = {
    apiKey: "AIzaSyAtxJnrIZAJrsDyDNfyQz1FHcBQlc_5wKA",
    authDomain: "walkyguard.firebaseapp.com",
    projectId: "walkyguard",
    storageBucket: "walkyguard.appspot.com",
    messagingSenderId: "69249378368",
    appId: "1:69249378368:web:20e588cbb57a04d6add7a5",
    measurementId: "G-P05TLXPEJP"
};

// Initialize Firebase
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

// Initialize Firebase Auth with persistence
try {
    const auth = firebase.auth();
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
        .then(() => {
            console.log('✅ Auth persistence set to LOCAL');
        })
        .catch((error) => {
            console.log('⚠️ Auth persistence warning:', error.message);
        });
} catch (error) {
    console.error('❌ Firebase auth initialization error:', error);
}

// Auth state change listener
firebase.auth().onAuthStateChanged((user) => {
    if (user) {
        console.log('👤 User signed in:', user.uid);
        if (user.isAnonymous) {
            console.log('🔒 Anonymous user session active');
        } else {
            console.log('🔒 Authenticated user session active');
        }
        
        // Store user info in localStorage
        localStorage.setItem('userAuth', JSON.stringify({
            uid: user.uid,
            isAnonymous: user.isAnonymous,
            email: user.email || null,
            timestamp: Date.now()
        }));
    } else {
        console.log('👤 No user signed in');
        localStorage.removeItem('userAuth');
        
        // Attempt anonymous sign-in if not on auth pages
        if (!window.location.pathname.includes('index.html') && 
            !window.location.pathname.endsWith('/')) {
            console.log('🔐 Attempting anonymous sign-in...');
            
            firebase.auth().signInAnonymously()
                .then(() => {
                    console.log('✅ Anonymous sign-in successful');
                })
                .catch((error) => {
                    console.error('❌ Anonymous sign-in failed:', error);
                });
        }
    }
});

// Sign out function
export function signOut() {
    firebase.auth().signOut()
        .then(() => {
            console.log('👋 User signed out');
            window.location.href = 'index.html';
        })
        .catch((error) => {
            console.error('❌ Sign out error:', error);
        });
}

// Make signOut available globally
window.signOut = signOut;

console.log('🎯 Firebase configuration loaded');