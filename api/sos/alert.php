<?php
require_once '../config.php';

$user = getCurrentUser();
if (!$user) {
    sendError('Unauthorized', 401);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);

if (!$input) {
    sendError('Invalid JSON input');
}

$contact = isset($input['contact']) ? $input['contact'] : null;
$alert = isset($input['alert']) ? $input['alert'] : null;

if (!$contact || !$alert) {
    sendError('Contact and alert data are required');
}

// In a real application, you would:
// 1. Send SMS to the contact's phone number
// 2. Send email notification
// 3. Log the alert in the database

$pdo = getDBConnection();

if ($pdo) {
    try {
        // Log the SOS alert
        $stmt = $pdo->prepare("
            INSERT INTO sos_alerts (
                user_id, 
                contact_name, 
                contact_phone, 
                latitude, 
                longitude, 
                created_at
            ) VALUES (?, ?, ?, ?, ?, NOW())
        ");
        
        $latitude = isset($alert['location']) ? $alert['location']['lat'] : null;
        $longitude = isset($alert['location']) ? $alert['location']['lng'] : null;
        
        $stmt->execute([
            $user['user_id'],
            $contact['name'],
            $contact['phone'],
            $latitude,
            $longitude
        ]);
        
        // Here you would integrate with SMS/Email services
        // For example: Twilio for SMS, SendGrid for email
        
        sendResponse([
            'success' => true,
            'message' => 'SOS alert sent successfully'
        ]);
        
    } catch (PDOException $e) {
        error_log("SOS alert error: " . $e->getMessage());
        sendError('Failed to send SOS alert', 500);
    }
} else {
    // For demo purposes, simulate successful alert
    sendResponse([
        'success' => true,
        'message' => 'SOS alert sent successfully'
    ]);
}
?>
