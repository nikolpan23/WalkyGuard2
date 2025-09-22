/**
 * WalkyGuard Map Functionality
 * Interactive safety map with real-time incident reporting
 */

let map;
let userMarker;
let reportMarkers = [];
let heatmap;
let infoWindow;
let directionsService;
let directionsRenderer;
let watchId;
let currentPosition = null;
let isRoadHeatmapVisible = false;
let isLoadingReports = false;
let lastReportRefresh = 0;
let allReports = []; // Store all reports for heatmap generation
let roadHeatmapLayers = []; // Store road heatmap overlay layers

// Initialize the map
function initMap() {
    console.log('🗺️ Initializing map...');
    
    // Create a map centered on default position (will be updated with user location)
    map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: 40.712776, lng: -74.005974 }, // Default to New York
        zoom: 14,
        mapTypeControl: true,
        fullscreenControl: false,
        streetViewControl: false,
        mapTypeControlOptions: {
            style: google.maps.MapTypeControlStyle.DROPDOWN_MENU
        },
        styles: [
            {
                "featureType": "poi",
                "elementType": "labels",
                "stylers": [
                    { "visibility": "off" }
                ]
            },
            {
                "featureType": "transit",
                "elementType": "labels",
                "stylers": [
                    { "visibility": "off" }
                ]
            }
        ]
    });
    
    // Create info window for markers
    infoWindow = new google.maps.InfoWindow();
    
    // Initialize directions service
    directionsService = new google.maps.DirectionsService();
    if (!directionsService) {
        console.error("Failed to initialize directions service!");
    } else {
        console.log("✓ Directions service initialized successfully");
    }
    
    directionsRenderer = new google.maps.DirectionsRenderer({
        suppressMarkers: true,
        polylineOptions: {
            strokeColor: '#4A90E2',
            strokeWeight: 5,
            strokeOpacity: 0.7
        }
    });
    directionsRenderer.setMap(map);
    
    // Show a debug message confirming Google Maps is properly loaded
    console.log("Google Maps API loaded with the following libraries:");
    if (google.maps.places) console.log("- Places API ✓");
    if (google.maps.visualization) console.log("- Visualization API ✓");
    if (google.maps.geometry) console.log("- Geometry API ✓");
    
    // Try to get user's location
    getUserLocation()
        .then(position => {
            currentPosition = {
                lat: position.coords.latitude,
                lng: position.coords.longitude
            };
            
            // Center map on user's position
            map.setCenter(currentPosition);
            
            // Add user marker
            addUserMarker(currentPosition);
            
            // Start watching user's location
            startLocationTracking();
            
            // Load reports near the user
            loadReportsNearUser();
            
            // Hide loading spinner
            document.getElementById('loadingSpinner').style.display = 'none';
        })
        .catch(error => {
            console.error('📍 Error getting location:', error);
            
            // Show error toast or notification
            showToast('Could not access your location. Please enable location services.', 'error');
            
            // Load reports with default center
            loadReportsNearUser(map.getCenter());
            
            // Hide loading spinner
            document.getElementById('loadingSpinner').style.display = 'none';
        });
        
    // Set up map click handlers
    map.addListener('click', function(event) {
        // Close any open info windows
        infoWindow.close();
        
        // Show location info with risk assessment
        showLocationInfo(event.latLng);
    });
}

// Get user's current location
function getUserLocation() {
    return new Promise((resolve, reject) => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            });
        } else {
            reject(new Error('Geolocation is not supported by this browser.'));
        }
    });
}

// Start tracking user location
function startLocationTracking() {
    if (navigator.geolocation) {
        watchId = navigator.geolocation.watchPosition(
            updateUserPosition,
            handleLocationError,
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }
}

// Update user position on the map
function updateUserPosition(position) {
    const pos = {
        lat: position.coords.latitude,
        lng: position.coords.longitude
    };
    
    currentPosition = pos;
    
    if (userMarker) {
        userMarker.setPosition(pos);
    } else {
        addUserMarker(pos);
    }
}

// Add user marker to the map
function addUserMarker(position) {
    if (userMarker) {
        userMarker.setPosition(position);
        return;
    }
    
    userMarker = new google.maps.Marker({
        position: position,
        map: map,
        title: 'Your Location',
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#4285F4',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2
        },
        zIndex: 999
    });
    
    // Pulse animation for user marker
    animateUserMarker();
}

// Handle location error
function handleLocationError(error) {
    console.error('📍 Location tracking error:', error);
    
    let message;
    switch(error.code) {
        case error.PERMISSION_DENIED:
            message = 'Location access was denied. Please enable location services to see your position.';
            break;
        case error.POSITION_UNAVAILABLE:
            message = 'Location information is unavailable.';
            break;
        case error.TIMEOUT:
            message = 'The request to get location timed out.';
            break;
        case error.UNKNOWN_ERROR:
            message = 'An unknown error occurred while getting location.';
            break;
    }
    
    showError(message);
}

// FIX: Enhanced report loading with error handling and timestamp filtering
async function loadReportsNearUser(center) {
    if (isLoadingReports) return;
    
    isLoadingReports = true;
    showLoading(true);
    
    try {
        // Use current position or provided center
        const position = center || (currentPosition || map.getCenter());
        console.log('🔍 Loading reports near:', position);
        
        // Get the selected report types from filters
        const selectedTypes = getSelectedReportTypes();
        console.log('📊 Filtering by types:', selectedTypes);
        
        // Get time filter value
        const timeFilter = document.getElementById('timeFilter');
        const hourFilter = timeFilter ? parseInt(timeFilter.value) || 24 : 24; // Default to 24 hours if not set
        
        // Calculate timestamp for filtering (current time - hours)
        const filterTimestamp = new Date();
        filterTimestamp.setHours(filterTimestamp.getHours() - hourFilter);
        
        // Clear existing report markers
        clearReportMarkers();
        
        // Get reports from Firestore
        if (!firebase.firestore) {
            console.error('❌ Firestore not available');
            showError('Firebase database not available. Please check your connection.');
            isLoadingReports = false;
            showLoading(false);
            return;
        }
        
        const db = firebase.firestore();
        let query = db.collection('safetyReports')
            .orderBy('timestamp', 'desc');
        
        // Apply time filter if needed (optional - Firestore may handle this differently)
        if (hourFilter < 168) { // If less than a week, we might want to filter by timestamp
            // We're not adding a timestamp filter here because we'll filter client-side
            // Firestore timestamp filtering requires timestamp objects and can be complex
        }
        
        console.log('📊 Executing Firestore query...');
        const snapshot = await query.get();
        
        if (snapshot.empty) {
            console.log('📭 No reports found');
            showMessage('No reports found in this area');
        } else {
            console.log(`📊 Found ${snapshot.size} reports`);
            
            let addedCount = 0;
            
            // Clear all reports array
            allReports = [];
            
            // Process reports
            snapshot.forEach(doc => {
                const report = doc.data();
                report.id = doc.id;
                
                // Check if report has expired based on timestamp or expiresAt
                let shouldDisplay = true;
                
                // Check timestamp if available
                if (report.timestamp) {
                    let reportTime;
                    if (report.timestamp.toDate) {
                        // Firestore timestamp object
                        reportTime = report.timestamp.toDate();
                    } else if (report.timestamp.seconds) {
                        // Firestore timestamp serialized
                        reportTime = new Date(report.timestamp.seconds * 1000);
                    } else if (typeof report.timestamp === 'number') {
                        // Timestamp in milliseconds
                        reportTime = new Date(report.timestamp);
                    }
                    
                    if (reportTime && reportTime < filterTimestamp) {
                        shouldDisplay = false;
                    }
                }
                
                // Check explicit expiry time if available
                if (shouldDisplay && report.expiresAt) {
                    const expiryTime = new Date(report.expiresAt);
                    if (expiryTime < new Date()) {
                        shouldDisplay = false;
                    }
                }
                
                // Check if report has valid location
                if (shouldDisplay && (!report.location || 
                    ((!report.location.latitude || !report.location.longitude) && 
                     (!report.location.lat || !report.location.lng)))) {
                    console.warn('⚠️ Report missing valid location:', report.id);
                    shouldDisplay = false;
                }
                
                // Add to all reports array for heatmap if valid
                if (shouldDisplay) {
                    allReports.push(report);
                }
                
                // Only add markers for reports of selected types (if any selected)
                if (shouldDisplay && (selectedTypes.length === 0 || selectedTypes.includes(report.type))) {
                    addReportMarker(report);
                    addedCount++;
                }
            });
            
            // Show count of visible reports
            showMessage(`Showing ${addedCount} ${addedCount === 1 ? 'report' : 'reports'}`);
        }
        
        lastReportRefresh = Date.now();
    } catch (error) {
        console.error('❌ Error loading reports:', error);
        showError('Failed to load reports: ' + error.message);
    } finally {
        isLoadingReports = false;
        showLoading(false);
    }
}

// FIX: Enhanced report marker function
function addReportMarker(report) {
    // Validate report data
    if (!report || !report.location) {
        console.warn('⚠️ Invalid report data:', report);
        return;
    }
    
    // Check if using the new location format
    let position;
    if (report.location.latitude !== undefined && report.location.longitude !== undefined) {
        position = {
            lat: report.location.latitude,
            lng: report.location.longitude
        };
    } else if (report.location.lat !== undefined && report.location.lng !== undefined) {
        position = {
            lat: report.location.lat,
            lng: report.location.lng
        };
    } else {
        console.warn('⚠️ Invalid report position:', report.location);
        return;
    }
    
    // Skip if position is invalid
    if (!position.lat || !position.lng) {
        console.warn('⚠️ Invalid report position coordinates:', position);
        return;
    }
    
    // Get marker icon based on report type
    const icon = getReportIcon(report.type);
    
    // Create the marker
    const marker = new google.maps.Marker({
        position: position,
        map: map,
        title: getReportTitle(report),
        icon: {
            url: icon,
            scaledSize: new google.maps.Size(30, 30)
        },
        animation: google.maps.Animation.DROP
    });
    
    // Get proper timestamp
    let timestamp;
    if (report.timestamp && report.timestamp.toDate) {
        // Firestore timestamp
        timestamp = report.timestamp.toDate();
    } else if (report.timestamp && typeof report.timestamp === 'object' && report.timestamp.seconds) {
        // Firestore timestamp serialized
        timestamp = new Date(report.timestamp.seconds * 1000);
    } else if (report.created_at) {
        // ISO string
        timestamp = new Date(report.created_at);
    } else if (typeof report.timestamp === 'number') {
        // Unix timestamp in milliseconds
        timestamp = new Date(report.timestamp);
    } else {
        // Default to current time
        timestamp = new Date();
    }
    
    // Format timestamp for display
    const formattedTime = formatTimestamp(timestamp);
    
    // Get reporter name with fallback options
    const reporterName = report.anonymousUsername || report.reporterName || report.guard_display_name || 'Anonymous';
    
    // Check for media attachments
    const hasMedia = report.mediaUrls && report.mediaUrls.length > 0;
    const mediaUrl = hasMedia ? report.mediaUrls[0] : null;
    
    // Create info window content
    const contentString = `
        <div class="report-info">
            <h3>${getReportTitle(report)}</h3>
            <div class="report-meta">
                <p><strong>Reported:</strong> ${formattedTime}</p>
                ${report.isAnonymousReport ? '' : `<p><strong>Reporter:</strong> ${reporterName}</p>`}
                <p><strong>Severity:</strong> ${report.severity || 'Medium'}</p>
            </div>
            <p class="report-description">${report.description || 'No description provided'}</p>
            ${mediaUrl ? 
                `<div class="report-media">
                    <img src="${mediaUrl}" alt="Report Evidence" class="report-thumbnail" onclick="window.open('${mediaUrl}', '_blank')">
                </div>` : ''}
            <div class="report-actions">
                <button class="btn-directions" onclick="getDirectionsToReport({lat: ${position.lat}, lng: ${position.lng}})">
                    <i class="fas fa-directions"></i> Get Directions
                </button>
                <button class="btn-view-details" onclick="viewReportDetails('${report.id}')">
                    <i class="fas fa-info-circle"></i> View Details
                </button>
            </div>
        </div>
    `;
    
    // Add click listener to show info window
    marker.addListener('click', () => {
        infoWindow.setContent(contentString);
        infoWindow.open(map, marker);
    });
    
    // Store marker for later reference
    reportMarkers.push(marker);
}

// Clear all report markers from the map
function clearReportMarkers() {
    reportMarkers.forEach(marker => marker.setMap(null));
    reportMarkers = [];
}

// Force refresh reports
function refreshReports(showFeedback = false) {
    if (showFeedback) {
        showMessage('Refreshing reports...');
    }
    
    loadReportsNearUser();
}

// Format timestamp for display
function formatTimestamp(timestamp) {
    if (!timestamp) return 'Unknown';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) {
        return 'Just now';
    } else if (diffMins < 60) {
        return `${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
    } else if (diffHours < 24) {
        return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
    } else if (diffDays < 7) {
        return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
    } else {
        return date.toLocaleString();
    }
}

// Get directions to a report
function getDirectionsToReport(destination) {
    if (!currentPosition) {
        showError('Your current location is not available. Please enable location services.');
        return;
    }
    
    const request = {
        origin: currentPosition,
        destination: destination,
        travelMode: google.maps.TravelMode.WALKING
    };
    
    directionsService.route(request, (result, status) => {
        if (status === google.maps.DirectionsStatus.OK) {
            directionsRenderer.setDirections(result);
            
            const route = result.routes[0];
            const leg = route.legs[0];
            
            showMessage(`Distance: ${leg.distance.text}, Duration: ${leg.duration.text}`);
        } else {
            showError('Could not calculate directions. Please try again.');
            console.error('Directions request failed:', status);
        }
    });
}

// View detailed report information
function viewReportDetails(reportId) {
    if (!reportId) return;
    
    // Store the report ID in local storage for the details page
    localStorage.setItem('viewReportId', reportId);
    
    // Open the report details page
    window.location.href = `report-details.html?id=${reportId}`;
}

// Get report icon based on type
function getReportIcon(type) {
    const icons = {
        'assault': 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
        'harassment': 'https://maps.google.com/mapfiles/ms/icons/orange-dot.png',
        'suspicious': 'https://maps.google.com/mapfiles/ms/icons/yellow-dot.png',
        'theft': 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
        'vandalism': 'https://maps.google.com/mapfiles/ms/icons/orange-dot.png',
        'unsafe': 'https://maps.google.com/mapfiles/ms/icons/yellow-dot.png',
        'lighting': 'https://maps.google.com/mapfiles/ms/icons/yellow-dot.png',
        'road': 'https://maps.google.com/mapfiles/ms/icons/orange-dot.png',
        'other': 'https://maps.google.com/mapfiles/ms/icons/purple-dot.png',
        'crime': 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
        'hazard': 'https://maps.google.com/mapfiles/ms/icons/orange-dot.png',
        'safety': 'https://maps.google.com/mapfiles/ms/icons/green-dot.png'
    };
    
    // Default icon if type not found
    return icons[type] || 'https://maps.google.com/mapfiles/ms/icons/purple-dot.png';
}

// Get report title based on type
function getReportTitle(report) {
    const titles = {
        'assault': 'Assault',
        'harassment': 'Harassment',
        'suspicious': 'Suspicious Activity',
        'theft': 'Theft',
        'vandalism': 'Vandalism',
        'unsafe': 'Unsafe Condition',
        'lighting': 'Poor Lighting',
        'road': 'Unsafe Road Conditions',
        'other': 'Other Incident'
    };
    
    return titles[report.type] || 'Incident Report';
}

// Setup report filter controls
function setupReportFilters() {
    const filterForm = document.getElementById('reportFilters');
    if (!filterForm) return;
    
    // Add event listeners to filter checkboxes
    const checkboxes = filterForm.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            refreshReports();
        });
    });
    
    // Add event listener to time filter
    const timeFilter = document.getElementById('timeFilter');
    if (timeFilter) {
        timeFilter.addEventListener('change', () => {
            refreshReports();
        });
    }
}

// Get selected report types from filter
function getSelectedReportTypes() {
    // For now, return an empty array to show all types
    // This will be replaced once filter UI is implemented
    return [];
}

// Setup map controls
function setupMapControls() {
    // Center on user button
    const centerBtn = document.getElementById('centerOnUserBtn');
    if (centerBtn) {
        centerBtn.addEventListener('click', () => {
            if (currentPosition) {
                map.setCenter(currentPosition);
                map.setZoom(15);
            } else {
                showError('Your location is not available');
            }
        });
    }
    
    // Clear directions button
    const clearBtn = document.getElementById('clearDirectionsBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            directionsRenderer.setDirections({routes: []});
        });
    }
    
    // Toggle road heatmap button
    const roadHeatmapBtn = document.getElementById('roadHeatmapButton');
    if (roadHeatmapBtn) {
        roadHeatmapBtn.addEventListener('click', toggleRoadHeatmap);
    }
    
    // Refresh button
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            refreshReports(true);
            // Also refresh heatmap if active
            if (isRoadHeatmapVisible) {
                setTimeout(() => {
                    generateRoadHeatmap();
                }, 1000);
            }
        });
    }
}

// Animate user marker with pulsing effect
function animateUserMarker() {
    if (!userMarker) return;
    
    let scale = 10;
    let growing = false;
    
    setInterval(() => {
        if (growing) {
            scale += 0.1;
            if (scale >= 12) growing = false;
        } else {
            scale -= 0.1;
            if (scale <= 10) growing = true;
        }
        
        userMarker.setIcon({
            path: google.maps.SymbolPath.CIRCLE,
            scale: scale,
            fillColor: '#4285F4',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2
        });
    }, 100);
}

// UI Helper functions
function showLoading(isLoading) {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.style.display = isLoading ? 'flex' : 'none';
    }
}

function showMessage(message) {
    showToast(message, 'info');
}

function showError(message) {
    showToast(message, 'error');
}

// Show toast message
function showToast(message, type = 'info') {
    // Check if toast container exists
    let toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        // Create toast container
        toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        toastContainer.style.cssText = 'position: fixed; bottom: 20px; left: 20px; z-index: 1000;';
        document.body.appendChild(toastContainer);
    }
    
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = message;
    
    // Style the toast
    toast.style.cssText = `
        background-color: ${type === 'error' ? '#dc3545' : '#28a745'};
        color: white;
        padding: 12px 20px;
        border-radius: 4px;
        margin-top: 10px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        transition: opacity 0.3s;
        max-width: 300px;
    `;
    
    // Add to container
    toastContainer.appendChild(toast);
    
    // Auto-remove after delay
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => {
            if (toastContainer.contains(toast)) {
                toastContainer.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

// Toggle road heatmap visibility
function toggleRoadHeatmap() {
    try {
        isRoadHeatmapVisible = !isRoadHeatmapVisible;
        
        // Update button states
        const roadHeatmapBtn = document.getElementById('roadHeatmapButton');
        const headerHeatmapBtn = document.getElementById('heatmapToggle');
        
        if (isRoadHeatmapVisible) {
            // Update bottom button
            if (roadHeatmapBtn) {
                roadHeatmapBtn.classList.add('active');
                roadHeatmapBtn.title = 'Hide Road Safety Data';
            }
            
            // Update header button
            if (headerHeatmapBtn) {
                headerHeatmapBtn.classList.add('active');
                headerHeatmapBtn.title = 'Hide Road Safety Data';
            }
            
            // Generate and show heatmap
            console.log("🚦 Activating road safety visualization");
            
            // First check if Google Maps is loaded
            if (typeof google === 'undefined' || !google.maps) {
                console.error('Google Maps API not loaded, showing error message');
                showError('Map API not fully loaded. Please try again in a moment.');
                
                // Set a flag to generate the heatmap when the API is loaded
                window.pendingHeatmapGeneration = true;
                return;
            }
            
            // Generate the road heatmap with proper color coding
            console.log('🎯 CALLING generateRoadHeatmap() FROM TOGGLE FUNCTION');
            generateRoadHeatmap();
            
            // Show legend with proper colors
            const legend = document.getElementById('safetyLegend');
            if (legend) {
                legend.classList.add('visible');
                console.log('✅ Safety legend made visible');
            } else {
                console.error('❌ Safety legend element not found');
            }
            
            // Show a message to the user
            showMessage("Showing road safety heat map with color-coded risk areas");
        } else {
            // Update bottom button
            if (roadHeatmapBtn) {
                roadHeatmapBtn.classList.remove('active');
                roadHeatmapBtn.title = 'Show Road Safety Data';
            }
            
            // Update header button
            if (headerHeatmapBtn) {
                headerHeatmapBtn.classList.remove('active');
                headerHeatmapBtn.title = 'Show Road Safety Data';
            }
            
            // Hide heatmap
            console.log("🚦 Deactivating road safety visualization");
            
            // Clear the pending flag if it exists
            window.pendingHeatmapGeneration = false;
            
            // Clear existing layers
            clearRoadHeatmap();
            
            // Hide legend
            const legend = document.getElementById('safetyLegend');
            if (legend) {
                legend.classList.remove('visible');
            }
            
            // Show a message to the user
            showMessage("Road safety data hidden");
        }
        
        // Force a redraw of the map if Google Maps API is available
        if (typeof google !== 'undefined' && google.maps && google.maps.event) {
            try {
                google.maps.event.trigger(map, 'resize');
            } catch (e) {
                console.error('Error triggering map resize:', e);
            }
        }
    } catch (error) {
        console.error('Error in toggleRoadHeatmap:', error);
        showError('Error toggling road safety view. Please try again.');
    }
}

// Toggle legend visibility
function toggleLegend() {
    const legend = document.getElementById('safetyLegend');
    if (legend) {
        legend.classList.toggle('visible');
    }
}

// Clear all road heatmap layers
function clearRoadHeatmap() {
    console.log(`Clearing ${roadHeatmapLayers.length} road heatmap layers`);
    
    try {
        // First check if Google Maps is properly loaded
        if (typeof google === 'undefined' || !google.maps) {
            console.error('Google Maps not loaded, cannot clear layers');
            roadHeatmapLayers = [];
            return;
        }
        
        // Remove each layer from the map with multiple safeguards
        for (let i = 0; i < roadHeatmapLayers.length; i++) {
            const layer = roadHeatmapLayers[i];
            if (layer) {
                try {
                    // Use a simple check - does it have a setMap method?
                    if (typeof layer.setMap === 'function') {
                        layer.setMap(null);
                    } else {
                        console.warn('Layer without setMap method:', layer);
                    }
                } catch (e) {
                    console.error('Error clearing layer:', e);
                }
            }
        }
    } catch (error) {
        console.error('Error in clearRoadHeatmap:', error);
    } finally {
        // Always clear the array regardless of errors
        roadHeatmapLayers = [];
    }
}

// Generate road heatmap based on reports - properly processes each report's area
function generateRoadHeatmap() {
    console.log('🔥 GENERATING VISIBLE COLORED ROADS AROUND INCIDENTS...');
    console.log(`📊 Current allReports status: ${allReports ? allReports.length : 'undefined'} reports`);
    
    // Clear existing heatmap
    clearRoadHeatmap();
    
    if (!allReports || allReports.length === 0) {
        console.log('⚠️ No reports available - creating demo visualization');
        createDemoRoadVisualization();
        return;
    }
    
    // Show loading spinner
    showLoading(true);
    showMessage('Creating colored roads around incidents...');
    
    try {
        console.log(`🚗 PROCESSING ${allReports.length} INCIDENTS TO CREATE COLORED ROADS`);
        
        // Log all report details
        allReports.forEach((report, index) => {
            console.log(`Report ${index + 1}: Type=${report.type}, Location=${report.location ? 'YES' : 'NO'}`);
            if (report.location) {
                console.log(`  - Coordinates: ${report.location.latitude || report.location.lat}, ${report.location.longitude || report.location.lng}`);
            }
        });
        
        // Process each report to create colored areas around it
        let processedReports = 0;
        
        allReports.forEach((report, index) => {
            try {
                // Get report position
                let position;
                if (report.location) {
                    if (report.location.latitude !== undefined && report.location.longitude !== undefined) {
                        position = {
                            lat: report.location.latitude,
                            lng: report.location.longitude
                        };
                    } else if (report.location.lat !== undefined && report.location.lng !== undefined) {
                        position = {
                            lat: report.location.lat,
                            lng: report.location.lng
                        };
                    }
                }
                
                if (!position || !position.lat || !position.lng) {
                    console.warn(`⚠️ Invalid report position for report ${report.id}`);
                    return;
                }
                
                // Get the impact parameters for this specific report
                const { radius, color, priority } = getReportImpact(report);
                
                console.log(`Processing report ${index + 1}/${allReports.length}: ${report.type} at ${position.lat.toFixed(4)},${position.lng.toFixed(4)} - radius: ${radius}m, color: ${color}`);
                
                // Create the road visualization for this report
                createRoadVisualizationForReport(position, radius, color, priority, report);
                
                processedReports++;
                
            } catch (error) {
                console.error(`Error processing report ${report.id}:`, error);
            }
        });
        
        console.log(`✅ Processed ${processedReports} reports for road visualization`);
        
        // If no reports were actually processed (due to invalid locations), show demo
        if (processedReports === 0) {
            console.log('⚠️ No reports were successfully processed - falling back to demo');
            createDemoRoadVisualization();
            return;
        }
        
        // Show the legend with proper colors
        const legend = document.getElementById('safetyLegend');
        if (legend) {
            legend.classList.add('visible');
        }
        
        // Success message
        showMessage(`Road safety overlay created for ${processedReports} areas`);
        
    } catch (error) {
        console.error('❌ Error generating road safety overlay:', error);
        showError('Failed to generate road safety overlay');
    } finally {
        showLoading(false);
    }
}

// Create road visualization for a specific report using Google Maps Roads API
function createRoadVisualizationForReport(position, radius, color, priority, report) {
    try {
        console.log(`Creating REAL ROADS for ${report.type} report: radius=${radius}m, color=${color}`);
        
        // First, create a small impact circle to show the report location
        const reportMarker = new google.maps.Circle({
            center: position,
            radius: 25,
            fillColor: color,
            fillOpacity: 0.8,
            strokeColor: color,
            strokeWeight: 3,
            map: map,
            zIndex: priority + 20
        });
        roadHeatmapLayers.push(reportMarker);
        
        // Use Google Maps Directions Service to get actual road segments
        if (!directionsService) {
            console.error('Directions service not available');
            createFallbackRoadsForReport(position, radius, color, priority);
            return;
        }
        
        // Create multiple direction requests to get road segments around the incident
        const numDirections = 8;
        let completedRequests = 0;
        
        for (let i = 0; i < numDirections; i++) {
            const angle = (i / numDirections) * 2 * Math.PI;
            
            // Calculate destination points around the incident
            const destRadius = radius * 0.8; // Use 80% of radius to stay within impact area
            const destLat = position.lat + (destRadius / 111000) * Math.cos(angle);
            const destLng = position.lng + (destRadius / (111000 * Math.cos(position.lat * Math.PI / 180))) * Math.sin(angle);
            
            const destination = { lat: destLat, lng: destLng };
            
            // Request directions to get actual road paths
            const request = {
                origin: position,
                destination: destination,
                travelMode: google.maps.TravelMode.DRIVING,
                avoidHighways: true,
                avoidTolls: true
            };
            
            directionsService.route(request, (result, status) => {
                completedRequests++;
                
                if (status === google.maps.DirectionsStatus.OK) {
                    console.log(`Got directions for angle ${i}, drawing colored road...`);
                    
                    // Extract the route path
                    const route = result.routes[0];
                    if (route && route.overview_path) {
                        const path = route.overview_path.map(point => ({
                            lat: point.lat(),
                            lng: point.lng()
                        }));
                        
                        // Draw the actual road with the incident's color
                        const roadPolyline = new google.maps.Polyline({
                            path: path,
                            strokeColor: color,
                            strokeOpacity: 1.0,
                            strokeWeight: 12, // Thick so it's very visible
                            map: map,
                            zIndex: priority + 10
                        });
                        roadHeatmapLayers.push(roadPolyline);
                        
                        // Add glow effect for better visibility
                        const glowLine = new google.maps.Polyline({
                            path: path,
                            strokeColor: color,
                            strokeOpacity: 0.4,
                            strokeWeight: 18,
                            map: map,
                            zIndex: priority + 5
                        });
                        roadHeatmapLayers.push(glowLine);
                        
                        console.log(`✅ Drew colored road segment for incident ${report.id}`);
                    }
                } else {
                    console.warn(`Directions failed for angle ${i}: ${status}`);
                }
                
                // If this is the last request, add some cross-roads
                if (completedRequests === numDirections) {
                    createAdditionalRoadConnections(position, radius, color, priority);
                }
            });
        }
        
        // Also try to get roads in a circular pattern
        createCircularRoadPattern(position, radius, color, priority);
        
    } catch (error) {
        console.error('Error creating road visualization:', error);
        createFallbackRoadsForReport(position, radius, color, priority);
    }
}

// Create additional road connections for better coverage
function createAdditionalRoadConnections(center, radius, color, priority) {
    try {
        // Create cross-pattern roads
        const crossPoints = [
            { lat: center.lat + (radius/111000), lng: center.lng }, // North
            { lat: center.lat - (radius/111000), lng: center.lng }, // South
            { lat: center.lat, lng: center.lng + (radius/(111000*Math.cos(center.lat*Math.PI/180))) }, // East
            { lat: center.lat, lng: center.lng - (radius/(111000*Math.cos(center.lat*Math.PI/180))) }  // West
        ];
        
        // Connect opposite points to create cross roads
        const crossRoads = [
            [crossPoints[0], crossPoints[1]], // North-South
            [crossPoints[2], crossPoints[3]]  // East-West
        ];
        
        crossRoads.forEach((roadPath, index) => {
            const request = {
                origin: roadPath[0],
                destination: roadPath[1],
                travelMode: google.maps.TravelMode.DRIVING,
                avoidHighways: true
            };
            
            directionsService.route(request, (result, status) => {
                if (status === google.maps.DirectionsStatus.OK) {
                    const route = result.routes[0];
                    if (route && route.overview_path) {
                        const path = route.overview_path.map(point => ({
                            lat: point.lat(),
                            lng: point.lng()
                        }));
                        
                        const roadPolyline = new google.maps.Polyline({
                            path: path,
                            strokeColor: color,
                            strokeOpacity: 0.8,
                            strokeWeight: 10,
                            map: map,
                            zIndex: priority + 8
                        });
                        roadHeatmapLayers.push(roadPolyline);
                        
                        console.log(`✅ Drew cross-road ${index + 1}`);
                    }
                }
            });
        });
        
    } catch (error) {
        console.error('Error creating additional road connections:', error);
    }
}

// Create circular road pattern around incident
function createCircularRoadPattern(center, radius, color, priority) {
    try {
        const circlePoints = [];
        const numPoints = 12;
        
        // Create points in a circle
        for (let i = 0; i < numPoints; i++) {
            const angle = (i / numPoints) * 2 * Math.PI;
            const circleRadius = radius * 0.6; // Smaller circle for inner roads
            const lat = center.lat + (circleRadius / 111000) * Math.cos(angle);
            const lng = center.lng + (circleRadius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
            circlePoints.push({ lat, lng });
        }
        
        // Connect consecutive points to form a circular road
        for (let i = 0; i < circlePoints.length; i++) {
            const nextIndex = (i + 1) % circlePoints.length;
            
            const request = {
                origin: circlePoints[i],
                destination: circlePoints[nextIndex],
                travelMode: google.maps.TravelMode.DRIVING,
                avoidHighways: true
            };
            
            directionsService.route(request, (result, status) => {
                if (status === google.maps.DirectionsStatus.OK) {
                    const route = result.routes[0];
                    if (route && route.overview_path) {
                        const path = route.overview_path.map(point => ({
                            lat: point.lat(),
                            lng: point.lng()
                        }));
                        
                        const roadPolyline = new google.maps.Polyline({
                            path: path,
                            strokeColor: color,
                            strokeOpacity: 0.7,
                            strokeWeight: 8,
                            map: map,
                            zIndex: priority + 6
                        });
                        roadHeatmapLayers.push(roadPolyline);
                    }
                }
            });
        }
        
    } catch (error) {
        console.error('Error creating circular road pattern:', error);
    }
}

// Fallback method if Directions API fails
function createFallbackRoadsForReport(position, radius, color, priority) {
    console.log('Using fallback road creation method');
    
    // Create simple straight-line roads in major directions
    const directions = [
        { lat: radius/111000, lng: 0 }, // North
        { lat: -radius/111000, lng: 0 }, // South
        { lat: 0, lng: radius/(111000*Math.cos(position.lat*Math.PI/180)) }, // East
        { lat: 0, lng: -radius/(111000*Math.cos(position.lat*Math.PI/180)) }, // West
        { lat: radius/(111000*Math.sqrt(2)), lng: radius/(111000*Math.cos(position.lat*Math.PI/180)*Math.sqrt(2)) }, // NE
        { lat: -radius/(111000*Math.sqrt(2)), lng: radius/(111000*Math.cos(position.lat*Math.PI/180)*Math.sqrt(2)) }, // SE
        { lat: radius/(111000*Math.sqrt(2)), lng: -radius/(111000*Math.cos(position.lat*Math.PI/180)*Math.sqrt(2)) }, // NW
        { lat: -radius/(111000*Math.sqrt(2)), lng: -radius/(111000*Math.cos(position.lat*Math.PI/180)*Math.sqrt(2)) } // SW
    ];
    
    directions.forEach((direction, index) => {
        const endPoint = {
            lat: position.lat + direction.lat,
            lng: position.lng + direction.lng
        };
        
        const roadPolyline = new google.maps.Polyline({
            path: [position, endPoint],
            strokeColor: color,
            strokeOpacity: 1.0,
            strokeWeight: 10,
            map: map,
            zIndex: priority + 10
        });
        roadHeatmapLayers.push(roadPolyline);
        
        // Add a node at the end
        const nodeCircle = new google.maps.Circle({
            center: endPoint,
            radius: 15,
            fillColor: color,
            fillOpacity: 0.9,
            strokeColor: color,
            strokeWeight: 2,
            map: map,
            zIndex: priority + 15
        });
        roadHeatmapLayers.push(nodeCircle);
    });
    
    console.log(`✅ Created ${directions.length} fallback road segments`);
}

// Create road segments in a specific area
function createRoadSegmentsInArea(center, radius) {
    const segments = [];
    
    try {
        // Create a radial pattern of roads
        const numRays = 8;
        const rayPoints = [];
        
        for (let i = 0; i < numRays; i++) {
            const angle = (i / numRays) * 2 * Math.PI;
            const lat = center.lat + (radius / 111000) * Math.cos(angle);
            const lng = center.lng + (radius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
            rayPoints.push({ lat, lng });
        }
        
        // Create radial roads from center to edge
        rayPoints.forEach(point => {
            segments.push({
                path: [center, point]
            });
        });
        
        // Create circular roads at different distances
        [0.3, 0.6, 0.9].forEach(multiplier => {
            const circleRadius = radius * multiplier;
            const circlePoints = [];
            
            for (let i = 0; i < 12; i++) {
                const angle = (i / 12) * 2 * Math.PI;
                const lat = center.lat + (circleRadius / 111000) * Math.cos(angle);
                const lng = center.lng + (circleRadius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
                circlePoints.push({ lat, lng });
            }
            
            // Create the circular road
            for (let i = 0; i < circlePoints.length; i++) {
                const nextIndex = (i + 1) % circlePoints.length;
                segments.push({
                    path: [circlePoints[i], circlePoints[nextIndex]]
                });
            }
        });
        
        // Add some cross-connections
        for (let i = 0; i < rayPoints.length; i += 2) {
            const j = (i + 4) % rayPoints.length;
            segments.push({
                path: [rayPoints[i], rayPoints[j]]
            });
        }
        
    } catch (error) {
        console.error('Error creating road segments:', error);
        
        // Fallback: simple cross pattern
        const simpleOffsets = [
            { lat: radius / 111000, lng: 0 },
            { lat: 0, lng: radius / (111000 * Math.cos(center.lat * Math.PI / 180)) },
            { lat: -radius / 111000, lng: 0 },
            { lat: 0, lng: -radius / (111000 * Math.cos(center.lat * Math.PI / 180)) }
        ];
        
        simpleOffsets.forEach(offset => {
            const point = {
                lat: center.lat + offset.lat,
                lng: center.lng + offset.lng
            };
            segments.push({
                path: [center, point]
            });
        });
    }
    
    return segments;
}

// Ultra-simple fallback when everything else fails
function createSimplestRoadVisualization() {
    console.log('Creating simplest possible road visualization');
    
    // Get map center or first report location
    let centerPosition;
    if (currentPosition) {
        centerPosition = currentPosition;
    } else if (allReports && allReports.length > 0 && allReports[0].location) {
        const report = allReports[0];
        if (report.location.latitude !== undefined && report.location.longitude !== undefined) {
            centerPosition = {
                lat: report.location.latitude,
                lng: report.location.longitude
            };
        } else if (report.location.lat !== undefined && report.location.lng !== undefined) {
            centerPosition = {
                lat: report.location.lat,
                lng: report.location.lng
            };
        } else {
            centerPosition = map.getCenter();
        }
    } else {
        centerPosition = map.getCenter();
    }
    
    // Create a few simple red lines in a grid pattern
    const lineLength = 0.003; // roughly 300 meters
    
    // Create horizontal and vertical lines
    const lines = [
        // Horizontal center line
        [
            {lat: centerPosition.lat, lng: centerPosition.lng - lineLength},
            {lat: centerPosition.lat, lng: centerPosition.lng + lineLength}
        ],
        // Vertical center line
        [
            {lat: centerPosition.lat - lineLength, lng: centerPosition.lng},
            {lat: centerPosition.lat + lineLength, lng: centerPosition.lng}
        ],
        // Diagonal lines
        [
            {lat: centerPosition.lat - lineLength, lng: centerPosition.lng - lineLength},
            {lat: centerPosition.lat + lineLength, lng: centerPosition.lng + lineLength}
        ],
        [
            {lat: centerPosition.lat - lineLength, lng: centerPosition.lng + lineLength},
            {lat: centerPosition.lat + lineLength, lng: centerPosition.lng - lineLength}
        ]
    ];
    
    // Draw each line
    lines.forEach(path => {
        const line = new google.maps.Polyline({
            path: path,
            strokeColor: '#dc3545', 
            strokeOpacity: 1.0,
            strokeWeight: 10,
            map: map,
            zIndex: 100
        });
        roadHeatmapLayers.push(line);
    });
    
    // Add central node
    const centralNode = new google.maps.Circle({
        center: centerPosition,
        radius: 20,
        fillColor: '#dc3545',
        fillOpacity: 0.9,
        strokeColor: '#dc3545',
        strokeWeight: 2,
        map: map,
        zIndex: 1000
    });
    roadHeatmapLayers.push(centralNode);
    
    // Add a few more nodes
    [0.001, 0.002].forEach(offset => {
        [
            {lat: centerPosition.lat + offset, lng: centerPosition.lng},
            {lat: centerPosition.lat - offset, lng: centerPosition.lng},
            {lat: centerPosition.lat, lng: centerPosition.lng + offset},
            {lat: centerPosition.lat, lng: centerPosition.lng - offset}
        ].forEach(pos => {
            const node = new google.maps.Circle({
                center: pos,
                radius: 15,
                fillColor: '#dc3545',
                fillOpacity: 0.9,
                strokeColor: '#dc3545',
                strokeWeight: 2,
                map: map,
                zIndex: 1000
            });
            roadHeatmapLayers.push(node);
        });
    });
}

// Create direct fallback roads when all other methods fail
function createDirectFallbackRoads() {
    console.log('🔄 Using direct fallback road generation method');
    
    try {
        // Group reports by position clusters to avoid too many overlapping roads
        const clusterRadius = 200; // meters
        const clusters = [];
        
        // Check if we have any reports - but don't give up if we don't
        if (!allReports || allReports.length === 0) {
            console.log('No reports available for fallback road generation, using map center');
            // Create at least one cluster at the map center
            clusters.push({
                position: map.getCenter(),
                radius: 300,
                color: '#dc3545', // red
                priority: 400,
                count: 1
            });
            
            // Add a cluster at current position if available
            if (currentPosition) {
                clusters.push({
                    position: currentPosition,
                    radius: 400,
                    color: '#dc3545', // red
                    priority: 400,
                    count: 1
                });
            }
        }
        
        console.log(`Clustering ${allReports.length} reports for road visualization`);
        
        // First pass - group reports into clusters
        allReports.forEach(report => {
            try {
                // Get report position
                let position;
                if (report.location) {
                    if (report.location.latitude !== undefined && report.location.longitude !== undefined) {
                        position = {
                            lat: report.location.latitude,
                            lng: report.location.longitude
                        };
                    } else if (report.location.lat !== undefined && report.location.lng !== undefined) {
                        position = {
                            lat: report.location.lat,
                            lng: report.location.lng
                        };
                    }
                }
                
                if (!position || !position.lat || !position.lng) return;
                
                // Determine radius and color based on report type and severity
                const { radius, color, priority } = getReportImpact(report);
                
                // Check if this report is within an existing cluster
                let added = false;
                for (const cluster of clusters) {
                    try {
                        const distance = google.maps.geometry.spherical.computeDistanceBetween(
                            new google.maps.LatLng(position.lat, position.lng),
                            new google.maps.LatLng(cluster.position.lat, cluster.position.lng)
                        );
                        
                        if (distance <= clusterRadius) {
                            // If this report has higher priority, update cluster color/priority
                            if (priority > cluster.priority) {
                                cluster.color = color;
                                cluster.priority = priority;
                            }
                            
                            // Average the cluster position for more central placement
                            cluster.position = {
                                lat: (cluster.position.lat + position.lat) / 2,
                                lng: (cluster.position.lng + position.lng) / 2
                            };
                            
                            // Update radius to be the larger of the two
                            cluster.radius = Math.max(cluster.radius, radius);
                            
                            // Increment count of reports in this cluster
                            cluster.count = (cluster.count || 1) + 1;
                            
                            added = true;
                            break;
                        }
                    } catch (distanceError) {
                        console.error('Error calculating cluster distance:', distanceError);
                    }
                }
                
                // If not added to any cluster, create a new one
                if (!added) {
                    clusters.push({
                        position: position,
                        radius: radius,
                        color: color,
                        priority: priority,
                        count: 1
                    });
                }
            } catch (error) {
                console.error('Error clustering report:', error);
            }
        });
        
        console.log(`Created ${clusters.length} clusters for direct road fallback`);
        
        // Second pass - sort clusters by priority and create roads for each
        // Sort clusters by priority (highest first)
        clusters.sort((a, b) => b.priority - a.priority);
        
        // Limit to a reasonable number to avoid overwhelming the map
        const maxClusters = Math.min(clusters.length, 15);
        
        // For each cluster, create grid roads
        for (let i = 0; i < maxClusters; i++) {
            const cluster = clusters[i];
            
            // Adjust radius based on number of reports in the cluster
            const adjustedRadius = cluster.radius * Math.min(1.5, 1 + (cluster.count / 10));
            console.log(`Creating roads for cluster ${i+1}/${maxClusters} with ${cluster.count} reports, radius ${adjustedRadius}m, color ${cluster.color}`);
            
            try {
                // Create a visual indicator for the cluster center - make this larger and more prominent
                const clusterCircle = new google.maps.Circle({
                    center: cluster.position,
                    radius: 25, // Fixed larger radius for nodes
                    fillColor: '#dc3545', // Always red to match the reference image
                    fillOpacity: 0.9, // More opaque
                    strokeColor: '#dc3545',
                    strokeWeight: 2,
                    strokeOpacity: 0.9,
                    map: map,
                    zIndex: 1000 // Always on top
                });
                roadHeatmapLayers.push(clusterCircle);
                
                // Generate segments for this cluster
                const segments = createFallbackSegments(cluster.position, adjustedRadius);
                
                // Draw each segment with the cluster's color - bold red roads like in the image
                segments.forEach(segment => {
                    try {
                        // Create the main visible road line - bold and highly visible
                        const roadPolyline = new google.maps.Polyline({
                            path: segment.path,
                            strokeColor: '#dc3545', // Using red color to match the example image
                            strokeOpacity: 1.0,
                            strokeWeight: 10, // Thicker lines
                            map: map,
                            zIndex: cluster.priority + 1
                        });
                        roadHeatmapLayers.push(roadPolyline);
                        
                        // Add nodes at path points for key intersections
                        if (segment.path.length > 0) {
                            // Add a node at the beginning and end of each path
                            [0, segment.path.length-1].forEach(pointIdx => {
                                if (Math.random() > 0.3) { // Add nodes to about 70% of endpoints
                                    const circle = new google.maps.Circle({
                                        center: segment.path[pointIdx],
                                        radius: 15,
                                        fillColor: '#dc3545',
                                        fillOpacity: 0.9,
                                        strokeColor: '#dc3545',
                                        strokeWeight: 2,
                                        map: map,
                                        zIndex: cluster.priority + 2
                                    });
                                    roadHeatmapLayers.push(circle);
                                }
                            });
                        }
                        
                        // Add animated effect for high priority clusters
                        if (cluster.priority >= 400) {
                            const icons = [{
                                icon: {
                                    path: google.maps.SymbolPath.CIRCLE,
                                    scale: 3,
                                    fillColor: '#ffffff',
                                    fillOpacity: 1,
                                    strokeWeight: 0
                                },
                                offset: '0%',
                                repeat: '20px'
                            }];
                            
                            roadPolyline.set('icons', icons);
                            
                            // Animate the line
                            let count = 0;
                            window.setInterval(() => {
                                count = (count + 1) % 200;
                                const icons = roadPolyline.get('icons');
                                icons[0].offset = (count / 2) + '%';
                                roadPolyline.set('icons', icons);
                            }, 50);
                        }
                    } catch (segmentError) {
                        console.error('Error creating road segment:', segmentError);
                    }
                });
            } catch (clusterError) {
                console.error('Error processing cluster:', clusterError);
            }
        }
        
        // Show the legend
        const legend = document.getElementById('safetyLegend');
        if (legend) {
            legend.classList.add('visible');
        }
        
        console.log('✅ Direct fallback road generation complete');
        showMessage('Road safety overlay created successfully');
    } catch (error) {
        console.error('❌ Error in direct fallback road generation:', error);
        showError('Could not generate road safety visualization');
    }
}

// Process a single report location for road coloring
function processReportLocation(position, radius, color, priority, report) {
    return new Promise((resolve, reject) => {
        try {
            // Debug: Add a visible circle to show the radius of impact
            const debugCircle = new google.maps.Circle({
                center: position,
                radius: radius,
                fillColor: color,
                fillOpacity: 0.1,
                strokeColor: color,
                strokeWeight: 1,
                strokeOpacity: 0.6,
                map: map,
                zIndex: 1
            });
            roadHeatmapLayers.push(debugCircle);
            
            console.log(`Debug: Created impact circle at ${position.lat},${position.lng} with radius ${radius}m and color ${color}`);
            
            // Get nearby roads using the Roads API or path estimation
            getNearbyRoadSegments(position, radius)
                .then(roadSegments => {
                    if (!roadSegments || roadSegments.length === 0) {
                        console.log(`No road segments found for report at ${position.lat},${position.lng}`);
                        resolve(null);
                        return;
                    }
                    
                    console.log(`Found ${roadSegments.length} road segments for report at ${position.lat},${position.lng}`);
                    
                    // Create colored road segments
                    const createdSegments = [];
                    
                    roadSegments.forEach((segment, index) => {
                        if (!segment.path || segment.path.length < 2) return;
                        
                        console.log(`Drawing road segment #${index} with ${segment.path.length} points, color: ${color}`);
                        
                        // Create bold, red roads like in the reference image
                        
                        // Create the main visible road line - bold and solid
                        const roadPolyline = new google.maps.Polyline({
                            path: segment.path,
                            strokeColor: '#dc3545', // Red color to match the example image
                            strokeOpacity: 1.0,
                            strokeWeight: 10, // Thicker lines
                            map: map,
                            zIndex: priority + 1
                        });
                        
                        // Add nodes at path endpoints
                        if (segment.path.length > 0) {
                            [0, segment.path.length-1].forEach(pointIdx => {
                                if (Math.random() > 0.4) { // Add nodes selectively
                                    const circle = new google.maps.Circle({
                                        center: segment.path[pointIdx],
                                        radius: 15,
                                        fillColor: '#dc3545',
                                        fillOpacity: 0.9,
                                        strokeColor: '#dc3545',
                                        strokeWeight: 2,
                                        map: map,
                                        zIndex: priority + 2
                                    });
                                    roadHeatmapLayers.push(circle);
                                }
                            });
                        }
                        roadHeatmapLayers.push(roadPolyline);
                        
                        // Add animated dash pattern for emergency roads
                        if (priority >= 500) {
                            roadPolyline.set('strokeOpacity', 0.8);
                            
                            // Create animated effect for emergency roads
                            const icons = [{
                                icon: {
                                    path: google.maps.SymbolPath.CIRCLE,
                                    scale: 3,
                                    fillColor: '#ffffff',
                                    fillOpacity: 1,
                                    strokeWeight: 0
                                },
                                offset: '0%',
                                repeat: '20px'
                            }];
                            
                            roadPolyline.set('icons', icons);
                            
                            // Animate the line
                            let count = 0;
                            window.setInterval(() => {
                                count = (count + 1) % 200;
                                const icons = roadPolyline.get('icons');
                                icons[0].offset = (count / 2) + '%';
                                roadPolyline.set('icons', icons);
                            }, 50);
                        }
                        
                        createdSegments.push({
                            color: color,
                            priority: priority,
                            path: segment.path
                        });
                    });
                    
                    resolve(createdSegments);
                })
                .catch(error => {
                    console.error('Error getting road segments:', error);
                    resolve(null);
                });
        } catch (error) {
            console.error('Error in processReportLocation:', error);
            resolve(null);
        }
    });
}

// Create road segments based on impact areas
async function createRoadSegments(impactAreas) {
    // Group impact areas by priority to process highest priority first
    const priorityGroups = {
        emergency: [],  // 500
        high: [],       // 300
        medium: [],     // 200
        low: []         // 100
    };
    
    impactAreas.forEach(area => {
        if (area.priority >= 500) {
            priorityGroups.emergency.push(area);
        } else if (area.priority >= 300) {
            priorityGroups.high.push(area);
        } else if (area.priority >= 200) {
            priorityGroups.medium.push(area);
        } else {
            priorityGroups.low.push(area);
        }
    });
    
    console.log('🔢 Impact areas by priority:', {
        emergency: priorityGroups.emergency.length,
        high: priorityGroups.high.length,
        medium: priorityGroups.medium.length,
        low: priorityGroups.low.length
    });
    
    // Process emergency areas first (red roads)
    if (priorityGroups.emergency.length > 0) {
        await processImpactAreasGroup(priorityGroups.emergency, '#dc3545');
    }
    
    // Process high priority areas (orange roads)
    if (priorityGroups.high.length > 0) {
        await processImpactAreasGroup(priorityGroups.high, '#ff6b35');
    }
    
    // Process medium priority areas (yellow roads)
    if (priorityGroups.medium.length > 0) {
        await processImpactAreasGroup(priorityGroups.medium, '#ffd700');
    }
    
    // Process low priority areas (green roads)
    if (priorityGroups.low.length > 0) {
        await processImpactAreasGroup(priorityGroups.low, '#28a745');
    }
}

// Process a group of impact areas with the same priority
async function processImpactAreasGroup(areas, defaultColor) {
    // Store segments to deduplicate and prevent overlapping roads
    const processedSegments = new Map();
    
    // For each impact area, find nearby roads and create colored segments
    for (const area of areas) {
        try {
            // Get nearby roads using the Roads API or path estimation
            const roadSegments = await getNearbyRoadSegments(area.position, area.radius);
            
            // Process each road segment
            roadSegments.forEach(segment => {
                // Create a key for this road segment to identify similar segments
                const segmentKey = createSegmentKey(segment.path);
                
                if (!processedSegments.has(segmentKey)) {
                    // New segment, add to the map
                    processedSegments.set(segmentKey, {
                        path: segment.path,
                        color: area.color || defaultColor,
                        priority: area.priority,
                        weight: 5
                    });
                } else {
                    // Existing segment - use the higher priority color
                    const existingSegment = processedSegments.get(segmentKey);
                    
                    if (area.priority > existingSegment.priority) {
                        existingSegment.color = area.color || defaultColor;
                        existingSegment.priority = area.priority;
                        existingSegment.weight = Math.min(existingSegment.weight + 1, 8); // Slightly thicker for overlaps
                    }
                }
            });
        } catch (error) {
            console.error('Error processing road segments for area:', error);
        }
    }
    
    // Create polylines for the processed segments with enhanced styling
    processedSegments.forEach(segment => {
        // Create glow effect by making multiple polylines
        
        // First create a wider background stroke for the glow effect
        const glowLine = new google.maps.Polyline({
            path: segment.path,
            strokeColor: segment.color,
            strokeOpacity: 0.3,
            strokeWeight: segment.weight + 8,
            map: map,
            zIndex: segment.priority - 1
        });
        roadHeatmapLayers.push(glowLine);
        
        // Create a middle stroke
        const middleLine = new google.maps.Polyline({
            path: segment.path,
            strokeColor: segment.color,
            strokeOpacity: 0.6,
            strokeWeight: segment.weight + 4,
            map: map,
            zIndex: segment.priority
        });
        roadHeatmapLayers.push(middleLine);
        
        // Create the main visible road line
        const roadPolyline = new google.maps.Polyline({
            path: segment.path,
            strokeColor: segment.color,
            strokeOpacity: 1.0,
            strokeWeight: segment.weight,
            map: map,
            zIndex: segment.priority + 1
        });
        roadHeatmapLayers.push(roadPolyline);
        
        // Add animated dash pattern for emergency roads
        if (segment.priority >= 500) {
            roadPolyline.set('strokeOpacity', 0.8);
            
            // Create animated effect for emergency roads
            const icons = [{
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 3,
                    fillColor: '#ffffff',
                    fillOpacity: 1,
                    strokeWeight: 0
                },
                offset: '0%',
                repeat: '20px'
            }];
            
            roadPolyline.set('icons', icons);
            
            // Animate the line
            let count = 0;
            window.setInterval(() => {
                count = (count + 1) % 200;
                const icons = roadPolyline.get('icons');
                icons[0].offset = (count / 2) + '%';
                roadPolyline.set('icons', icons);
            }, 50);
        }
    });
}

// Create a unique key for a road segment to identify duplicates
function createSegmentKey(path) {
    if (!path || path.length < 2) return '';
    
    // Use start and end points as the key
    const start = path[0];
    const end = path[path.length - 1];
    
    // Round coordinates to 5 decimal places for fuzzy matching
    return `${start.lat.toFixed(5)},${start.lng.toFixed(5)}-${end.lat.toFixed(5)},${end.lng.toFixed(5)}`;
}

// Get nearby road segments for a position and radius
async function getNearbyRoadSegments(position, radius) {
    return new Promise((resolve, reject) => {
        try {
            console.log(`Getting road segments for position ${position.lat},${position.lng} with radius ${radius}m`);
            
            // Create a grid of points around the position
            const points = createPointGrid(position, radius);
            
            // Create a circle around the point to visualize coverage (debug only)
            if (false) { // Set to true for debugging
                const debugCircle = new google.maps.Circle({
                    center: position,
                    radius: radius,
                    fillColor: '#33333333',
                    fillOpacity: 0.2,
                    strokeColor: '#FFFFFF',
                    strokeWeight: 1,
                    map: map,
                    zIndex: 1
                });
                
                // Remove after 10 seconds
                setTimeout(() => {
                    debugCircle.setMap(null);
                }, 10000);
            }
            
            // Skip Places API and use direct rendering approach instead
            console.log('Using direct road rendering for more consistent results');
            
            // Create a simple visual indicator for the area
            const areaCircle = new google.maps.Circle({
                center: position,
                radius: radius,
                fillColor: '#dc3545',
                fillOpacity: 0.1,
                strokeColor: '#dc3545',
                strokeWeight: 2,
                strokeOpacity: 0.7,
                map: map,
                zIndex: 1
            });
            roadHeatmapLayers.push(areaCircle);
            
            // Create visualization directly without API calls
            const segments = [];
            
            // Create a grid of roads
            const gridPoints = createPointGrid(position, radius, 12);
            
            // Create radial roads from center
            gridPoints.forEach(point => {
                segments.push({
                    path: [position, point]
                });
            });
            
            // Create a circular road
            const circlePoints = createCirclePoints(position, radius * 0.6, 12);
            const circularRoad = [];
            for (let i = 0; i < circlePoints.length; i++) {
                circularRoad.push(circlePoints[i]);
            }
            circularRoad.push(circlePoints[0]); // Close the circle
            segments.push({
                path: circularRoad
            });
            
            // Add some cross streets
            for (let i = 0; i < gridPoints.length; i += 2) {
                const j = (i + 4) % gridPoints.length;
                segments.push({
                    path: [gridPoints[i], gridPoints[j]]
                });
            }
            
            // Add nodes at key intersections
            gridPoints.forEach((point, index) => {
                if (index % 3 === 0) { // Add node at every third point
                    const nodeCircle = new google.maps.Circle({
                        center: point,
                        radius: 15,
                        fillColor: '#dc3545',
                        fillOpacity: 0.9,
                        strokeColor: '#dc3545',
                        strokeWeight: 2,
                        map: map,
                        zIndex: 1000
                    });
                    roadHeatmapLayers.push(nodeCircle);
                }
            });
            
            // Center node
            const centerNode = new google.maps.Circle({
                center: position,
                radius: 20,
                fillColor: '#dc3545',
                fillOpacity: 0.9,
                strokeColor: '#dc3545',
                strokeWeight: 2,
                map: map,
                zIndex: 1000
            });
            roadHeatmapLayers.push(centerNode);
            
            console.log(`Generated ${segments.length} road segments directly`);
            resolve(segments);
        } catch (error) {
            console.error('Error in getNearbyRoadSegments:', error);
            resolve(createFallbackSegments(position, radius));
        }
    });
}

// Get road segments using directions from places
async function getDirectionsForPlaces(places, center, radius) {
    return new Promise((resolve, reject) => {
        const segments = [];
        let completedRequests = 0;
        const maxPlaces = Math.min(places.length, 8);
        const totalRequests = maxPlaces * 2; // Two directions for each place
        
        if (maxPlaces === 0) {
            resolve([]);
            return;
        }
        
        console.log(`Getting directions for ${maxPlaces} places`);
        
        // Process each place
        places.slice(0, maxPlaces).forEach(place => {
            try {
                const placePosition = {
                    lat: place.geometry.location.lat(),
                    lng: place.geometry.location.lng()
                };
                
                // Get route from center to place
                const request1 = {
                    origin: center,
                    destination: placePosition,
                    travelMode: google.maps.TravelMode.DRIVING
                };
                
                directionsService.route(request1, (result, status) => {
                    completedRequests++;
                    
                    if (status === google.maps.DirectionsStatus.OK) {
                        // Process route and add segments
                        const routes = result.routes || [];
                        routes.forEach(route => {
                            const path = route.overview_path.map(point => ({
                                lat: point.lat(),
                                lng: point.lng()
                            }));
                            
                            if (path.length > 1) {
                                segments.push({
                                    path: path
                                });
                            }
                        });
                    }
                    
                    checkCompletion();
                });
                
                // Get route from place to center (for different roads)
                const request2 = {
                    origin: placePosition,
                    destination: center,
                    travelMode: google.maps.TravelMode.DRIVING,
                    provideRouteAlternatives: true
                };
                
                directionsService.route(request2, (result, status) => {
                    completedRequests++;
                    
                    if (status === google.maps.DirectionsStatus.OK) {
                        // Process route and add segments
                        const routes = result.routes || [];
                        routes.forEach(route => {
                            const path = route.overview_path.map(point => ({
                                lat: point.lat(),
                                lng: point.lng()
                            }));
                            
                            if (path.length > 1) {
                                segments.push({
                                    path: path
                                });
                            }
                        });
                    }
                    
                    checkCompletion();
                });
            } catch (error) {
                console.error('Error processing place for directions:', error);
                completedRequests += 2;
                checkCompletion();
            }
        });
        
        // Check if all requests are complete
        function checkCompletion() {
            if (completedRequests >= totalRequests) {
                console.log(`Completed ${completedRequests} directions requests, found ${segments.length} segments`);
                
                if (segments.length > 0) {
                    resolve(segments);
                } else {
                    resolve([]);
                }
            }
        }
    });
}

// Get backup road segments using a grid of points
async function getBackupRoadSegments(position, radius, points) {
    return new Promise((resolve, reject) => {
        const segments = [];
        let completedRequests = 0;
        const totalPoints = Math.min(points.length, 8); // Use fewer points to avoid API limits
        const totalRequests = totalPoints;
        
        console.log(`Using backup method with ${totalRequests} points for radius ${radius}m`);
        
        // No points to process
        if (totalRequests === 0) {
            resolve(createFallbackSegments(position, radius));
            return;
        }
        
        // Create a visible circle to show the search radius (for debugging)
        const debugCircle = new google.maps.Circle({
            center: position,
            radius: radius,
            fillColor: '#FF000033',
            fillOpacity: 0.1,
            strokeColor: '#FF0000',
            strokeWeight: 1,
            map: map,
            zIndex: 1
        });
        
        // Remove after 10 seconds
        setTimeout(() => {
            debugCircle.setMap(null);
        }, 10000);
        
        // Process points in grid to get road segments
        for (let i = 0; i < totalPoints; i++) {
            const request = {
                origin: position,
                destination: points[i],
                travelMode: google.maps.TravelMode.DRIVING,
                provideRouteAlternatives: false
            };
            
            directionsService.route(request, (result, status) => {
                completedRequests++;
                
                if (status === google.maps.DirectionsStatus.OK) {
                    console.log(`Got directions for point ${i}`);
                    
                    // Process all routes if alternatives are provided
                    const routes = result.routes || [];
                    
                    routes.forEach(route => {
                        // Extract the path from the route
                        const path = route.overview_path.map(point => ({
                            lat: point.lat(),
                            lng: point.lng()
                        }));
                        
                        if (path.length > 1) {
                            // Draw a visible line for this route (debugging only)
                            const debugLine = new google.maps.Polyline({
                                path: path,
                                strokeColor: '#0000FF',
                                strokeOpacity: 0.7,
                                strokeWeight: 3,
                                map: map,
                                zIndex: 1
                            });
                            
                            // Remove after 5 seconds
                            setTimeout(() => {
                                debugLine.setMap(null);
                            }, 5000);
                            
                            segments.push({
                                path: path
                            });
                            
                            console.log(`Added route with ${path.length} points`);
                        }
                    });
                } else {
                    console.warn(`Directions request failed for point ${i}: ${status}`);
                }
                
                checkCompletion();
            });
        }
        
        // Check if all requests are complete
        function checkCompletion() {
            if (completedRequests >= totalRequests) {
                if (segments.length > 0) {
                    console.log(`Found ${segments.length} road segments using backup method`);
                    resolve(segments);
                } else {
                    console.log('No road segments found with backup method, creating fallback grid');
                    resolve(createFallbackSegments(position, radius));
                }
            }
        }
    });
}

// Create fallback segments if all else fails
function createFallbackSegments(position, radius) {
    console.log('⚠️ Using fallback segments for position', position, 'with radius', radius);
    const segments = [];
    
    try {
        // Create more points for a denser grid - increase to 16 points for better coverage
        const points = createPointGrid(position, radius, 16);
        
        // Add a small offset to position to avoid perfectly centered grid
        const offsetPosition = {
            lat: position.lat + (Math.random() * 0.0001 - 0.00005),
            lng: position.lng + (Math.random() * 0.0001 - 0.00005)
        };
        
        // Create segments from center to each point (radial pattern)
        points.forEach(point => {
            segments.push({
                path: [offsetPosition, point]
            });
        });
        
        // Create a more realistic grid pattern with connecting segments
        for (let i = 0; i < points.length; i++) {
            // Connect to next point (circular)
            const nextIndex = (i + 1) % points.length;
            segments.push({
                path: [points[i], points[nextIndex]]
            });
            
            // Add some diagonal cross segments for more realistic roads
            if (i % 3 === 0) { // Increase frequency of cross-segments
                const acrossIndex = (i + Math.floor(points.length / 2)) % points.length;
                segments.push({
                    path: [points[i], points[acrossIndex]]
                });
                
                // Add some curved road segments by adding intermediate points
                if (i % 6 === 0) {
                    const midPoint = {
                        lat: (points[i].lat + points[acrossIndex].lat) / 2 + (Math.random() * 0.0003 - 0.00015),
                        lng: (points[i].lng + points[acrossIndex].lng) / 2 + (Math.random() * 0.0003 - 0.00015)
                    };
                    
                    segments.push({
                        path: [points[i], midPoint, points[acrossIndex]]
                    });
                }
            }
        }
        
        // Create a circular road around the point
        const circlePoints = createCirclePoints(position, radius * 0.7, 16); // More points for smoother circle
        const circularRoad = [...circlePoints];
        circularRoad.push(circlePoints[0]); // Close the circle
        
        segments.push({
            path: circularRoad
        });
        
        // Add some random short segments to simulate smaller streets or alleys
        for (let i = 0; i < 6; i++) {
            const startPointIdx = Math.floor(Math.random() * points.length);
            const endPointIdx = (startPointIdx + 1 + Math.floor(Math.random() * 3)) % points.length;
            
            const randomOffset = {
                lat: (Math.random() * 0.0004 - 0.0002),
                lng: (Math.random() * 0.0004 - 0.0002)
            };
            
            const midPoint = {
                lat: (points[startPointIdx].lat + points[endPointIdx].lat) / 2 + randomOffset.lat,
                lng: (points[startPointIdx].lng + points[endPointIdx].lng) / 2 + randomOffset.lng
            };
            
            segments.push({
                path: [points[startPointIdx], midPoint, points[endPointIdx]]
            });
        }
        
        // Show debug visualization to confirm segments are created
        showDebugVisualization(segments, position, radius);
        
    } catch (error) {
        console.error('Error creating fallback segments:', error);
        // Add at least some basic segments if there was an error
        if (segments.length === 0) {
            // Create 4 simple segments in cardinal directions
            const cardinalOffsets = [
                {lat: radius/111000, lng: 0},              // North
                {lat: 0, lng: radius/(111000*Math.cos(position.lat*Math.PI/180))}, // East
                {lat: -radius/111000, lng: 0},             // South
                {lat: 0, lng: -radius/(111000*Math.cos(position.lat*Math.PI/180))}  // West
            ];
            
            cardinalOffsets.forEach(offset => {
                const point = {
                    lat: position.lat + offset.lat,
                    lng: position.lng + offset.lng
                };
                segments.push({
                    path: [position, point]
                });
            });
        }
    }
    
    console.log(`Created ${segments.length} fallback road segments`);
    return segments;
}

// Show debug visualization for road segments
function showDebugVisualization(segments, position, radius) {
    // Add a circle to show the area of effect - red to match the reference image
    const debugCircle = new google.maps.Circle({
        center: position,
        radius: radius,
        fillColor: '#dc3545',
        fillOpacity: 0.1,
        strokeColor: '#dc3545',
        strokeWeight: 1,
        map: map,
        zIndex: 1
    });
    
    // Add a small node at the center position
    const centerNode = new google.maps.Circle({
        center: position,
        radius: 15,
        fillColor: '#dc3545',
        fillOpacity: 0.9,
        strokeColor: '#dc3545',
        strokeWeight: 2,
        map: map,
        zIndex: 1000
    });
    roadHeatmapLayers.push(centerNode);
    
    // Remove debug circle after 10 seconds
    setTimeout(() => {
        debugCircle.setMap(null);
    }, 10000);
    
    // Add visible lines to show the segments - using red to match reference image
    segments.forEach((segment, index) => {
        const debugLine = new google.maps.Polyline({
            path: segment.path,
            strokeColor: '#dc3545',
            strokeOpacity: 1.0,
            strokeWeight: 10,
            map: map,
            zIndex: 2
        });
        
        // Remove after 5 seconds
        setTimeout(() => {
            debugLine.setMap(null);
        }, 5000 + (index * 50));
    });
    
    console.log(`Created ${segments.length} fallback segments for visualization`);
}

// Create a grid of points around a position with a certain radius
function createPointGrid(center, radius, steps = 8) {
    const points = [];
    
    try {
        // Create points in a circle (outer ring)
        for (let i = 0; i < steps; i++) {
            const angle = (i / steps) * 2 * Math.PI;
            const lat = center.lat + (radius / 111000) * Math.cos(angle); // 111000 meters is roughly 1 degree of latitude
            const lng = center.lng + (radius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
            
            points.push({
                lat: lat,
                lng: lng
            });
        }
        
        // Add an inner ring with half the radius for a denser grid if we have enough steps
        if (steps >= 8) {
            const innerRadius = radius * 0.5;
            const innerSteps = Math.floor(steps / 2);
            
            for (let i = 0; i < innerSteps; i++) {
                const angle = (i / innerSteps) * 2 * Math.PI + (Math.PI / innerSteps); // Offset to stagger
                const lat = center.lat + (innerRadius / 111000) * Math.cos(angle);
                const lng = center.lng + (innerRadius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
                
                points.push({
                    lat: lat,
                    lng: lng
                });
            }
        }
        
        // Add some slightly randomized points for more natural-looking roads
        if (steps >= 12) {
            const randomPoints = Math.min(4, Math.floor(steps / 4));
            
            for (let i = 0; i < randomPoints; i++) {
                // Random angle and distance
                const angle = Math.random() * 2 * Math.PI;
                const distance = radius * (0.3 + Math.random() * 0.6); // Between 30% and 90% of radius
                
                const lat = center.lat + (distance / 111000) * Math.cos(angle);
                const lng = center.lng + (distance / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
                
                points.push({
                    lat: lat,
                    lng: lng
                });
            }
        }
    } catch (error) {
        console.error('Error creating point grid:', error);
        
        // Fallback to a simpler grid in case of error
        if (points.length === 0) {
            // Simple cross pattern
            const offsets = [
                {lat: radius/111000, lng: 0},                                    // North
                {lat: 0, lng: radius/(111000*Math.cos(center.lat*Math.PI/180))}, // East
                {lat: -radius/111000, lng: 0},                                   // South
                {lat: 0, lng: -radius/(111000*Math.cos(center.lat*Math.PI/180))} // West
            ];
            
            offsets.forEach(offset => {
                points.push({
                    lat: center.lat + offset.lat,
                    lng: center.lng + offset.lng
                });
            });
        }
    }
    
    return points;
}

// Create points along a circle for the Roads API
function createCirclePoints(center, radius, steps = 16) {
    const points = [];
    
    try {
        // Create basic circle points
        for (let i = 0; i < steps; i++) {
            const angle = (i / steps) * 2 * Math.PI;
            
            // Add a slight randomization to make it look more like a real road
            const randomizedRadius = radius * (0.95 + Math.random() * 0.1); // +/- 5%
            
            const lat = center.lat + (randomizedRadius / 111000) * Math.cos(angle);
            const lng = center.lng + (randomizedRadius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
            
            points.push({
                lat: lat,
                lng: lng
            });
        }
        
        // For larger circles (more steps), add some irregular points to make it more realistic
        if (steps >= 12) {
            // Replace every 4th point with a slightly irregular one
            for (let i = 2; i < points.length; i += 4) {
                const randomOffset = (Math.random() * 0.1) - 0.05; // +/- 5%
                
                points[i].lat += (radius / 111000) * randomOffset;
                points[i].lng += (radius / (111000 * Math.cos(center.lat * Math.PI / 180))) * randomOffset;
            }
        }
    } catch (error) {
        console.error('Error creating circle points:', error);
        
        // Fallback to a simpler circle if error
        if (points.length === 0) {
            for (let i = 0; i < Math.max(8, steps); i++) {
                const angle = (i / Math.max(8, steps)) * 2 * Math.PI;
                const lat = center.lat + (radius / 111000) * Math.cos(angle);
                const lng = center.lng + (radius / (111000 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
                
                points.push({
                    lat: lat,
                    lng: lng
                });
            }
        }
    }
    
    return points;
}

// Determine report impact (radius, color, priority)
// Determine report impact (radius, color, priority) - Updated to match exact specifications
function getReportImpact(report) {
    // Default values
    let radius = 50; // meters
    let color = '#28a745'; // green
    let priority = 100;
    
    // First check for emergency override conditions
    let isEmergency = false;
    
    // Check severity for emergency
    if (report.severity === 'emergency') {
        isEmergency = true;
    }
    
    // Check for emergency keywords in description
    if (report.description) {
        const emergencyKeywords = [
            'emergency', 'urgent', 'danger', 'attack', 'weapon', 'gun', 'knife',
            'injured', 'blood', 'scream', 'help', 'police', 'fire', 'ambulance',
            'assault', 'threat', 'life', 'threatened', 'unsafe', 'immediate'
        ];
        
        const description = report.description.toLowerCase();
        const hasEmergencyKeyword = emergencyKeywords.some(keyword => description.includes(keyword));
        
        if (hasEmergencyKeyword) {
            isEmergency = true;
        }
    }
    
    // Emergency override - highest priority
    if (isEmergency) {
        radius = 125; // 125m radius
        color = '#dc3545'; // Red
        priority = 500; // Highest priority
        console.log(`Emergency detected for report ${report.id}: radius=${radius}m, color=${color}, priority=${priority}`);
        return { radius, color, priority };
    }
    
    // Check report type for specific categorization
    switch (report.type) {
        case 'assault':
        case 'crime':
        case 'harassment':
            radius = 75; // 75m radius
            color = '#ff6b35'; // Orange
            priority = 300;
            break;
        case 'suspicious':
            radius = 87; // 87m radius  
            color = '#ffd700'; // Yellow
            priority = 200;
            break;
        case 'lighting':
            radius = 65; // 65m radius
            color = '#ffd700'; // Yellow
            priority = 200;
            break;
        case 'road':
        case 'hazard':
        case 'vandalism':
            radius = 37; // 37m radius
            color = '#28a745'; // Green
            priority = 100;
            break;
        case 'theft':
            radius = 75; // 75m radius (harassment/crime category)
            color = '#ff6b35'; // Orange
            priority = 300;
            break;
        case 'unsafe':
            radius = 87; // Treat as suspicious activity
            color = '#ffd700'; // Yellow
            priority = 200;
            break;
        case 'safety':
            radius = 37; // Minor issue
            color = '#28a745'; // Green
            priority = 100;
            break;
        default:
            radius = 50;
            color = '#ffd700'; // Yellow for unknown types
            priority = 200;
    }
    
    // Apply severity overrides (but not for emergency which is already handled)
    if (report.severity === 'high') {
        // Increase radius by 20% and ensure at least orange color
        radius = Math.round(radius * 1.2);
        if (priority < 300) {
            color = '#ff6b35'; // Orange
            priority = 300;
        }
    } else if (report.severity === 'medium') {
        // Ensure at least medium priority
        if (priority < 200) {
            priority = 200;
        }
    } else if (report.severity === 'low') {
        // Reduce to low priority unless already emergency
        if (priority > 100) {
            priority = Math.max(100, priority - 50);
        }
    }
    
    console.log(`Report impact: type=${report.type}, severity=${report.severity}, radius=${radius}m, color=${color}, priority=${priority}`);
    return { radius, color, priority };
}

// Show location info panel with risk assessment
function showLocationInfo(latLng) {
    const panel = document.getElementById('locationInfoPanel');
    if (!panel) return;
    
    // Get position
    const position = {
        lat: latLng.lat(),
        lng: latLng.lng()
    };
    
    // Calculate risk score for this location
    const risk = calculateAreaRiskScore(position);
    
    // Get address using reverse geocoding
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: latLng }, function(results, status) {
        let address = 'Unknown location';
        if (status === 'OK' && results && results.length > 0) {
            address = results[0].formatted_address;
        }
        
        // Get risk color
        let riskColor = '#28a745'; // green for low
        let riskIcon = 'check-circle';
        
        if (risk.level === 'emergency') {
            riskColor = '#dc3545'; // red
            riskIcon = 'exclamation-triangle';
        } else if (risk.level === 'high') {
            riskColor = '#dc3545'; // red
            riskIcon = 'exclamation-circle';
        } else if (risk.level === 'medium') {
            riskColor = '#ffc107'; // yellow
            riskIcon = 'exclamation';
        }
        
        // Create info content
        panel.innerHTML = `
            <div class="location-info-header">
                <h3>Location Safety Info</h3>
                <button onclick="hideLocationInfo()" class="close-btn">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="location-info-content">
                <p class="location-address">${address}</p>
                <div class="safety-score" style="color: ${riskColor}">
                    <i class="fas fa-${riskIcon}"></i>
                    <span>${risk.level.toUpperCase()} RISK</span>
                </div>
                <div class="safety-details">
                    <p>Safety Score: ${100 - (risk.score * 5)}%</p>
                    <p>Based on ${allReports.length} reports in the area</p>
                </div>
                <div class="location-actions">
                    <button onclick="getDirectionsToReport({lat: ${position.lat}, lng: ${position.lng}})" class="btn-directions">
                        <i class="fas fa-directions"></i> Directions
                    </button>
                    <button onclick="createReportAtLocation({lat: ${position.lat}, lng: ${position.lng}})" class="btn-report">
                        <i class="fas fa-exclamation-triangle"></i> Report Issue
                    </button>
                </div>
            </div>
        `;
        
        // Show the panel
        panel.classList.add('visible');
    });
}

// Hide location info panel
function hideLocationInfo() {
    const panel = document.getElementById('locationInfoPanel');
    if (panel) {
        panel.classList.remove('visible');
    }
}

// Create a new report at a specific location
function createReportAtLocation(location) {
    // Store location in localStorage for the report page
    localStorage.setItem('reportLocation', JSON.stringify(location));
    
    // Navigate to report page
    window.location.href = 'report.html';
}

// Calculate area risk score based on reports in area
function calculateAreaRiskScore(position, radius = 500) {
    let riskScore = 0;
    let emergencyDetected = false;
    
    allReports.forEach(report => {
        try {
            // Get report position
            let reportPos;
            if (report.location) {
                if (report.location.latitude !== undefined && report.location.longitude !== undefined) {
                    reportPos = {
                        lat: report.location.latitude,
                        lng: report.location.longitude
                    };
                } else if (report.location.lat !== undefined && report.location.lng !== undefined) {
                    reportPos = {
                        lat: report.location.lat,
                        lng: report.location.lng
                    };
                }
            }
            
            if (!reportPos || !reportPos.lat || !reportPos.lng) {
                return;
            }
            
            // Calculate distance between points
            const distance = google.maps.geometry.spherical.computeDistanceBetween(
                new google.maps.LatLng(position.lat, position.lng),
                new google.maps.LatLng(reportPos.lat, reportPos.lng)
            );
            
            // If report is within radius
            if (distance <= radius) {
                // Add points based on severity
                if (report.severity === 'low') {
                    riskScore += 1;
                } else if (report.severity === 'medium') {
                    riskScore += 2;
                } else if (report.severity === 'high') {
                    riskScore += 4;
                } else if (report.severity === 'emergency') {
                    emergencyDetected = true;
                    riskScore += 10;
                }
                
                // Add points based on report type
                if (report.type === 'crime' || report.type === 'harassment') {
                    riskScore += 2;
                }
            }
        } catch (error) {
            console.error('Error calculating risk for report:', error);
        }
    });
    
    // Determine risk level
    let riskLevel = 'low';
    if (emergencyDetected) {
        riskLevel = 'emergency';
    } else if (riskScore >= 12) {
        riskLevel = 'high';
    } else if (riskScore >= 6) {
        riskLevel = 'medium';
    }
    
    return { score: riskScore, level: riskLevel };
}

// UI functions for the header controls
function refreshIncidents() {
    refreshReports(true);
    // Also refresh heatmap if active
    if (isRoadHeatmapVisible) {
        setTimeout(() => {
            generateRoadHeatmap();
        }, 1000);
    }
}

function toggleSearch() {
    const searchBox = document.getElementById('searchBox');
    if (searchBox) {
        searchBox.classList.toggle('visible');
        if (searchBox.classList.contains('visible')) {
            document.getElementById('searchInput').focus();
        }
    }
}

function recenterMap() {
    if (currentPosition) {
        map.setCenter(currentPosition);
        map.setZoom(15);
    } else {
        showError('Your location is not available');
    }
}

function toggleSearch() {
    const searchBox = document.getElementById('searchBox');
    if (searchBox) {
        searchBox.classList.toggle('visible');
        if (searchBox.classList.contains('visible')) {
            document.getElementById('searchInput').focus();
        }
    }
}

function signOut() {
    if (firebase.auth) {
        firebase.auth().signOut()
            .then(() => {
                window.location.href = 'index.html';
            })
            .catch((error) => {
                console.error('Sign out error:', error);
                showError('Error signing out. Please try again.');
            });
    } else {
        window.location.href = 'index.html';
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('Map script loaded');
    
    // Setup map controls once the Google Maps API is loaded
    if (typeof google !== 'undefined') {
        setupMapControls();
        setupReportFilters();
        
        // Set up road heatmap toggle button
        const roadHeatmapBtn = document.getElementById('roadHeatmapButton');
        if (roadHeatmapBtn) {
            roadHeatmapBtn.addEventListener('click', toggleRoadHeatmap);
        }
        
        // Set up header toggle button as well
        const heatmapToggle = document.getElementById('heatmapToggle');
        if (heatmapToggle) {
            heatmapToggle.addEventListener('click', toggleRoadHeatmap);
        }
        
        // Set up search form
        const searchForm = document.getElementById('searchForm');
        if (searchForm) {
            searchForm.addEventListener('submit', function(e) {
                e.preventDefault();
                const searchInput = document.getElementById('searchInput');
                if (searchInput && searchInput.value.trim() !== '') {
                    searchLocation(searchInput.value.trim());
                }
            });
        }
    }
    
    // Force a refresh of incidents when the page is loaded
    setTimeout(() => {
        refreshIncidents();
    }, 1000);
});

// Search for a location on the map
function searchLocation(query) {
    if (!query || typeof google === 'undefined') return;
    
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ address: query }, function(results, status) {
        if (status === 'OK' && results && results.length > 0) {
            const location = results[0].geometry.location;
            map.setCenter(location);
            map.setZoom(15);
            
            // Create a temporary marker
            const marker = new google.maps.Marker({
                position: location,
                map: map,
                title: results[0].formatted_address,
                animation: google.maps.Animation.DROP
            });
            
            // Remove marker after 10 seconds
            setTimeout(() => {
                marker.setMap(null);
            }, 10000);
            
            // Hide search box
            const searchBox = document.getElementById('searchBox');
            if (searchBox) {
                searchBox.classList.remove('visible');
            }
            
            // Show success message
            showMessage(`Location found: ${results[0].formatted_address}`);
        } else {
            showError('Location not found. Please try a different search term.');
        }
    });
}

// Create demo road visualization when no real reports are available
function createDemoRoadVisualization() {
    console.log('🎯 Creating demo road visualization for testing...');
    
    // Also show on screen for debugging
    showMessage('🎯 CREATING DEMO COLORED ROADS - Check console for details');
    
    try {
        // Get map center as demo location
        const center = map.getCenter();
        const demoLocation = {
            lat: center.lat(),
            lng: center.lng()
        };
        
        console.log(`Demo location: ${demoLocation.lat.toFixed(6)}, ${demoLocation.lng.toFixed(6)}`);
        
        // Create demo incidents with different types
        const demoIncidents = [
            {
                position: demoLocation,
                type: 'Emergency',
                color: '#dc3545',
                radius: 125,
                priority: 4
            },
            {
                position: {
                    lat: demoLocation.lat + 0.001,
                    lng: demoLocation.lng + 0.001
                },
                type: 'Crime/Harassment',
                color: '#ff6b35',
                radius: 75,
                priority: 3
            },
            {
                position: {
                    lat: demoLocation.lat - 0.001,
                    lng: demoLocation.lng + 0.0005
                },
                type: 'Suspicious Activity',
                color: '#ffd700',
                radius: 65,
                priority: 2
            },
            {
                position: {
                    lat: demoLocation.lat + 0.0005,
                    lng: demoLocation.lng - 0.001
                },
                type: 'Road Hazard',
                color: '#28a745',
                radius: 37,
                priority: 1
            }
        ];
        
        console.log(`Creating ${demoIncidents.length} demo colored road areas...`);
        
        // Create colored roads for each demo incident
        demoIncidents.forEach((incident, index) => {
            console.log(`Creating demo road ${index + 1}: ${incident.type} at ${incident.position.lat.toFixed(4)},${incident.position.lng.toFixed(4)}`);
            
            // Create star pattern of roads around the incident
            for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * 2 * Math.PI;
                const radiusMeters = incident.radius * 0.7; // 70% of impact radius
                
                // Calculate end point
                const endLat = incident.position.lat + (radiusMeters / 111000) * Math.cos(angle);
                const endLng = incident.position.lng + (radiusMeters / (111000 * Math.cos(incident.position.lat * Math.PI / 180))) * Math.sin(angle);
                
                // Create the road line
                const roadPath = [
                    incident.position,
                    { lat: endLat, lng: endLng }
                ];
                
                // Draw thick visible road
                const roadLine = new google.maps.Polyline({
                    path: roadPath,
                    strokeColor: incident.color,
                    strokeOpacity: 0.9,
                    strokeWeight: 14,
                    map: map,
                    zIndex: incident.priority + 10
                });
                roadHeatmapLayers.push(roadLine);
                
                // Add glow effect
                const glowLine = new google.maps.Polyline({
                    path: roadPath,
                    strokeColor: incident.color,
                    strokeOpacity: 0.3,
                    strokeWeight: 20,
                    map: map,
                    zIndex: incident.priority + 5
                });
                roadHeatmapLayers.push(glowLine);
            }
            
            // Add connecting circle roads
            const circlePoints = [];
            for (let i = 0; i <= 32; i++) {
                const angle = (i / 32) * 2 * Math.PI;
                const circleRadius = incident.radius * 0.5;
                const circleLat = incident.position.lat + (circleRadius / 111000) * Math.cos(angle);
                const circleLng = incident.position.lng + (circleRadius / (111000 * Math.cos(incident.position.lat * Math.PI / 180))) * Math.sin(angle);
                circlePoints.push({ lat: circleLat, lng: circleLng });
            }
            
            // Draw circle road
            const circleRoad = new google.maps.Polyline({
                path: circlePoints,
                strokeColor: incident.color,
                strokeOpacity: 0.8,
                strokeWeight: 10,
                map: map,
                zIndex: incident.priority + 8
            });
            roadHeatmapLayers.push(circleRoad);
        });
        
        console.log(`✅ Created demo visualization with ${roadHeatmapLayers.length} road segments`);
        
        // Show the legend
        const legend = document.getElementById('safetyLegend');
        if (legend) {
            legend.classList.add('visible');
        }
        
        // Success message
        showMessage(`Demo road visualization created with ${demoIncidents.length} colored areas`);
        
    } catch (error) {
        console.error('❌ Error creating demo road visualization:', error);
        showError('Failed to create demo road visualization');
    }
}