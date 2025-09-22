<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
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
    // Get JSON input
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || !isset($input['settings'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Settings data required']);
        exit;
    }
    
    $userId = 'demo_user'; // Extract from JWT in real app
    $settings = $input['settings'];
    
    // Validate settings structure
    $allowedSettings = [
        'liveTracking', 'anonymousReporting', 'dataSharing', 'safetyAlerts',
        'sosVibration', 'friendRequests', 'showAllIncidents', 'autoCenterMap',
        'mapTheme', 'darkMode', 'appLanguage', 'sosCountdown', 'autoCallEmergency',
        'shareLocationSOS', 'appLock', 'biometricAuth'
    ];
    
    $validatedSettings = [];
    foreach ($allowedSettings as $setting) {
        if (isset($settings[$setting])) {
            $validatedSettings[$setting] = $settings[$setting];
        }
    }
    
    // In a real app, you would save to database
    // For demo, we'll save to a file
    $dataDir = "../../data";
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0755, true);
    }
    
    $settingsFile = "{$dataDir}/user_settings_{$userId}.json";
    file_put_contents($settingsFile, json_encode($validatedSettings, JSON_PRETTY_PRINT));
    
    // Log the settings change
    $logFile = "{$dataDir}/settings_log.txt";
    $logEntry = date('Y-m-d H:i:s') . " - User {$userId} updated settings\n";
    file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
    
    echo json_encode([
        'success' => true,
        'message' => 'Settings saved successfully',
        'timestamp' => time()
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to save settings'
    ]);
}
?>
