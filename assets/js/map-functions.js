/**
 * WalkyGuard Map Additional Functions
 * Contains functions referenced in map.html
 */

// Functions for map controls
function refreshIncidents() {
    // Show refresh animation
    document.getElementById('refreshButton').classList.add('spinning');
    
    // Clear existing markers and data
    clearReportMarkers();
    
    // Reload reports
    loadReportsNearUser();
    
    // Remove spinning class after a delay
    setTimeout(() => {
        document.getElementById('refreshButton').classList.remove('spinning');
    }, 1500);
}

// Toggle heatmap visibility
function toggleHeatmap() {
    if (heatmap) {
        heatmap.setMap(heatmap.getMap() ? null : map);
        document.getElementById('heatmapButton').classList.toggle('active');
    } else {
        showToast('Not enough data for heatmap', 'info');
    }
}

// Toggle road heatmap visualization
function toggleRoadHeatmap() {
    isRoadHeatmapVisible = !isRoadHeatmapVisible;
    
    document.getElementById('roadHeatmapButton').classList.toggle('active');
    
    if (isRoadHeatmapVisible) {
        // Load road safety data (sample implementation)
        loadRoadSafetyData();
    } else {
        // Clear road safety visualization
        clearRoadSafetyData();
    }
}

// Sample implementation of road safety data visualization
function loadRoadSafetyData() {
    // This would typically fetch data from an API
    showToast('Loading road safety data...', 'info');
    
    // Simulate loading data
    setTimeout(() => {
        showToast('Road safety data loaded', 'success');
    }, 1500);
}

// Clear road safety data
function clearRoadSafetyData() {
    // Clear visualization elements
    showToast('Road safety data hidden', 'info');
}

// Center map on user's location
function recenterMap() {
    if (currentPosition) {
        map.panTo(currentPosition);
        map.setZoom(15);
    } else {
        showToast('Your location is unknown', 'error');
    }
}

// Toggle search box
function toggleSearch() {
    const searchBox = document.getElementById('searchBox');
    searchBox.classList.toggle('visible');
    
    if (searchBox.classList.contains('visible')) {
        document.getElementById('searchInput').focus();
    }
}

// Search for a location
function searchLocation(query) {
    const geocoder = new google.maps.Geocoder();
    
    geocoder.geocode({ address: query }, function(results, status) {
        if (status === google.maps.GeocoderStatus.OK) {
            const location = results[0].geometry.location;
            
            // Add a temporary marker
            const marker = new google.maps.Marker({
                position: location,
                map: map,
                animation: google.maps.Animation.DROP,
                icon: {
                    url: 'https://maps.google.com/mapfiles/ms/icons/purple-dot.png',
                    scaledSize: new google.maps.Size(30, 30)
                }
            });
            
            // Create info window
            const infoContent = `
                <div class="info-window">
                    <h3>${results[0].formatted_address}</h3>
                    <div class="info-footer">
                        <button class="info-directions" onclick="calculateDirections({lat: ${location.lat()}, lng: ${location.lng()}})">
                            <i class="fas fa-directions"></i> Directions
                        </button>
                        <button class="info-more" onclick="reportIncident(${location.lat()}, ${location.lng()})">
                            <i class="fas fa-exclamation-triangle"></i> Report Here
                        </button>
                    </div>
                </div>
            `;
            
            // Add click listener
            marker.addListener('click', function() {
                infoWindow.setContent(infoContent);
                infoWindow.open(map, marker);
            });
            
            // Pan to location
            map.panTo(location);
            map.setZoom(15);
            
            // Auto-open info window
            infoWindow.setContent(infoContent);
            infoWindow.open(map, marker);
            
            // Auto-remove marker after some time
            setTimeout(() => {
                marker.setMap(null);
            }, 300000); // 5 minutes
        } else {
            console.error('❌ Geocode error:', status);
            showToast('Location not found', 'error');
        }
    });
}

// Calculate directions from user to destination
function calculateDirections(destination) {
    if (!currentPosition) {
        showToast('Cannot calculate directions: your location is unknown', 'error');
        return;
    }
    
    const request = {
        origin: currentPosition,
        destination: destination,
        travelMode: google.maps.TravelMode.WALKING
    };
    
    directionsService.route(request, function(result, status) {
        if (status === google.maps.DirectionsStatus.OK) {
            directionsRenderer.setDirections(result);
            
            // Display route info
            const route = result.routes[0].legs[0];
            showToast(`Distance: ${route.distance.text}, Duration: ${route.duration.text}`, 'info');
        } else {
            console.error('❌ Directions request failed:', status);
            showToast('Could not calculate directions', 'error');
        }
    });
}

// Show location info panel with detailed report information
function showLocationInfo(reportId) {
    // Close info window
    infoWindow.close();
    
    // Get the info panel element
    const infoPanel = document.getElementById('locationInfoPanel');
    
    // Show loading state
    infoPanel.innerHTML = '<div class="loading-spinner"></div>';
    infoPanel.classList.add('visible');
    
    // Fetch report details
    const db = firebase.firestore();
    db.collection('safetyReports').doc(reportId)
        .get()
        .then(doc => {
            if (!doc.exists) {
                infoPanel.innerHTML = '<div class="error-message">Report not found</div>';
                return;
            }
            
            const report = doc.data();
            report.id = doc.id;
            
            // Format time
            const reportDate = new Date(report.timestamp);
            const formattedDate = reportDate.toLocaleDateString();
            const formattedTime = reportDate.toLocaleTimeString();
            
            // Create media gallery if there are images
            let mediaGallery = '';
            if (report.mediaUrls && report.mediaUrls.length > 0) {
                mediaGallery = '<div class="report-media-gallery">';
                report.mediaUrls.forEach(url => {
                    mediaGallery += `<img src="${url}" alt="Report evidence" onclick="openImageViewer('${url}')">`;
                });
                mediaGallery += '</div>';
            }
            
            // Create HTML content
            infoPanel.innerHTML = `
                <div class="panel-header">
                    <h2>${report.title || 'Safety Report'}</h2>
                    <button onclick="hideLocationInfo()" class="close-btn">×</button>
                </div>
                <div class="panel-content">
                    <div class="report-type ${report.type}">${report.type.toUpperCase()}</div>
                    <div class="report-severity ${report.severity || 'moderate'}">
                        ${(report.severity || 'moderate').toUpperCase()} SEVERITY
                    </div>
                    <div class="report-time">
                        <i class="fas fa-clock"></i> ${formattedDate} at ${formattedTime}
                    </div>
                    <div class="report-description">
                        <p>${report.description}</p>
                    </div>
                    ${mediaGallery}
                    <div class="report-actions">
                        <button onclick="calculateDirections({lat: ${report.location.lat}, lng: ${report.location.lng}})" class="action-btn directions-btn">
                            <i class="fas fa-directions"></i> Get Directions
                        </button>
                        <button onclick="shareReport('${report.id}')" class="action-btn share-btn">
                            <i class="fas fa-share-alt"></i> Share
                        </button>
                        <button onclick="reportIncident(${report.location.lat}, ${report.location.lng})" class="action-btn report-btn">
                            <i class="fas fa-exclamation-triangle"></i> Report Here
                        </button>
                    </div>
                </div>
            `;
        })
        .catch(error => {
            console.error('❌ Error fetching report details:', error);
            infoPanel.innerHTML = '<div class="error-message">Error loading report details</div>';
        });
}

// Hide the location info panel
function hideLocationInfo() {
    const infoPanel = document.getElementById('locationInfoPanel');
    infoPanel.classList.remove('visible');
}

// Show toast notification
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<div class="toast-content">${message}</div>`;
    
    document.body.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    // Auto-remove after delay
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 300);
    }, 3000);
}

// Set up event listeners when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    const searchForm = document.getElementById('searchForm');
    const searchInput = document.getElementById('searchInput');
    
    if (searchForm) {
        searchForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const query = searchInput.value.trim();
            
            if (query) {
                searchLocation(query);
                // Hide search box on mobile
                if (window.innerWidth < 768) {
                    document.getElementById('searchBox').classList.remove('visible');
                }
            }
        });
    }
    
    // Setup map control buttons
    const refreshButton = document.getElementById('refreshButton');
    const heatmapButton = document.getElementById('heatmapButton');
    const roadHeatmapButton = document.getElementById('roadHeatmapButton');
    const recenterButton = document.getElementById('recenterButton');
    const searchButton = document.getElementById('searchButton');
    
    if (refreshButton) {
        refreshButton.addEventListener('click', refreshIncidents);
    }
    
    if (heatmapButton) {
        heatmapButton.addEventListener('click', toggleHeatmap);
    }
    
    if (roadHeatmapButton) {
        roadHeatmapButton.addEventListener('click', toggleRoadHeatmap);
    }
    
    if (recenterButton) {
        recenterButton.addEventListener('click', recenterMap);
    }
    
    if (searchButton) {
        searchButton.addEventListener('click', toggleSearch);
    }
    
    // Initialize nuclear cleanup
    if (typeof initNuclearCleanup === 'function') {
        initNuclearCleanup();
    }
    
    // Initialize mobile viewport fix
    if (typeof fixMobileViewport === 'function') {
        fixMobileViewport();
    }
});

// Open image viewer for report media
function openImageViewer(imageUrl) {
    const viewer = document.createElement('div');
    viewer.className = 'image-viewer';
    viewer.innerHTML = `
        <div class="viewer-content">
            <img src="${imageUrl}" alt="Report evidence">
            <button class="close-viewer-btn" onclick="closeImageViewer(this)">×</button>
        </div>
    `;
    
    document.body.appendChild(viewer);
    
    // Prevent scrolling on body
    document.body.style.overflow = 'hidden';
    
    // Add animation
    setTimeout(() => {
        viewer.classList.add('visible');
    }, 10);
}

// Close image viewer
function closeImageViewer(button) {
    const viewer = button.closest('.image-viewer');
    viewer.classList.remove('visible');
    
    // Re-enable scrolling
    document.body.style.overflow = '';
    
    // Remove after animation
    setTimeout(() => {
        document.body.removeChild(viewer);
    }, 300);
}

// Share a report
function shareReport(reportId) {
    const shareUrl = `${window.location.origin}/safewalk/report.html?id=${reportId}`;
    
    // Check if Web Share API is available
    if (navigator.share) {
        navigator.share({
            title: 'Safety Report',
            text: 'Check out this safety report on WalkyGuard',
            url: shareUrl
        })
        .then(() => console.log('🔗 Successfully shared'))
        .catch(error => console.error('❌ Error sharing:', error));
    } else {
        // Fallback: copy to clipboard
        navigator.clipboard.writeText(shareUrl)
            .then(() => {
                showToast('Link copied to clipboard', 'success');
            })
            .catch(error => {
                console.error('❌ Error copying link:', error);
                showToast('Could not copy link', 'error');
            });
    }
}

// Navigate to report form with location
function reportIncident(lat, lng) {
    window.location.href = `report.html?lat=${lat}&lng=${lng}`;
}

// Sign out function
function signOut() {
    if (firebase.auth) {
        firebase.auth().signOut()
            .then(() => {
                showToast('Signed out successfully', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1000);
            })
            .catch(error => {
                console.error('❌ Sign out error:', error);
                showToast('Error signing out', 'error');
            });
    } else {
        console.error('❌ Firebase Auth not available');
        showToast('Authentication service not available', 'error');
    }
}

// Initialize map when Google Maps API is loaded
function initializeMap() {
    console.log('🌎 Google Maps API loaded, initializing map...');
    initMap();
}