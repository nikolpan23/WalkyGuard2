<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

// Handle preflight OPTIONS requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

try {
    // Create uploads directory if it doesn't exist
    $uploadDir = '../../uploads/evidence/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    if (!isset($_FILES['file']) && !isset($_FILES['evidence'])) {
        throw new Exception('No file uploaded');
    }

    // Check both possible form field names
    $file = isset($_FILES['file']) ? $_FILES['file'] : $_FILES['evidence'];
    
    // Validate file
    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new Exception('Upload failed with error code: ' . $file['error']);
    }

    // Get file info
    $fileName = $file['name'];
    $fileSize = $file['size'];
    $fileTmp = $file['tmp_name'];
    $fileType = $file['type'];
    
    // Validate file types
    $allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    $allowedVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/avi'];
    $allowedTypes = array_merge($allowedImageTypes, $allowedVideoTypes);
    
    if (!in_array($fileType, $allowedTypes)) {
        throw new Exception('Invalid file type. Only images and videos are allowed.');
    }
    
    // Validate file size (50MB max for videos, 10MB max for images)
    $maxSize = in_array($fileType, $allowedVideoTypes) ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if ($fileSize > $maxSize) {
        $sizeLimit = in_array($fileType, $allowedVideoTypes) ? '50MB' : '10MB';
        throw new Exception("File too large. Maximum size is {$sizeLimit}.");
    }
    
    // Generate unique filename
    $fileExtension = pathinfo($fileName, PATHINFO_EXTENSION);
    $uniqueFileName = uniqid('evidence_', true) . '.' . $fileExtension;
    $uploadPath = $uploadDir . $uniqueFileName;
    
    // Move uploaded file
    if (!move_uploaded_file($fileTmp, $uploadPath)) {
        throw new Exception('Failed to save uploaded file');
    }
    
    // Generate URL to the file
    $serverUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? "https" : "http") . "://$_SERVER[HTTP_HOST]";
    $requestPath = dirname($_SERVER['REQUEST_URI']);
    $baseUrl = $serverUrl . substr($requestPath, 0, strpos($requestPath, '/api'));
    $fileUrl = $baseUrl . '/uploads/evidence/' . $uniqueFileName;
    
    // Return success response with full URL
    echo json_encode([
        'success' => true,
        'message' => 'File uploaded successfully',
        'downloadURL' => $fileUrl,
        'url' => $fileUrl,
        'filename' => $uniqueFileName,
        'original_name' => $fileName,
        'file_type' => $fileType,
        'file_size' => $fileSize,
        'path' => 'uploads/evidence/' . $uniqueFileName
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>
