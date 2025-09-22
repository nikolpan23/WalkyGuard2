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
    
    if (!$input || !isset($input['currentPassword']) || !isset($input['newPassword'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Current password and new password are required']);
        exit;
    }
    
    $userId = 'demo_user'; // Extract from JWT in real app
    $currentPassword = $input['currentPassword'];
    $newPassword = $input['newPassword'];
    
    // Validate new password
    if (strlen($newPassword) < 6) {
        http_response_code(400);
        echo json_encode(['error' => 'New password must be at least 6 characters long']);
        exit;
    }
    
    // In a real app, you would:
    // 1. Verify the current password against the database
    // 2. Hash the new password
    // 3. Update the password in the database
    
    // For demo purposes, we'll simulate success
    $dataDir = "../../data";
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0755, true);
    }
    
    // Log the password change
    $logFile = "{$dataDir}/security_log.txt";
    $logEntry = date('Y-m-d H:i:s') . " - User {$userId} changed password\n";
    file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
    
    echo json_encode([
        'success' => true,
        'message' => 'Password updated successfully'
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to update password'
    ]);
}
?>
