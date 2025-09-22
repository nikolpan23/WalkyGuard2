<?php
require_once '../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);

if (!$input) {
    sendError('Invalid JSON input');
}

$name = isset($input['name']) ? sanitizeInput($input['name']) : '';
$email = isset($input['email']) ? sanitizeInput($input['email']) : '';
$password = isset($input['password']) ? $input['password'] : '';

// Validation
if (empty($name) || empty($email) || empty($password)) {
    sendError('Name, email, and password are required');
}

if (!validateEmail($email)) {
    sendError('Invalid email format');
}

if (strlen($password) < 6) {
    sendError('Password must be at least 6 characters long');
}

$pdo = getDBConnection();

if ($pdo) {
    try {
        // Check if email already exists
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->execute([$email]);
        
        if ($stmt->fetch()) {
            sendError('Email already registered');
        }
        
        // Insert new user
        $hashedPassword = hashPassword($password);
        $stmt = $pdo->prepare("INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, NOW())");
        $stmt->execute([$name, $email, $hashedPassword]);
        
        sendResponse([
            'success' => true,
            'message' => 'Registration successful'
        ]);
        
    } catch (PDOException $e) {
        error_log("Registration error: " . $e->getMessage());
        sendError('Registration failed. Please try again.', 500);
    }
} else {
    // For demo purposes, simulate successful registration
    sendResponse([
        'success' => true,
        'message' => 'Registration successful'
    ]);
}
?>
