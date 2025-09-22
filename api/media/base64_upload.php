<?php
/**
 * Base64 Fallback Upload Handler
 * Accepts base64 encoded file data to bypass CORS issues
 */

// Set headers to allow CORS
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Only allow POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit();
}

try {
    // Get POST data
    $fileData = isset($_POST['file_data']) ? $_POST['file_data'] : null;
    $fileName = isset($_POST['file_name']) ? $_POST['file_name'] : 'evidence_' . uniqid() . '.jpg';
    $contentType = isset($_POST['content_type']) ? $_POST['content_type'] : 'image/jpeg';
    
    if (!$fileData) {
        throw new Exception('No file data provided');
    }
    
    // Create uploads directory if it doesn't exist
    $uploadDir = '../../uploads/evidence/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }
    
    // Generate unique filename if one wasn't provided
    if (!$fileName || $fileName === 'undefined') {
        $extension = '.jpg';
        
        // Try to determine extension from content type
        if ($contentType) {
            if (strpos($contentType, 'png') !== false) $extension = '.png';
            else if (strpos($contentType, 'jpeg') !== false || strpos($contentType, 'jpg') !== false) $extension = '.jpg';
            else if (strpos($contentType, 'gif') !== false) $extension = '.gif';
            else if (strpos($contentType, 'webp') !== false) $extension = '.webp';
            else if (strpos($contentType, 'mp4') !== false) $extension = '.mp4';
            else if (strpos($contentType, 'webm') !== false) $extension = '.webm';
            else if (strpos($contentType, 'quicktime') !== false) $extension = '.mov';
            else if (strpos($contentType, 'avi') !== false) $extension = '.avi';
        }
        
        $fileName = 'evidence_' . uniqid() . $extension;
    }
    
    // Complete file path
    $filePath = $uploadDir . $fileName;
    
    // Decode and save the file
    $decodedData = base64_decode($fileData);
    if ($decodedData === false) {
        throw new Exception('Invalid base64 data');
    }
    
    // Write to file
    if (file_put_contents($filePath, $decodedData) === false) {
        throw new Exception('Failed to write file to disk');
    }
    
    // Get file size
    $fileSize = filesize($filePath);
    
    // Generate URL to the file
    $serverUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? "https" : "http") . "://$_SERVER[HTTP_HOST]";
    $relativePath = str_replace($_SERVER['DOCUMENT_ROOT'], '', realpath($uploadDir));
    $fileUrl = $serverUrl . str_replace('\\', '/', $relativePath) . '/' . $fileName;
    
    // If we couldn't determine the URL correctly, use a relative path
    if (!filter_var($fileUrl, FILTER_VALIDATE_URL)) {
        $fileUrl = '/uploads/evidence/' . $fileName;
    }
    
    // Return success response
    echo json_encode([
        'success' => true,
        'message' => 'File uploaded successfully via base64',
        'downloadURL' => $fileUrl,
        'url' => $fileUrl,
        'path' => 'uploads/evidence/' . $fileName,
        'name' => $fileName,
        'size' => $fileSize,
        'type' => $contentType
    ]);
    
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>