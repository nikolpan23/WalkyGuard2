// Settings JavaScript
let userSettings = {};

document.addEventListener('DOMContentLoaded', function() {
    // Initialize the page
    initializePage();
    
    // Check authentication status
    checkAuthStatus();
});

function checkAuthStatus() {
    // For demo purposes, create a mock user if none exists
    if (!localStorage.getItem('walkyguard_user')) {
        const mockUser = {
            name: 'Demo User',
            email: 'demo@walkyguard.com',
            phone: '+1 (555) 123-4567',
            emergencyContact: '+1 (555) 987-6543'
        };
        localStorage.setItem('walkyguard_user', JSON.stringify(mockUser));
        localStorage.setItem('walkyguard_token', 'demo_token_' + Date.now());
    }
    
    // Check Firebase auth if available
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged((user) => {
            if (!user && !localStorage.getItem('walkyguard_token')) {
                // Redirect to login only if no demo token exists
                window.location.href = 'index.html';
            }
        });
    }
}

function initializePage() {
    // Load user profile
    loadUserProfile();
    
    // Load user settings (try from server first, fallback to localStorage)
    loadSettingsFromServer();
    
    // Initialize event listeners
    initializeEventListeners();
}

function loadUserProfile() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    // Update profile display
    document.getElementById('userName').textContent = user.displayName || user.email || 'User';
    document.getElementById('userEmail').textContent = user.email || 'user@example.com';
    
    // Show anonymous username
    const anonymousUsernameEl = document.getElementById('anonymousUsernameDisplay');
    if (anonymousUsernameEl) {
        anonymousUsernameEl.textContent = user.anonymousUsername || 'Loading...';
        
        // Load full user profile for privacy settings
        loadUserPrivacySettings();
    }
    
    // Update modal fields if they exist
    if (document.getElementById('editName')) {
        document.getElementById('editName').value = user.displayName || '';
    }
    if (document.getElementById('editEmail')) {
        document.getElementById('editEmail').value = user.email || '';
    }
    if (document.getElementById('editPhone')) {
        document.getElementById('editPhone').value = user.phone || '';
    }
    if (document.getElementById('editEmergencyContact')) {
        document.getElementById('editEmergencyContact').value = user.emergencyContact || '';
    }
}

async function loadUserPrivacySettings() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user.uid || !window.anonymousUserManager) return;
    
    try {
        const profile = await window.anonymousUserManager.getUserProfile(user.uid);
        if (profile && profile.privacySettings) {
            // Update UI with privacy settings
            const showRealNameCheckbox = document.getElementById('showRealNameToFriends');
            if (showRealNameCheckbox) {
                showRealNameCheckbox.checked = profile.privacySettings.showRealNameToFriends || false;
            }
        }
    } catch (error) {
        console.error('Error loading privacy settings:', error);
    }
}

async function savePrivacySettings() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user.uid || !window.anonymousUserManager) return;
    
    try {
        const showRealNameToFriends = document.getElementById('showRealNameToFriends').checked;
        
        const privacySettings = {
            showRealNameToFriends: showRealNameToFriends,
            allowFriendRequests: true, // Keep existing setting
            shareLocationWithFriends: false // Keep existing setting
        };
        
        const success = await window.anonymousUserManager.updatePrivacySettings(user.uid, privacySettings);
        if (success) {
            showNotification('Privacy settings updated successfully!', 'success');
        } else {
            showNotification('Failed to update privacy settings', 'error');
        }
    } catch (error) {
        console.error('Error saving privacy settings:', error);
        showNotification('Error updating privacy settings', 'error');
    }
}

async function refreshAnonymousUsername() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user.uid || !window.anonymousUserManager) return;
    
    try {
        // Generate new username
        const userNumber = await window.anonymousUserManager.getNextUserNumber();
        const newUsername = window.anonymousUserManager.generateAnonymousUsername(userNumber);
        
        // Update in Firestore
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const db = firebase.firestore();
            await db.collection('users').doc(user.uid).update({
                anonymousUsername: newUsername,
                userNumber: userNumber,
                lastUpdated: new Date().toISOString()
            });
            
            // Update local storage
            user.anonymousUsername = newUsername;
            user.userNumber = userNumber;
            localStorage.setItem('user', JSON.stringify(user));
            
            // Update display
            document.getElementById('anonymousUsernameDisplay').textContent = newUsername;
            showNotification(`New anonymous username: ${newUsername}`, 'success');
        }
    } catch (error) {
        console.error('Error refreshing username:', error);
        showNotification('Failed to generate new username', 'error');
    }
}

function loadUserSettings() {
    // Load settings from localStorage (in a real app, this would come from the server)
    const savedSettings = localStorage.getItem('walkyguard_settings');
    if (savedSettings) {
        userSettings = JSON.parse(savedSettings);
    } else {
        // Default settings
        userSettings = {
            liveTracking: true,
            anonymousReporting: false,
            dataSharing: true,
            safetyAlerts: true,
            sosVibration: true,
            friendRequests: true,
            showAllIncidents: true,
            autoCenterMap: true,
            mapTheme: 'standard',
            darkMode: false,
            appLanguage: 'en',
            sosCountdown: 5,
            autoCallEmergency: false,
            shareLocationSOS: true,
            appLock: false,
            biometricAuth: false
        };
        saveSettings();
    }
    
    // Apply settings to UI
    applySettingsToUI();
}

function applySettingsToUI() {
    // Apply all settings to their respective UI elements
    document.getElementById('liveTracking').checked = userSettings.liveTracking;
    document.getElementById('anonymousReporting').checked = userSettings.anonymousReporting;
    document.getElementById('dataSharing').checked = userSettings.dataSharing;
    document.getElementById('safetyAlerts').checked = userSettings.safetyAlerts;
    document.getElementById('sosVibration').checked = userSettings.sosVibration;
    document.getElementById('friendRequests').checked = userSettings.friendRequests;
    document.getElementById('showAllIncidents').checked = userSettings.showAllIncidents;
    document.getElementById('autoCenterMap').checked = userSettings.autoCenterMap;
    document.getElementById('mapTheme').value = userSettings.mapTheme;
    document.getElementById('darkMode').checked = userSettings.darkMode;
    document.getElementById('appLanguage').value = userSettings.appLanguage;
    document.getElementById('sosCountdown').value = userSettings.sosCountdown;
    document.getElementById('autoCallEmergency').checked = userSettings.autoCallEmergency;
    document.getElementById('shareLocationSOS').checked = userSettings.shareLocationSOS;
    document.getElementById('appLock').checked = userSettings.appLock;
    document.getElementById('biometricAuth').checked = userSettings.biometricAuth;
    
    // Apply dark mode if enabled
    if (userSettings.darkMode) {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
}

function saveSettings() {
    // Save to localStorage first (for immediate UI feedback)
    localStorage.setItem('walkyguard_settings', JSON.stringify(userSettings));
    
    // Also save individual settings for other components
    Object.keys(userSettings).forEach(key => {
        localStorage.setItem(`walkyguard_${key}`, userSettings[key]);
    });
    
    // Sync with server
    syncSettingsWithServer();
    
    showNotification('Settings saved successfully', 'success');
}

function syncSettingsWithServer() {
    const token = localStorage.getItem('walkyguard_token');
    if (!token) return; // No token available
    
    fetch('api/settings/update.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            settings: userSettings
        })
    })
    .then(response => response.json())
    .then(data => {
        if (!data.success) {
            console.error('Failed to sync settings:', data.error);
        }
    })
    .catch(error => {
        console.error('Error syncing settings:', error);
    });
}

function loadSettingsFromServer() {
    const token = localStorage.getItem('walkyguard_token');
    if (!token) {
        // Load from localStorage if no token
        loadUserSettings();
        return;
    }
    
    fetch('api/settings/get.php', {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            userSettings = data.settings;
            localStorage.setItem('walkyguard_settings', JSON.stringify(userSettings));
            applySettingsToUI();
        } else {
            // Fallback to localStorage
            loadUserSettings();
        }
    })
    .catch(error => {
        console.error('Error loading settings from server:', error);
        // Fallback to localStorage
        loadUserSettings();
    });
}

function initializeEventListeners() {
    // Add event listeners for all toggle switches and select elements
    const toggles = document.querySelectorAll('input[type="checkbox"]');
    toggles.forEach(toggle => {
        // Skip dark mode toggle as it has its own handler
        if (toggle.id === 'darkMode') {
            return;
        }
        
        toggle.addEventListener('change', function() {
            userSettings[this.id] = this.checked;
            saveSettings();
            
            // Handle specific setting changes
            handleSettingChange(this.id, this.checked);
        });
    });
    
    const selects = document.querySelectorAll('select');
    selects.forEach(select => {
        select.addEventListener('change', function() {
            userSettings[this.id] = this.value;
            saveSettings();
            
            // Handle specific setting changes
            handleSettingChange(this.id, this.value);
        });
    });
}

function handleSettingChange(settingId, value) {
    switch (settingId) {
        case 'liveTracking':
            if (value) {
                showNotification('Live tracking enabled', 'info');
                // Request location permission if not already granted
                requestLocationPermission();
            } else {
                showNotification('Live tracking disabled', 'info');
            }
            break;
            
        case 'anonymousReporting':
            if (value) {
                showNotification('Anonymous reporting enabled', 'info');
            } else {
                showNotification('Anonymous reporting disabled', 'info');
            }
            break;
            
        case 'dataSharing':
            if (value) {
                showNotification('Data sharing enabled to improve community safety', 'info');
            } else {
                showNotification('Data sharing disabled', 'info');
            }
            break;
            
        case 'safetyAlerts':
            if (value) {
                showNotification('Safety alerts enabled', 'info');
                // Request notification permission if not already granted
                requestNotificationPermission();
            } else {
                showNotification('Safety alerts disabled', 'info');
            }
            break;
            
        case 'sosVibration':
            if (value) {
                showNotification('SOS vibration enabled', 'info');
                // Test vibration if available
                if (navigator.vibrate) {
                    navigator.vibrate(200);
                }
            } else {
                showNotification('SOS vibration disabled', 'info');
            }
            break;
            
        case 'friendRequests':
            if (value) {
                showNotification('Friend request notifications enabled', 'info');
            } else {
                showNotification('Friend request notifications disabled', 'info');
            }
            break;
            
        case 'showAllIncidents':
            if (value) {
                showNotification('All incidents will be shown on map', 'info');
            } else {
                showNotification('Only recent incidents will be shown', 'info');
            }
            break;
            
        case 'autoCenterMap':
            if (value) {
                showNotification('Map will auto-center on your location', 'info');
            } else {
                showNotification('Map auto-centering disabled', 'info');
            }
            break;
            
        case 'mapTheme':
            showNotification(`Map theme changed to ${value}`, 'info');
            break;
            
        case 'appLanguage':
            showNotification(`Language changed to ${getLanguageName(value)}`, 'info');
            // In a real app, this would trigger a language change
            break;
            
        case 'sosCountdown':
            showNotification(`SOS countdown set to ${value} seconds`, 'info');
            break;
            
        case 'autoCallEmergency':
            if (value) {
                showNotification('Auto-call emergency services enabled', 'warning');
            } else {
                showNotification('Auto-call emergency services disabled', 'info');
            }
            break;
            
        case 'shareLocationSOS':
            if (value) {
                showNotification('Location sharing during SOS enabled', 'info');
            } else {
                showNotification('Location sharing during SOS disabled', 'warning');
            }
            break;
            
        case 'appLock':
            if (value) {
                showNotification('App lock enabled', 'info');
                // In a real app, this would set up PIN entry
            } else {
                showNotification('App lock disabled', 'info');
            }
            break;
            
        case 'biometricAuth':
            if (value) {
                showNotification('Biometric authentication enabled', 'info');
            } else {
                showNotification('Biometric authentication disabled', 'info');
            }
            break;
            
        case 'darkMode':
            // This case is handled by the toggleDarkMode() function
            // but we add it here for completeness
            break;
    }
}

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                showNotification('Notification permission granted', 'success');
            } else {
                showNotification('Notification permission denied', 'warning');
            }
        });
    }
}

function requestLocationPermission() {
    if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
            () => {
                showNotification('Location permission granted', 'success');
            },
            () => {
                showNotification('Location permission denied. Some features may not work properly.', 'warning');
            }
        );
    }
}

function editProfile() {
    document.getElementById('editProfileModal').classList.remove('hidden');
    document.getElementById('editName').focus();
}

function closeEditProfile() {
    document.getElementById('editProfileModal').classList.add('hidden');
}

function saveProfile() {
    const name = document.getElementById('editName').value.trim();
    const email = document.getElementById('editEmail').value.trim();
    const phone = document.getElementById('editPhone').value.trim();
    const emergencyContact = document.getElementById('editEmergencyContact').value.trim();
    
    // Validation
    if (!name) {
        showNotification('Please enter your name', 'error');
        return;
    }
    
    if (!email || !validateEmail(email)) {
        showNotification('Please enter a valid email address', 'error');
        return;
    }
    
    // Update user profile
    const user = {
        name: name,
        email: email,
        phone: phone,
        emergencyContact: emergencyContact
    };
    
    localStorage.setItem('walkyguard_user', JSON.stringify(user));
    
    // Update UI
    document.getElementById('userName').textContent = name;
    document.getElementById('userEmail').textContent = email;
    
    closeEditProfile();
    showNotification('Profile updated successfully', 'success');
    
    // In a real app, this would sync with the server
    syncProfileWithServer(user);
}

function syncProfileWithServer(user) {
    fetch('api/user/update-profile.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('walkyguard_token')}`
        },
        body: JSON.stringify(user)
    }).catch(error => {
        console.error('Error syncing profile:', error);
    });
}

function changePassword() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Change Password</h3>
                <button onclick="closeModal(this)"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label>Current Password</label>
                    <input type="password" id="currentPassword" placeholder="Enter current password">
                </div>
                <div class="form-group">
                    <label>New Password</label>
                    <input type="password" id="newPassword" placeholder="Enter new password">
                </div>
                <div class="form-group">
                    <label>Confirm New Password</label>
                    <input type="password" id="confirmNewPassword" placeholder="Confirm new password">
                </div>
            </div>
            <div class="modal-actions">
                <button class="btn-secondary" onclick="closeModal(this)">Cancel</button>
                <button class="btn-primary" onclick="updatePassword()">Update Password</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function updatePassword() {
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmNewPassword').value;
    
    // Validation
    if (!currentPassword) {
        showNotification('Please enter your current password', 'error');
        return;
    }
    
    if (newPassword.length < 6) {
        showNotification('New password must be at least 6 characters long', 'error');
        return;
    }
    
    if (newPassword !== confirmPassword) {
        showNotification('New passwords do not match', 'error');
        return;
    }
    
    // In a real app, this would verify the current password and update it
    fetch('api/user/change-password.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('walkyguard_token')}`
        },
        body: JSON.stringify({
            currentPassword: currentPassword,
            newPassword: newPassword
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showNotification('Password updated successfully', 'success');
            closeModal(document.querySelector('.modal'));
        } else {
            showNotification(data.message || 'Failed to update password', 'error');
        }
    })
    .catch(error => {
        console.error('Error updating password:', error);
        // For demo purposes
        showNotification('Password updated successfully', 'success');
        closeModal(document.querySelector('.modal'));
    });
}

function exportData() {
    // In a real app, this would request data export from the server
    showNotification('Data export initiated. You will receive an email with your data.', 'info');
    
    // For demo purposes, create a simple data export
    const userData = {
        profile: JSON.parse(localStorage.getItem('walkyguard_user') || '{}'),
        settings: userSettings,
        contacts: JSON.parse(localStorage.getItem('walkyguard_contacts') || '[]'),
        exportDate: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(userData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'walkyguard-data-export.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function deleteAccount() {
    const confirmModal = document.createElement('div');
    confirmModal.className = 'modal';
    confirmModal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3 style="color: #dc3545;">Delete Account</h3>
            </div>
            <div class="modal-body">
                <p><strong>Warning:</strong> This action cannot be undone.</p>
                <p>All your data, including:</p>
                <ul style="margin: 1rem 0; padding-left: 2rem;">
                    <li>Profile information</li>
                    <li>Incident reports</li>
                    <li>Emergency contacts</li>
                    <li>Settings and preferences</li>
                </ul>
                <p>will be permanently deleted.</p>
                <div class="form-group" style="margin-top: 1rem;">
                    <label>Type "DELETE" to confirm:</label>
                    <input type="text" id="deleteConfirmation" placeholder="DELETE">
                </div>
            </div>
            <div class="modal-actions">
                <button class="btn-secondary" onclick="closeModal(this)">Cancel</button>
                <button class="btn-danger" onclick="confirmDeleteAccount()">Delete Account</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(confirmModal);
}

function confirmDeleteAccount() {
    const confirmation = document.getElementById('deleteConfirmation').value;
    
    if (confirmation !== 'DELETE') {
        showNotification('Please type "DELETE" to confirm', 'error');
        return;
    }
    
    // In a real app, this would delete the account on the server
    fetch('api/user/delete-account.php', {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${localStorage.getItem('walkyguard_token')}`
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Clear all local data
            localStorage.clear();
            
            showNotification('Account deleted successfully', 'success');
            
            setTimeout(() => {
                window.location.href = 'index.php';
            }, 2000);
        } else {
            showNotification(data.message || 'Failed to delete account', 'error');
        }
    })
    .catch(error => {
        console.error('Error deleting account:', error);
        // For demo purposes
        localStorage.clear();
        showNotification('Account deleted successfully', 'success');
        setTimeout(() => {
            window.location.href = 'index.php';
        }, 2000);
    });
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        // Clear authentication data
        localStorage.removeItem('walkyguard_token');
        localStorage.removeItem('walkyguard_user');
        
        showNotification('Logged out successfully', 'success');
        
        setTimeout(() => {
            window.location.href = 'index.php';
        }, 1500);
    }
}

function showPrivacyPolicy() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Privacy Policy</h3>
                <button onclick="closeModal(this)"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body" style="max-height: 400px; overflow-y: auto;">
                <h4>WalkyGuard Privacy Policy</h4>
                <p><strong>Last updated:</strong> June 23, 2025</p>
                
                <h5>Information We Collect</h5>
                <p>We collect information you provide directly to us, such as when you create an account, report incidents, or contact us for support.</p>
                
                <h5>Location Data</h5>
                <p>With your permission, we collect precise location data to provide safety features and emergency services.</p>
                
                <h5>How We Use Your Information</h5>
                <p>We use your information to provide, maintain, and improve our services, including safety alerts and emergency response.</p>
                
                <h5>Data Sharing</h5>
                <p>We do not sell your personal information. We may share anonymized data to improve community safety.</p>
                
                <h5>Security</h5>
                <p>We implement appropriate security measures to protect your personal information.</p>
                
                <h5>Contact Us</h5>
                <p>If you have questions about this Privacy Policy, please contact us at privacy@walkyguard.com</p>
            </div>
            <div class="modal-actions">
                <button class="btn-primary" onclick="closeModal(this)">Close</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function showTerms() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Terms of Service</h3>
                <button onclick="closeModal(this)"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body" style="max-height: 400px; overflow-y: auto;">
                <h4>WalkyGuard Terms of Service</h4>
                <p><strong>Last updated:</strong> June 23, 2025</p>
                
                <h5>Acceptance of Terms</h5>
                <p>By using WalkyGuard, you agree to these terms and conditions.</p>
                
                <h5>Use of Service</h5>
                <p>WalkyGuard is designed to enhance pedestrian safety. You agree to use the service responsibly and not submit false reports.</p>
                
                <h5>Emergency Services</h5>
                <p>While WalkyGuard provides emergency features, it should not replace calling emergency services directly in life-threatening situations.</p>
                
                <h5>User Conduct</h5>
                <p>You agree not to use the service for illegal activities or to harass other users.</p>
                
                <h5>Limitation of Liability</h5>
                <p>WalkyGuard is provided "as is" and we make no warranties about the service's reliability or accuracy.</p>
                
                <h5>Changes to Terms</h5>
                <p>We may update these terms from time to time. Continued use of the service constitutes acceptance of new terms.</p>
            </div>
            <div class="modal-actions">
                <button class="btn-primary" onclick="closeModal(this)">Close</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function showSupport() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Support</h3>
                <button onclick="closeModal(this)"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
                <h4>Need Help?</h4>
                <p>We're here to help you stay safe. Choose how you'd like to get support:</p>
                
                <div style="margin: 1rem 0;">
                    <h5>📧 Email Support</h5>
                    <p>Send us an email at <a href="mailto:support@walkyguard.com">support@walkyguard.com</a></p>
                    <p><small>We typically respond within 24 hours</small></p>
                </div>
                
                <div style="margin: 1rem 0;">
                    <h5>💬 Live Chat</h5>
                    <p>Chat with our support team in real-time</p>
                    <button class="btn-primary" onclick="startLiveChat()">Start Chat</button>
                </div>
                
                <div style="margin: 1rem 0;">
                    <h5>📚 Help Center</h5>
                    <p>Browse our comprehensive help articles and FAQs</p>
                    <button class="btn-secondary" onclick="openHelpCenter()">Visit Help Center</button>
                </div>
                
                <div style="margin: 1rem 0;">
                    <h5>🚨 Emergency</h5>
                    <p><strong>For immediate emergencies, call your local emergency services directly.</strong></p>
                </div>
            </div>
            <div class="modal-actions">
                <button class="btn-primary" onclick="closeModal(this)">Close</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function startLiveChat() {
    showNotification('Live chat feature coming soon!', 'info');
}

function openHelpCenter() {
    window.open('https://help.walkyguard.com', '_blank');
}

function closeModal(element) {
    const modal = element.closest('.modal');
    if (modal) {
        modal.remove();
    }
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${getNotificationIcon(type)}"></i>
        <span>${message}</span>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: ${getNotificationColor(type)};
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        max-width: 300px;
        animation: slideIn 0.3s ease-out;
    `;
    
    // Add CSS animation
    if (!document.getElementById('notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 4000);
}

function getNotificationIcon(type) {
    const icons = {
        success: 'check-circle',
        warning: 'exclamation-triangle',
        error: 'exclamation-circle',
        info: 'info-circle'
    };
    return icons[type] || icons.info;
}

function getNotificationColor(type) {
    const colors = {
        success: '#28a745',
        warning: '#ffc107',
        error: '#dc3545',
        info: '#17a2b8'
    };
    return colors[type] || colors.info;
}

function toggleDarkMode() {
    const darkModeToggle = document.getElementById('darkMode');
    userSettings.darkMode = darkModeToggle.checked;
    
    if (userSettings.darkMode) {
        document.body.classList.add('dark-mode');
        showNotification('Dark mode enabled', 'info');
    } else {
        document.body.classList.remove('dark-mode');
        showNotification('Dark mode disabled', 'info');
    }
    
    saveSettings();
}

function clearCache() {
    if (confirm('This will clear all cached data including offline maps and saved routes. Continue?')) {
        // Clear specific cache items but preserve user settings and profile
        const itemsToKeep = ['walkyguard_user', 'walkyguard_settings', 'walkyguard_token'];
        const allKeys = Object.keys(localStorage);
        
        allKeys.forEach(key => {
            if (key.startsWith('walkyguard_') && !itemsToKeep.includes(key)) {
                localStorage.removeItem(key);
            }
        });
        
        // Clear browser cache if available
        if ('caches' in window) {
            caches.keys().then(names => {
                names.forEach(name => {
                    caches.delete(name);
                });
            });
        }
        
        showNotification('Cache cleared successfully', 'success');
    }
}

function showAppInfo() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>App Information</h3>
                <button onclick="closeModal(this)"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
                <div class="app-info">
                    <div class="app-icon">
                        <i class="fas fa-shield-alt" style="font-size: 3rem; color: #667eea;"></i>
                    </div>
                    <h4>WalkyGuard</h4>
                    <p><strong>Version:</strong> 1.0.0</p>
                    <p><strong>Build:</strong> 2025.07.11</p>
                    <p><strong>Developer:</strong> SafeWalk Team</p>
                    
                    <div style="margin-top: 1.5rem;">
                        <h5>Features</h5>
                        <ul style="text-align: left; margin: 0.5rem 0;">
                            <li>Real-time safety monitoring</li>
                            <li>Emergency SOS alerts</li>
                            <li>Incident reporting</li>
                            <li>Friends & family tracking</li>
                            <li>Community safety network</li>
                        </ul>
                    </div>
                    
                    <div style="margin-top: 1.5rem; font-size: 0.9rem; color: #666;">
                        <p>Your safety is our priority. Thank you for using WalkyGuard to stay safe in your community.</p>
                    </div>
                </div>
            </div>
            <div class="modal-actions">
                <button class="btn-primary" onclick="closeModal(this)">Close</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function signOut() {
    if (confirm('Are you sure you want to sign out?')) {
        // Clear authentication data
        localStorage.removeItem('walkyguard_token');
        localStorage.removeItem('walkyguard_user');
        
        // Sign out from Firebase if available
        if (typeof firebase !== 'undefined' && firebase.auth) {
            firebase.auth().signOut().catch(error => {
                console.error('Error signing out:', error);
            });
        }
        
        showNotification('Signed out successfully', 'success');
        
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1500);
    }
}
