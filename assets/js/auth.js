// Firebase Authentication JavaScript
document.addEventListener('DOMContentLoaded', function() {
    // Initialize form validation
    initializeFormValidation();
    
    // Firebase auth state is handled in firebase-config.js
    // Check current auth state and show welcome section if user is logged in
    firebase.auth().onAuthStateChanged(async (user) => {
        if (user) {
            // Check if user profile needs migration to new format
            await migrateUserProfileIfNeeded(user);
            
            // Check current page location
            const currentPath = window.location.pathname;
            const isOnIndexPage = currentPath.includes('index.html') || currentPath.endsWith('/') || currentPath === '/safewalk/';
            
            if (isOnIndexPage) {
                // User is signed in and on login page, show welcome section
                showWelcomeSection();
            } else {
                // User is signed in and on other page, no redirect needed - they're already where they need to be
                console.log('User authenticated on page:', currentPath);
            }
        } else {
            // User not signed in, hide welcome section and show login form
            hideWelcomeSection();
        }
    });
});

// Migrate existing user profiles to new format with all required fields
async function migrateUserProfileIfNeeded(user) {
    if (!user || typeof firebase === 'undefined' || !firebase.firestore) {
        return;
    }

    try {
        const db = firebase.firestore();
        const userRef = db.collection('users').doc(user.uid);
        const userDoc = await userRef.get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            
            // Check if user needs migration (missing key fields)
            const needsMigration = !userData.userNumber || !userData.anonymousUsername || !userData.privacySettings;
            
            if (needsMigration) {
                console.log('Migrating user profile to new format...');
                
                // For existing users, only migrate missing fields without creating new profile
                if (window.anonymousUserManager && (!userData.userNumber || !userData.anonymousUsername)) {
                    // Only create profile if critical fields are missing
                    await window.anonymousUserManager.createUserProfile(user);
                } else {
                    // Fallback manual migration
                    const updateData = {};
                    
                    if (!userData.userNumber) {
                        updateData.userNumber = Math.floor(Math.random() * 9999) + 1;
                    }
                    
                    if (!userData.anonymousUsername) {
                        updateData.anonymousUsername = `Guard${updateData.userNumber || userData.userNumber || Math.floor(Math.random() * 9999) + 1}`;
                    }
                    
                    if (!userData.realName && (userData.name || user.displayName)) {
                        updateData.realName = userData.name || user.displayName || '';
                    }
                    
                    if (!userData.privacySettings) {
                        updateData.privacySettings = {
                            showRealNameToFriends: false,
                            allowFriendRequests: true,
                            shareLocationWithFriends: false
                        };
                    }
                    
                    if (!userData.stats) {
                        updateData.stats = {
                            reportsSubmitted: 0,
                            helpfulVotes: 0
                        };
                    }
                    
                    if (!userData.uid) {
                        updateData.uid = user.uid;
                    }
                    
                    updateData.lastActive = firebase.firestore.FieldValue.serverTimestamp();
                    
                    await userRef.update(updateData);
                    console.log('User profile migrated successfully');
                }
            }
        }
    } catch (error) {
        console.error('Error migrating user profile:', error);
    }
}

// Test function to verify user profile format
async function testUserProfile(user) {
    if (!user) {
        console.error('No user provided for testing');
        return false;
    }
    
    try {
        const db = firebase.firestore();
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            const requiredFields = ['userNumber', 'anonymousUsername', 'email', 'realName', 'privacySettings', 'stats', 'uid'];
            const missingFields = requiredFields.filter(field => !userData.hasOwnProperty(field));
            
            console.log('👤 User Profile Test Results:');
            console.log('✅ User ID:', user.uid);
            console.log('✅ Profile exists:', userDoc.exists);
            console.log('📊 Profile data:', userData);
            
            if (missingFields.length === 0) {
                console.log('✅ All required fields present');
                return true;
            } else {
                console.log('⚠️ Missing fields:', missingFields);
                return false;
            }
        } else {
            console.log('❌ User profile does not exist');
            return false;
        }
    } catch (error) {
        console.error('❌ Error testing user profile:', error);
        return false;
    }
}

function showWelcomeSection() {
    // Hide all auth forms
    const authForms = document.querySelectorAll('.auth-form');
    authForms.forEach(form => form.classList.add('hidden'));
    
    // Show welcome section
    const welcomeSection = document.getElementById('welcomeSection');
    if (welcomeSection) {
        welcomeSection.classList.remove('hidden');
        
        // Load and display the anonymous username
        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const usernameDisplay = document.getElementById('currentUsername');
        if (usernameDisplay) {
            if (userData.anonymousUsername) {
                usernameDisplay.textContent = userData.anonymousUsername;
            } else {
                usernameDisplay.textContent = 'Loading username...';
                // Try to get it from the anonymous user manager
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
}

function hideWelcomeSection() {
    // Hide welcome section
    const welcomeSection = document.getElementById('welcomeSection');
    if (welcomeSection) {
        welcomeSection.classList.add('hidden');
    }
    
    // Show login form
    showLogin();
}

function signOutFromWelcome() {
    firebase.auth().signOut().then(() => {
        // Sign out successful
        hideWelcomeSection();
        showSuccess('Signed out successfully!');
    }).catch((error) => {
        showError('Error signing out: ' + error.message);
    });
}

function checkAuthStatus() {
    // This is now handled by Firebase auth state observer
    return firebase.auth().currentUser !== null;
}

function showLogin() {
    hideAllForms();
    document.getElementById('loginForm').classList.add('active');
}

function showRegister() {
    hideAllForms();
    document.getElementById('registerForm').classList.add('active');
}

function showForgotPassword() {
    hideAllForms();
    document.getElementById('forgotForm').classList.add('active');
}

function hideAllForms() {
    const forms = document.querySelectorAll('.auth-form');
    forms.forEach(form => form.classList.remove('active'));
}

function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    if (!validateEmail(email)) {
        showError('Please enter a valid email address');
        return;
    }
    
    if (password.length < 6) {
        showError('Password must be at least 6 characters long');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    setLoadingState(submitBtn, true);
    
    // Firebase Authentication
    firebase.auth().signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            const user = userCredential.user;
            
            // Wait for anonymous username to be loaded
            return new Promise((resolve) => {
                const checkForUsername = () => {
                    const userData = JSON.parse(localStorage.getItem('user') || '{}');
                    if (userData.anonymousUsername) {
                        resolve(userData.anonymousUsername);
                    } else {
                        setTimeout(checkForUsername, 500);
                    }
                };
                setTimeout(checkForUsername, 1000);
            });
        })
        .then((anonymousUsername) => {
            showSuccess(`👋 Welcome back, ${anonymousUsername}! Redirecting...`);
            
            // Use centralized redirect function
            setTimeout(() => {
                redirectToMap();
            }, 2000);
        })
        .catch((error) => {
            let errorMessage = 'Login failed. Please try again.';
            
            switch (error.code) {
                case 'auth/user-not-found':
                    errorMessage = 'No account found with this email address. If you registered with Google, please use the "Sign in with Google" button instead.';
                    break;
                case 'auth/wrong-password':
                    errorMessage = 'Incorrect password. If you registered with Google, please use "Sign in with Google" button or reset your password to add email/password login.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address format.';
                    break;
                case 'auth/user-disabled':
                    errorMessage = 'This account has been disabled.';
                    break;
                case 'auth/too-many-requests':
                    errorMessage = 'Too many failed attempts. Please try again later.';
                    break;
                default:
                    errorMessage = 'Login failed. If you registered with Google, please use the "Sign in with Google" button.';
                    break;
            }
            
            showError(errorMessage);
        })
        .finally(() => {
            setLoadingState(submitBtn, false);
        });
}

function handleRegister(event) {
    event.preventDefault();
    
    const name = document.getElementById('registerName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    // Validation
    if (name.length < 2) {
        showError('Please enter your full name');
        return;
    }
    
    if (!validateEmail(email)) {
        showError('Please enter a valid email address');
        return;
    }
    
    if (password.length < 6) {
        showError('Password must be at least 6 characters long');
        return;
    }
    
    if (password !== confirmPassword) {
        showError('Passwords do not match');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    setLoadingState(submitBtn, true);
    
    // Firebase Authentication
    firebase.auth().createUserWithEmailAndPassword(email, password)
        .then((userCredential) => {
            const user = userCredential.user;
            
            // Update user profile with display name
            return user.updateProfile({
                displayName: name
            }).then(async () => {
                // Check if user profile already exists (edge case)
                const db = firebase.firestore();
                const userDoc = await db.collection('users').doc(user.uid).get();
                
                if (userDoc.exists) {
                    // User profile exists, just update necessary fields
                    await db.collection('users').doc(user.uid).update({
                        lastActive: firebase.firestore.FieldValue.serverTimestamp(),
                        realName: name // Update real name in case it changed
                    });
                    return userDoc.data();
                } else {
                    // Create new user profile
                    if (window.anonymousUserManager) {
                        return window.anonymousUserManager.createUserProfile(user);
                    } else {
                        // Fallback if anonymousUserManager not available
                        const db = firebase.firestore();
                        const newUserData = {
                            uid: user.uid,
                            email: user.email,
                            realName: name,
                            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                            lastActive: firebase.firestore.FieldValue.serverTimestamp(),
                            userNumber: Math.floor(Math.random() * 9999) + 1,
                            anonymousUsername: `Guard${Math.floor(Math.random() * 9999) + 1}`,
                            privacySettings: {
                                showRealNameToFriends: false,
                                allowFriendRequests: true,
                                shareLocationWithFriends: false
                            },
                            stats: {
                                reportsSubmitted: 0,
                                helpfulVotes: 0
                            },
                            emergencyContacts: [],
                            settings: {
                                notifications: true,
                                locationSharing: false,
                                darkMode: false
                            }
                        };
                        await db.collection('users').doc(user.uid).set(newUserData);
                        return newUserData;
                    }
                }
            });
        })
        .then((userProfile) => {
            // Load the anonymous username from the profile data
            if (userProfile && userProfile.anonymousUsername) {
                // Store user data in localStorage for immediate access
                localStorage.setItem('user', JSON.stringify(userProfile));
                return Promise.resolve(userProfile.anonymousUsername);
            } else {
                // Wait a moment for the anonymous username system to create the profile
                return new Promise((resolve) => {
                    const checkForUsername = () => {
                        const userData = JSON.parse(localStorage.getItem('user') || '{}');
                        if (userData.anonymousUsername) {
                            resolve(userData.anonymousUsername);
                        } else {
                            setTimeout(checkForUsername, 500);
                        }
                    };
                    setTimeout(checkForUsername, 1000);
                });
            }
        })
        .then((anonymousUsername) => {
            showSuccess(`🎉 Registration successful! You are now ${anonymousUsername}. Redirecting...`);
            
            // Test the profile creation (for debugging)
            const currentUser = firebase.auth().currentUser;
            if (currentUser) {
                testUserProfile(currentUser);
            }
            
            // Use centralized redirect function
            setTimeout(() => {
                redirectToMap();
            }, 2500);
        })
        .catch((error) => {
            let errorMessage = 'Registration failed. Please try again.';
            
            switch (error.code) {
                case 'auth/email-already-in-use':
                    errorMessage = 'An account with this email already exists. If you registered with Google, please use "Sign in with Google" or use the "Forgot Password" option to add email/password login to your account.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address format.';
                    break;
                case 'auth/weak-password':
                    errorMessage = 'Password is too weak. Please choose a stronger password.';
                    break;
                case 'auth/operation-not-allowed':
                    errorMessage = 'Email/password accounts are not enabled.';
                    break;
            }            
            showError(errorMessage);
        })
        .finally(() => {
            setLoadingState(submitBtn, false);
        });
}

function handleForgotPassword(event) {
    event.preventDefault();
    
    const email = document.getElementById('forgotEmail').value;
    
    if (!validateEmail(email)) {
        showError('Please enter a valid email address');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    setLoadingState(submitBtn, true);
    
    // Try to send password reset email directly
    firebase.auth().sendPasswordResetEmail(email)
        .then(() => {
            showSuccess('Password reset link sent to your email! If this email is registered with Google, this will enable email/password login for your account.');
            setTimeout(() => {
                showLogin();
            }, 3000);
        })
        .catch((error) => {
            let errorMessage = 'Failed to send reset link. Please try again.';
            
            switch (error.code) {
                case 'auth/user-not-found':
                    // Check if this might be a Google account by trying to detect it
                    errorMessage = 'No account found with this email address. If you registered with Google, please use the "Sign in with Google" button instead.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address format.';
                    break;
                case 'auth/too-many-requests':
                    errorMessage = 'Too many requests. Please try again later.';
                    break;
                default:
                    errorMessage = `Error: ${error.message}. If you registered with Google, please use "Sign in with Google" button.`;
                    break;
            }
            
            showError(errorMessage);
        })
        .finally(() => {
            setLoadingState(submitBtn, false);
        });
}

// Firebase Auth Functions
function signOut() {
    firebase.auth().signOut().then(() => {
        showSuccess('Logged out successfully');
        setTimeout(() => {
            // Redirect to index page using same logic
            const currentPath = window.location.pathname;
            let indexUrl;
            
            if (currentPath.includes('index.html') || currentPath.endsWith('/') || currentPath === '/safewalk/') {
                // Already on index, no redirect needed
                return;
            } else {
                // Navigate to index page
                const baseUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
                indexUrl = baseUrl + '/index.html';
            }
            
            console.log('Redirecting to:', indexUrl);
            window.location.href = indexUrl;
        }, 1000);
    }).catch((error) => {
        showError('Error signing out: ' + error.message);
    });
}

// Social Login Functions (Optional)
function signInWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider)
        .then(async (result) => {
            const user = result.user;
            
            // Check if user profile already exists
            const db = firebase.firestore();
            const userDoc = await db.collection('users').doc(user.uid).get();
            
            if (userDoc.exists) {
                // User already exists, just update last active and return existing profile
                await db.collection('users').doc(user.uid).update({
                    lastActive: firebase.firestore.FieldValue.serverTimestamp()
                });
                console.log('Existing Google user signed in');
                return userDoc.data();
            } else {
                // New user, create profile
                console.log('Creating new Google user profile');
                if (window.anonymousUserManager) {
                    return window.anonymousUserManager.createUserProfile(user);
                } else {
                    // Fallback if anonymousUserManager not available
                    const db = firebase.firestore();
                    const newUserData = {
                        uid: user.uid,
                        email: user.email,
                        realName: user.displayName || '',
                        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                        lastActive: firebase.firestore.FieldValue.serverTimestamp(),
                        userNumber: Math.floor(Math.random() * 9999) + 1,
                        anonymousUsername: `Guard${Math.floor(Math.random() * 9999) + 1}`,
                        privacySettings: {
                            showRealNameToFriends: false,
                            allowFriendRequests: true,
                            shareLocationWithFriends: false
                        },
                        stats: {
                            reportsSubmitted: 0,
                            helpfulVotes: 0
                        },
                        photoURL: user.photoURL,
                        emergencyContacts: [],
                        settings: {
                            notifications: true,
                            locationSharing: false,
                            darkMode: false
                        }
                    };
                    await db.collection('users').doc(user.uid).set(newUserData);
                    return newUserData;
                }
            }
        })
        .then((userProfile) => {
            // Load the anonymous username from the profile data
            if (userProfile && userProfile.anonymousUsername) {
                // Store user data in localStorage for immediate access
                localStorage.setItem('user', JSON.stringify(userProfile));
                return Promise.resolve(userProfile.anonymousUsername);
            } else {
                // Wait for anonymous username to be available in localStorage (for new users)
                return new Promise((resolve) => {
                    const checkForUsername = () => {
                        const userData = JSON.parse(localStorage.getItem('user') || '{}');
                        if (userData.anonymousUsername) {
                            resolve(userData.anonymousUsername);
                        } else {
                            setTimeout(checkForUsername, 500);
                        }
                    };
                    setTimeout(checkForUsername, 1000);
                });
            }
        })
        .then((anonymousUsername) => {
            showSuccess(`🎉 Welcome ${anonymousUsername}! Redirecting...`);
            
            // Test the profile creation (for debugging)
            const currentUser = firebase.auth().currentUser;
            if (currentUser) {
                testUserProfile(currentUser);
            }
            
            // Use centralized redirect function
            setTimeout(() => {
                redirectToMap();
            }, 1500);
        })
        .catch((error) => {
            showError('Google sign-in failed: ' + error.message);
        });
}

// Utility Functions
function redirectToMap() {
    // Determine the correct path to map.html based on current location
    const currentPath = window.location.pathname;
    let mapUrl;
    
    if (currentPath.includes('index.html') || currentPath.endsWith('/') || currentPath === '/safewalk/') {
        // We're on the index page, use relative path
        mapUrl = 'map.html';
    } else {
        // We're on some other page, construct absolute URL
        const baseUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
        mapUrl = baseUrl + '/map.html';
    }
    
    console.log('Redirecting to:', mapUrl);
    window.location.href = mapUrl;
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function showError(message) {
    hideMessages();
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message show';
    errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
    
    const activeForm = document.querySelector('.auth-form.active');
    const formElement = activeForm.querySelector('form');
    formElement.insertBefore(errorDiv, formElement.firstChild);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

function showSuccess(message) {
    hideMessages();
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message show';
    successDiv.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
    
    const activeForm = document.querySelector('.auth-form.active');
    const formElement = activeForm.querySelector('form');
    formElement.insertBefore(successDiv, formElement.firstChild);
    
    setTimeout(() => {
        successDiv.remove();
    }, 5000);
}

function hideMessages() {
    const messages = document.querySelectorAll('.error-message, .success-message');
    messages.forEach(msg => msg.remove());
}

function setLoadingState(button, loading) {
    if (loading) {
        button.classList.add('loading');
        button.disabled = true;
        button.innerHTML = button.innerHTML.replace('Login', 'Logging in...').replace('Register', 'Registering...').replace('Send Reset Link', 'Sending...');
    } else {
        button.classList.remove('loading');
        button.disabled = false;
        button.innerHTML = button.innerHTML.replace('Logging in...', 'Login').replace('Registering...', 'Register').replace('Sending...', 'Send Reset Link');
    }
}

function initializeFormValidation() {
    // Real-time password strength indicator
    const passwordInput = document.getElementById('registerPassword');
    if (passwordInput) {
        passwordInput.addEventListener('input', function() {
            showPasswordStrength(this.value);
        });
    }
    
    // Confirm password validation
    const confirmPasswordInput = document.getElementById('confirmPassword');
    if (confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', function() {
            const password = document.getElementById('registerPassword').value;
            if (this.value && this.value !== password) {
                this.setCustomValidity('Passwords do not match');
            } else {
                this.setCustomValidity('');
            }
        });
    }
}

function showPasswordStrength(password) {
    const strengthIndicator = document.getElementById('passwordStrength') || createPasswordStrengthIndicator();
    
    if (password.length === 0) {
        strengthIndicator.style.display = 'none';
        return;
    }
    
    strengthIndicator.style.display = 'block';
    
    let strength = 0;
    let message = '';
    
    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    
    switch (strength) {
        case 0:
        case 1:
            message = 'Weak';
            strengthIndicator.className = 'password-strength strength-weak';
            break;
        case 2:
        case 3:
            message = 'Medium';
            strengthIndicator.className = 'password-strength strength-medium';
            break;
        case 4:
        case 5:
            message = 'Strong';
            strengthIndicator.className = 'password-strength strength-strong';
            break;
    }
    
    strengthIndicator.textContent = `Password strength: ${message}`;
}

function createPasswordStrengthIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'passwordStrength';
    indicator.className = 'password-strength';
    indicator.style.display = 'none';
    
    const passwordInput = document.getElementById('registerPassword');
    passwordInput.parentNode.appendChild(indicator);
    
    return indicator;
}
// ...existing code...

// Social Login Functions (Complete Google Sign-in)
function signInWithGoogle() {
    console.log('🔍 Starting Google sign-in...');
    
    // Hide any existing messages
    hideMessages();
    
    // Set loading state for Google button
    const googleBtn = document.querySelector('.btn-google');
    if (googleBtn) {
        setLoadingState(googleBtn, true);
        googleBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in with Google...';
    }
    
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({
        prompt: 'select_account'
    });
    
    firebase.auth().signInWithPopup(provider)
        .then(async (result) => {
            console.log('✅ Google sign-in successful:', result.user);
            
            // Create user profile if using anonymous username system
            if (window.anonymousUserManager) {
                try {
                    await window.anonymousUserManager.createUserProfile(result.user);
                } catch (profileError) {
                    console.log('⚠️ Profile creation warning:', profileError.message);
                }
            }
            
            showSuccess('Successfully signed in with Google!');
            
            // Redirect to map after short delay
            setTimeout(() => {
                window.location.href = 'map.html';
            }, 1500);
            
        })
        .catch((error) => {
            console.error('❌ Google sign-in error:', error);
            
            // Reset button state
            if (googleBtn) {
                setLoadingState(googleBtn, false);
                googleBtn.innerHTML = '<i class="fab fa-google"></i> Sign in with Google';
            }
            
            // Handle specific errors
            let errorMessage = 'Google sign-in failed. Please try again.';
            
            if (error.code === 'auth/unauthorized-domain') {
                errorMessage = 'This domain is not authorized for Google sign-in. Please check Firebase console settings.';
            } else if (error.code === 'auth/popup-blocked') {
                errorMessage = 'Popup was blocked by your browser. Please allow popups for this site and try again.';
            } else if (error.code === 'auth/popup-closed-by-user') {
                errorMessage = 'Sign-in was cancelled. Please try again.';
            } else if (error.code === 'auth/cancelled-popup-request') {
                console.log('User cancelled sign-in');
                return; // Don't show error for user cancellation
            } else if (error.code === 'auth/network-request-failed') {
                errorMessage = 'Network error. Please check your internet connection and try again.';
            }
            
            showError(errorMessage);
        });
}

// ...existing code...
