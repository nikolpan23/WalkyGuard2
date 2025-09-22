<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

try {
    // Get the uploads directory
    $uploadsDir = '../../uploads/evidence/';
    $baseUrl = 'http://' . $_SERVER['HTTP_HOST'] . dirname(dirname($_SERVER['PHP_SELF'])) . '/uploads/evidence/';
    
    // Check if directory exists
    if (!is_dir($uploadsDir)) {
        throw new Exception('Uploads directory not found: ' . $uploadsDir);
    }
    
    // Get all files from uploads directory
    $files = [];
    $allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'];
    
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($uploadsDir));
    
    foreach ($iterator as $file) {
        if ($file->isFile()) {
            $extension = strtolower(pathinfo($file->getFilename(), PATHINFO_EXTENSION));
            
            if (in_array($extension, $allowedExtensions)) {
                $relativePath = str_replace($uploadsDir, '', $file->getPathname());
                $fileUrl = $baseUrl . urlencode($file->getFilename());
                
                // Determine content type
                $contentType = '';
                if (in_array($extension, ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'])) {
                    $contentType = 'image/' . ($extension === 'jpg' ? 'jpeg' : $extension);
                } elseif (in_array($extension, ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'])) {
                    $contentType = 'video/' . $extension;
                }
                
                $files[] = [
                    'name' => $file->getFilename(),
                    'path' => $relativePath,
                    'url' => $fileUrl,
                    'size' => $file->getSize(),
                    'type' => $contentType,
                    'created' => date('c', $file->getMTime()),
                    'modified' => date('c', $file->getMTime())
                ];
            }
        }
    }
    
    // Sort by modification time (newest first)
    usort($files, function($a, $b) {
        return strtotime($b['modified']) - strtotime($a['modified']);
    });
    
    echo json_encode([
        'success' => true,
        'files' => $files,
        'count' => count($files),
        'directory' => $uploadsDir,
        'base_url' => $baseUrl,
        'timestamp' => date('c')
    ]);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage(),
        'timestamp' => date('c')
    ]);
}
?>
