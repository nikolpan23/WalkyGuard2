<?php
// PHP Configuration Check for Mobile Uploads
header('Content-Type: application/json');

$config = [
    'upload_max_filesize' => ini_get('upload_max_filesize'),
    'post_max_size' => ini_get('post_max_size'),
    'max_execution_time' => ini_get('max_execution_time'),
    'max_input_time' => ini_get('max_input_time'),
    'memory_limit' => ini_get('memory_limit'),
    'file_uploads' => ini_get('file_uploads') ? 'enabled' : 'disabled',
    'upload_tmp_dir' => ini_get('upload_tmp_dir') ?: 'default',
    'max_file_uploads' => ini_get('max_file_uploads'),
    'php_version' => PHP_VERSION,
    'server_software' => $_SERVER['SERVER_SOFTWARE'] ?? 'unknown',
    'document_root' => $_SERVER['DOCUMENT_ROOT'] ?? 'unknown',
    'temp_dir' => sys_get_temp_dir(),
    'upload_dir_exists' => is_dir('../../uploads/evidence/'),
    'upload_dir_writable' => is_writable('../../uploads/evidence/'),
    'upload_dir_permissions' => is_dir('../../uploads/evidence/') ? substr(sprintf('%o', fileperms('../../uploads/evidence/')), -4) : 'N/A'
];

// Convert bytes to human readable format
function formatBytes($size, $precision = 2) {
    if ($size == 0) return '0 B';
    if ($size == -1) return 'unlimited';
    
    $base = log($size, 1024);
    $suffixes = array('B', 'KB', 'MB', 'GB', 'TB');
    
    return round(pow(1024, $base - floor($base)), $precision) . ' ' . $suffixes[floor($base)];
}

// Convert size strings to bytes for comparison
function parseSize($size) {
    if (is_numeric($size)) return (int) $size;
    
    $suffix = strtoupper(substr($size, -1));
    $value = (int) substr($size, 0, -1);
    
    switch ($suffix) {
        case 'G': return $value * 1024 * 1024 * 1024;
        case 'M': return $value * 1024 * 1024;
        case 'K': return $value * 1024;
        default: return $value;
    }
}

// Add recommendations
$recommendations = [];

$uploadMaxBytes = parseSize($config['upload_max_filesize']);
$postMaxBytes = parseSize($config['post_max_size']);

if ($uploadMaxBytes < 50 * 1024 * 1024) {
    $recommendations[] = "Consider increasing upload_max_filesize to 50M for large video files";
}

if ($postMaxBytes < 60 * 1024 * 1024) {
    $recommendations[] = "Consider increasing post_max_size to 60M to handle multiple large files";
}

if ($config['max_execution_time'] < 300) {
    $recommendations[] = "Consider increasing max_execution_time to 300 for large file uploads";
}

if (!$config['upload_dir_exists']) {
    $recommendations[] = "Upload directory does not exist - will be created automatically";
} elseif (!$config['upload_dir_writable']) {
    $recommendations[] = "Upload directory is not writable - check permissions";
}

$config['recommendations'] = $recommendations;

// Format size values for display
$config['upload_max_filesize_formatted'] = formatBytes($uploadMaxBytes);
$config['post_max_size_formatted'] = formatBytes($postMaxBytes);
$config['memory_limit_formatted'] = formatBytes(parseSize($config['memory_limit']));

echo json_encode($config, JSON_PRETTY_PRINT);
?>
