<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config.php';

// Check if user is authenticated
$headers = getallheaders();
$authHeader = isset($headers['Authorization']) ? $headers['Authorization'] : '';

if (empty($authHeader) || !preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
    http_response_code(401);
    echo json_encode(['error' => 'Authentication required']);
    exit;
}

$token = $matches[1];

try {
    // In a real app, you would verify the JWT token here
    // For demo purposes, we'll simulate getting user settings
    
    $userId = 'demo_user'; // Extract from JWT in real app
    
    // Default settings structure
    $defaultSettings = [
        'liveTracking' => true,
        'anonymousReporting' => false,
        'dataSharing' => true,
        'safetyAlerts' => true,
        'sosVibration' => true,
        'friendRequests' => true,
        'showAllIncidents' => true,
        'autoCenterMap' => true,
        'mapTheme' => 'standard',
        'darkMode' => false,
        'appLanguage' => 'en',
        'sosCountdown' => 5,
        'autoCallEmergency' => false,
        'shareLocationSOS' => true,
        'appLock' => false,
        'biometricAuth' => false
    ];
    
    // In a real app, you would fetch from database
    // For demo, we'll check if there are saved settings in a file
    $settingsFile = "../../data/user_settings_{$userId}.json";
    
    if (file_exists($settingsFile)) {
        $savedSettings = json_decode(file_get_contents($settingsFile), true);
        $settings = array_merge($defaultSettings, $savedSettings);
    } else {
        $settings = $defaultSettings;
    }
    
    echo json_encode([
        'success' => true,
        'settings' => $settings
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to retrieve settings'
    ]);
}
?>
