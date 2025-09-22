// Friends & SOS JavaScript
let emergencyContacts = [];
let locationSharing = false;
let watchPositionId = null;
let sosCountdown = null;
let sosActive = false;

document.addEventListener('DOMContentLoaded', function() {
    // Initialize the page
    initializePage();
});

function checkAuthStatus() {
    // Firebase auth state is checked in firebase-config.js
    firebase.auth().onAuthStateChanged((user) => {
        if (!user) {
            window.location.href = 'index.php';
        }
    });
}

function initializePage() {
    // Load emergency contacts
    loadEmergencyContacts();
    
    // Load settings
    loadSettings();
    
    // Initialize SOS button
    initializeSOS();
    
    // Set up location sharing
    initializeLocationSharing();
}

function loadEmergencyContacts() {
    // Load from localStorage for demo (in real app, this would be from the server)
    const savedContacts = localStorage.getItem('walkyguard_contacts');
    if (savedContacts) {
        emergencyContacts = JSON.parse(savedContacts);
    } else {
        // Demo contacts
        emergencyContacts = [
            {
                id: 1,
                name: 'John Doe',
                phone: '+1234567890',
                relation: 'family'
            },
            {
                id: 2,
                name: 'Jane Smith',
                phone: '+0987654321',
                relation: 'friend'
            }
        ];
        saveContacts();
    }
    
    displayContacts();
}

function displayContacts() {
    const contactsList = document.getElementById('contactsList');
    
    if (emergencyContacts.length === 0) {
        contactsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users"></i>
                <h4>No Emergency Contacts</h4>
                <p>Add emergency contacts to receive SOS alerts</p>
            </div>
        `;
        return;
    }
    
    contactsList.innerHTML = emergencyContacts.map(contact => `
        <div class="contact-item">
            <div class="contact-avatar">
                ${contact.name.charAt(0).toUpperCase()}
            </div>
            <div class="contact-info">
                <div class="contact-name">${contact.name}</div>
                <div class="contact-phone">${contact.phone}</div>
                <div class="contact-relation">${contact.relation}</div>
            </div>
            <div class="contact-actions">
                <button class="btn-contact-action" onclick="editContact(${contact.id})" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-contact-action danger" onclick="deleteContact(${contact.id})" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function showAddContact() {
    document.getElementById('addContactForm').classList.remove('hidden');
    document.getElementById('contactName').focus();
}

function cancelAddContact() {
    document.getElementById('addContactForm').classList.add('hidden');
    clearContactForm();
}

function addContact() {
    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    const relation = document.getElementById('contactRelation').value;
    
    // Validation
    if (!name) {
        showNotification('Please enter a name', 'error');
        return;
    }
    
    if (!phone) {
        showNotification('Please enter a phone number', 'error');
        return;
    }
    
    if (!relation) {
        showNotification('Please select a relationship', 'error');
        return;
    }
    
    // Check for duplicate phone numbers
    if (emergencyContacts.find(contact => contact.phone === phone)) {
        showNotification('This phone number is already added', 'error');
        return;
    }
    
    // Add new contact
    const newContact = {
        id: Date.now(),
        name: name,
        phone: phone,
        relation: relation
    };
    
    emergencyContacts.push(newContact);
    saveContacts();
    displayContacts();
    
    cancelAddContact();
    showNotification('Emergency contact added successfully', 'success');
}

function editContact(id) {
    const contact = emergencyContacts.find(c => c.id === id);
    if (!contact) return;
    
    // Pre-fill form with existing data
    document.getElementById('contactName').value = contact.name;
    document.getElementById('contactPhone').value = contact.phone;
    document.getElementById('contactRelation').value = contact.relation;
    
    // Show form
    showAddContact();
    
    // Change button text and function
    const addBtn = document.querySelector('.btn-primary');
    addBtn.textContent = 'Update Contact';
    addBtn.onclick = () => updateContact(id);
}

function updateContact(id) {
    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    const relation = document.getElementById('contactRelation').value;
    
    // Validation
    if (!name || !phone || !relation) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    
    // Update contact
    const contactIndex = emergencyContacts.findIndex(c => c.id === id);
    if (contactIndex !== -1) {
        emergencyContacts[contactIndex] = { id, name, phone, relation };
        saveContacts();
        displayContacts();
        
        cancelAddContact();
        showNotification('Contact updated successfully', 'success');
        
        // Reset button
        const addBtn = document.querySelector('.btn-primary');
        addBtn.textContent = 'Add Contact';
        addBtn.onclick = addContact;
    }
}

function deleteContact(id) {
    if (confirm('Are you sure you want to delete this contact?')) {
        emergencyContacts = emergencyContacts.filter(contact => contact.id !== id);
        saveContacts();
        displayContacts();
        showNotification('Contact deleted', 'success');
    }
}

function saveContacts() {
    localStorage.setItem('walkyguard_contacts', JSON.stringify(emergencyContacts));
}

function clearContactForm() {
    document.getElementById('contactName').value = '';
    document.getElementById('contactPhone').value = '';
    document.getElementById('contactRelation').value = '';
}

function toggleLocationSharing() {
    const toggle = document.getElementById('locationToggle');
    locationSharing = toggle.checked;
    
    if (locationSharing) {
        startLocationSharing();
    } else {
        stopLocationSharing();
    }
    
    // Save setting
    localStorage.setItem('walkyguard_location_sharing', locationSharing);
}

function startLocationSharing() {
    if (navigator.geolocation) {
        watchPositionId = navigator.geolocation.watchPosition(
            function(position) {
                const location = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    timestamp: new Date().toISOString()
                };
                
                // Share location with emergency contacts
                shareLocationWithContacts(location);
            },
            function(error) {
                console.error('Error getting location:', error);
                showNotification('Unable to share location', 'error');
                
                // Turn off location sharing
                document.getElementById('locationToggle').checked = false;
                locationSharing = false;
            },
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 60000
            }
        );
        
        showNotification('Location sharing enabled', 'success');
    } else {
        showNotification('Geolocation is not supported', 'error');
        document.getElementById('locationToggle').checked = false;
        locationSharing = false;
    }
}

function stopLocationSharing() {
    if (watchPositionId) {
        navigator.geolocation.clearWatch(watchPositionId);
        watchPositionId = null;
    }
    showNotification('Location sharing disabled', 'info');
}

function shareLocationWithContacts(location) {
    // In a real app, this would send the location to your server
    // which would then notify the emergency contacts
    console.log('Sharing location:', location);
    
    // For demo purposes, just log the action
    if (emergencyContacts.length > 0) {
        console.log(`Location shared with ${emergencyContacts.length} contacts`);
    }
}

function initializeSOS() {
    const sosButton = document.getElementById('sosButton');
    let pressTimer;
    
    // Handle mouse/touch events
    sosButton.addEventListener('mousedown', startSOSTimer);
    sosButton.addEventListener('mouseup', cancelSOSTimer);
    sosButton.addEventListener('mouseleave', cancelSOSTimer);
    sosButton.addEventListener('touchstart', startSOSTimer);
    sosButton.addEventListener('touchend', cancelSOSTimer);
    
    function startSOSTimer() {
        sosButton.classList.add('active');
        pressTimer = setTimeout(() => {
            triggerSOS();
        }, 3000); // 3 seconds
    }
    
    function cancelSOSTimer() {
        sosButton.classList.remove('active');
        if (pressTimer) {
            clearTimeout(pressTimer);
            pressTimer = null;
        }
    }
}

function triggerSOS() {
    if (sosActive) return;
    
    if (emergencyContacts.length === 0) {
        showNotification('No emergency contacts added. Please add contacts first.', 'warning');
        return;
    }
    
    showSOSModal();
}

function showSOSModal() {
    const modal = document.getElementById('sosModal');
    modal.classList.remove('hidden');
    
    // Start countdown
    let countdown = 5;
    const countdownElement = document.getElementById('countdown');
    
    sosCountdown = setInterval(() => {
        countdown--;
        countdownElement.textContent = countdown;
        
        if (countdown <= 0) {
            confirmSOS();
        }
    }, 1000);
}

function cancelSOS() {
    const modal = document.getElementById('sosModal');
    modal.classList.add('hidden');
    
    if (sosCountdown) {
        clearInterval(sosCountdown);
        sosCountdown = null;
    }
    
    // Reset countdown
    document.getElementById('countdown').textContent = '5';
}

function confirmSOS() {
    cancelSOS(); // Close modal
    
    sosActive = true;
    
    // Get current location
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const location = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                sendSOSAlert(location);
            },
            function(error) {
                console.error('Error getting location:', error);
                sendSOSAlert(null);
            }
        );
    } else {
        sendSOSAlert(null);
    }
}

function sendSOSAlert(location) {
    const user = JSON.parse(localStorage.getItem('walkyguard_user') || '{}');
    
    const alertData = {
        user: user.name || 'Unknown User',
        timestamp: new Date().toISOString(),
        location: location,
        contacts: emergencyContacts
    };
    
    // Play sound alert if enabled
    if (document.getElementById('soundAlert').checked) {
        playAlertSound();
    }
    
    // Vibrate if enabled and supported
    if (document.getElementById('vibrationAlert').checked && 'vibrate' in navigator) {
        navigator.vibrate([200, 100, 200, 100, 200]);
    }
    
    // Send alerts to emergency contacts
    sendAlertsToContacts(alertData);
    
    // Notify nearby users if enabled
    if (document.getElementById('notifyNearby').checked) {
        notifyNearbyUsers(alertData);
    }
    
    showSOSConfirmation();
}

function sendAlertsToContacts(alertData) {
    // In a real app, this would send SMS/email to contacts
    emergencyContacts.forEach(contact => {
        console.log(`Sending SOS alert to ${contact.name} (${contact.phone})`);
        
        // Simulate API call
        fetch('api/sos/alert.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('walkyguard_token')}`
            },
            body: JSON.stringify({
                contact: contact,
                alert: alertData
            })
        }).catch(error => {
            console.error('Error sending alert:', error);
        });
    });
}

function notifyNearbyUsers(alertData) {
    // In a real app, this would notify other WalkyGuard users in the area
    console.log('Notifying nearby users of SOS alert');
    
    fetch('api/sos/notify-nearby.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('walkyguard_token')}`
        },
        body: JSON.stringify(alertData)
    }).catch(error => {
        console.error('Error notifying nearby users:', error);
    });
}

function playAlertSound() {
    // Create audio context for emergency sound
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Generate emergency siren sound
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.5);
    oscillator.frequency.exponentialRampToValueAtTime(800, audioContext.currentTime + 1);
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 3);
}

function showSOSConfirmation() {
    const confirmationModal = document.createElement('div');
    confirmationModal.className = 'modal';
    confirmationModal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3 style="color: #28a745;">SOS Alert Sent</h3>
            </div>
            <div class="modal-body" style="text-align: center;">
                <i class="fas fa-check-circle" style="font-size: 3rem; color: #28a745; margin-bottom: 1rem;"></i>
                <p>Emergency alert has been sent to all your contacts.</p>
                <p><strong>Stay safe and help is on the way!</strong></p>
            </div>
            <div class="modal-actions">
                <button class="btn-primary" onclick="closeSOSConfirmation()">OK</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(confirmationModal);
    
    // Auto close after 10 seconds
    setTimeout(() => {
        closeSOSConfirmation();
    }, 10000);
}

function closeSOSConfirmation() {
    const modal = document.querySelector('.modal');
    if (modal) {
        modal.remove();
    }
    sosActive = false;
}

function loadSettings() {
    // Load location sharing setting
    const locationSharingSetting = localStorage.getItem('walkyguard_location_sharing');
    if (locationSharingSetting === 'true') {
        document.getElementById('locationToggle').checked = true;
        locationSharing = true;
        startLocationSharing();
    }
    
    // Load other settings
    const soundAlert = localStorage.getItem('walkyguard_sound_alert');
    if (soundAlert !== null) {
        document.getElementById('soundAlert').checked = soundAlert === 'true';
    }
    
    const vibrationAlert = localStorage.getItem('walkyguard_vibration_alert');
    if (vibrationAlert !== null) {
        document.getElementById('vibrationAlert').checked = vibrationAlert === 'true';
    }
    
    const notifyNearby = localStorage.getItem('walkyguard_notify_nearby');
    if (notifyNearby !== null) {
        document.getElementById('notifyNearby').checked = notifyNearby === 'true';
    }
}

function initializeLocationSharing() {
    // Add event listeners for settings
    document.getElementById('soundAlert').addEventListener('change', function() {
        localStorage.setItem('walkyguard_sound_alert', this.checked);
    });
    
    document.getElementById('vibrationAlert').addEventListener('change', function() {
        localStorage.setItem('walkyguard_vibration_alert', this.checked);
    });
    
    document.getElementById('notifyNearby').addEventListener('change', function() {
        localStorage.setItem('walkyguard_notify_nearby', this.checked);
    });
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
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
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

// Cleanup on page unload
window.addEventListener('beforeunload', function() {
    if (watchPositionId) {
        navigator.geolocation.clearWatch(watchPositionId);
    }
    if (sosCountdown) {
        clearInterval(sosCountdown);
    }
});
