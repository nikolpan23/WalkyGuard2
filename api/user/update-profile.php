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
    
    if (!$input || !isset($input['name']) || !isset($input['email'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Name and email are required']);
        exit;
    }
    
    $userId = 'demo_user'; // Extract from JWT in real app
    $name = trim($input['name']);
    $email = trim($input['email']);
    $phone = isset($input['phone']) ? trim($input['phone']) : '';
    $emergencyContact = isset($input['emergencyContact']) ? trim($input['emergencyContact']) : '';
    
    // Validate input
    if (empty($name)) {
        http_response_code(400);
        echo json_encode(['error' => 'Name cannot be empty']);
        exit;
    }
    
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid email address']);
        exit;
    }
    
    $profileData = [
        'name' => $name,
        'email' => $email,
        'phone' => $phone,
        'emergencyContact' => $emergencyContact,
        'updatedAt' => date('Y-m-d H:i:s')
    ];
    
    // In a real app, you would save to database
    // For demo, we'll save to a file
    $dataDir = "../../data";
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0755, true);
    }
    
    $profileFile = "{$dataDir}/user_profile_{$userId}.json";
    file_put_contents($profileFile, json_encode($profileData, JSON_PRETTY_PRINT));
    
    // Log the profile change
    $logFile = "{$dataDir}/profile_log.txt";
    $logEntry = date('Y-m-d H:i:s') . " - User {$userId} updated profile\n";
    file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
    
    echo json_encode([
        'success' => true,
        'message' => 'Profile updated successfully',
        'profile' => $profileData
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to update profile'
    ]);
}
?>
