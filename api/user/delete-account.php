<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: DELETE, OPTIONS');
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
    $userId = 'demo_user'; // Extract from JWT in real app
    
    // In a real app, you would:
    // 1. Delete all user data from the database
    // 2. Delete user files and media
    // 3. Remove from all related tables
    // 4. Log the deletion for compliance
    
    // For demo purposes, we'll delete the demo files
    $dataDir = "../../data";
    $userFiles = [
        "{$dataDir}/user_profile_{$userId}.json",
        "{$dataDir}/user_settings_{$userId}.json"
    ];
    
    foreach ($userFiles as $file) {
        if (file_exists($file)) {
            unlink($file);
        }
    }
    
    // Log the account deletion
    $logFile = "{$dataDir}/deletion_log.txt";
    $logEntry = date('Y-m-d H:i:s') . " - User {$userId} deleted account\n";
    file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
    
    echo json_encode([
        'success' => true,
        'message' => 'Account deleted successfully'
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to delete account'
    ]);
}
?>
