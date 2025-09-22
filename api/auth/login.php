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
$password = isset($input['password']) ? $input['password'] : '';

// Validation
if (empty($email) || empty($password)) {
    sendError('Email and password are required');
}

if (!validateEmail($email)) {
    sendError('Invalid email format');
}

// For demo purposes, we'll simulate a successful login
// In a real application, you would check against the database
if ($email === 'demo@walkyguard.com' && $password === 'demo123') {
    $user = [
        'id' => 1,
        'name' => 'Demo User',
        'email' => $email
    ];
    
    $token = generateJWT([
        'user_id' => $user['id'],
        'email' => $user['email'],
        'exp' => time() + (7 * 24 * 60 * 60) // 7 days
    ]);
    
    sendResponse([
        'success' => true,
        'token' => $token,
        'user' => $user
    ]);
} else {
    // Try to connect to database and verify credentials
    $pdo = getDBConnection();
    
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT id, name, email, password FROM users WHERE email = ?");
            $stmt->execute([$email]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($user && verifyPassword($password, $user['password'])) {
                $token = generateJWT([
                    'user_id' => $user['id'],
                    'email' => $user['email'],
                    'exp' => time() + (7 * 24 * 60 * 60)
                ]);
                
                sendResponse([
                    'success' => true,
                    'token' => $token,
                    'user' => [
                        'id' => $user['id'],
                        'name' => $user['name'],
                        'email' => $user['email']
                    ]
                ]);
            } else {
                sendError('Invalid email or password', 401);
            }
        } catch (PDOException $e) {
            error_log("Login error: " . $e->getMessage());
            sendError('Login failed. Please try again.', 500);
        }
    } else {
        // Database connection failed, use demo login
        sendError('Invalid email or password', 401);
    }
}
?>
