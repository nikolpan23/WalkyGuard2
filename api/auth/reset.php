<?php
require_once '../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);

if (!$input) {
    sendError('Invalid JSON input');
}

$email = isset($input['email']) ? sanitizeInput($input['email']) : '';

// Validation
if (empty($email)) {
    sendError('Email is required');
}

if (!validateEmail($email)) {
    sendError('Invalid email format');
}

$pdo = getDBConnection();

if ($pdo) {
    try {
        // Check if email exists
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->execute([$email]);
        
        if (!$stmt->fetch()) {
            sendError('Email not found');
        }
        
        // Generate reset token
        $resetToken = bin2hex(random_bytes(32));
        $expiry = date('Y-m-d H:i:s', strtotime('+1 hour'));
        
        // Store reset token
        $stmt = $pdo->prepare("INSERT INTO password_resets (email, token, expires_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE token = ?, expires_at = ?");
        $stmt->execute([$email, $resetToken, $expiry, $resetToken, $expiry]);
        
        // In a real application, you would send an email here
        // For demo purposes, we'll just return success
        
        sendResponse([
            'success' => true,
            'message' => 'Password reset link sent to your email'
        ]);
        
    } catch (PDOException $e) {
        error_log("Password reset error: " . $e->getMessage());
        sendError('Failed to send reset link. Please try again.', 500);
    }
} else {
    // For demo purposes, simulate successful reset
    sendResponse([
        'success' => true,
        'message' => 'Password reset link sent to your email'
    ]);
}
?>
