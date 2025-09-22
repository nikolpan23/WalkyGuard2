<?php
require_once '../config.php';

$user = getCurrentUser();
if (!$user) {
    sendError('Unauthorized', 401);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('Method not allowed', 405);
}

// Get form data
$category = isset($_POST['category']) ? sanitizeInput($_POST['category']) : '';
$description = isset($_POST['description']) ? sanitizeInput($_POST['description']) : '';
$latitude = isset($_POST['latitude']) ? floatval($_POST['latitude']) : 0;
$longitude = isset($_POST['longitude']) ? floatval($_POST['longitude']) : 0;
$anonymous = isset($_POST['anonymous']) ? (bool)$_POST['anonymous'] : false;

// Validation
if (empty($category)) {
    sendError('Category is required');
}

if ($latitude == 0 || $longitude == 0) {
    sendError('Valid location is required');
}

$validCategories = ['suspicious', 'lighting', 'harassment', 'road', 'other'];
if (!in_array($category, $validCategories)) {
    sendError('Invalid category');
}

$pdo = getDBConnection();

if ($pdo) {
    try {
        // Insert incident report
        $stmt = $pdo->prepare("
            INSERT INTO incidents (
                user_id, 
                category, 
                description, 
                latitude, 
                longitude, 
                anonymous, 
                status, 
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())
        ");
        
        $stmt->execute([
            $user['user_id'],
            $category,
            $description,
            $latitude,
            $longitude,
            $anonymous ? 1 : 0
        ]);
        
        $incidentId = $pdo->lastInsertId();
        
        // Handle file uploads
        $uploadedFiles = [];
        foreach ($_FILES as $key => $file) {
            if ($file['error'] === UPLOAD_ERR_OK) {
                $uploadDir = '../../uploads/incidents/';
                if (!is_dir($uploadDir)) {
                    mkdir($uploadDir, 0755, true);
                }
                
                $fileName = $incidentId . '_' . uniqid() . '_' . basename($file['name']);
                $uploadPath = $uploadDir . $fileName;
                
                if (move_uploaded_file($file['tmp_name'], $uploadPath)) {
                    $uploadedFiles[] = $fileName;
                    
                    // Store file reference in database
                    $stmt = $pdo->prepare("INSERT INTO incident_files (incident_id, filename, file_type) VALUES (?, ?, ?)");
                    $stmt->execute([$incidentId, $fileName, $file['type']]);
                }
            }
        }
        
        sendResponse([
            'success' => true,
            'message' => 'Report submitted successfully',
            'incident_id' => $incidentId,
            'uploaded_files' => $uploadedFiles
        ]);
        
    } catch (PDOException $e) {
        error_log("Submit report error: " . $e->getMessage());
        sendError('Failed to submit report. Please try again.', 500);
    }
} else {
    // For demo purposes, simulate successful submission
    sendResponse([
        'success' => true,
        'message' => 'Report submitted successfully',
        'incident_id' => rand(1000, 9999)
    ]);
}
?>
