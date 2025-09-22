<?php
/**
 * Manual cleanup endpoint for immediate removal of all expired reports
 * This can be called via API to force cleanup of old data
 */

// Set headers to avoid undefined index warnings when running from CLI
if (php_sapi_name() === 'cli') {
    $_SERVER['REQUEST_METHOD'] = 'POST';
}

require_once '../config.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

function forceCleanupAllReports() {
    $pdo = getDBConnection();
    
    if (!$pdo) {
        return [
            'success' => false,
            'error' => 'Failed to connect to database',
            'deleted_count' => 0
        ];
    }
    
    try {
        // Start transaction
        $pdo->beginTransaction();
        
        // Get ALL reports older than 12 hours
        $stmt = $pdo->prepare("
            SELECT id, category 
            FROM incidents 
            WHERE created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
        ");
        $stmt->execute();
        $expiredReports = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $deletedCount = 0;
        $uploadDir = '../../uploads/incidents/';
        
        // Delete expired reports and their files
        foreach ($expiredReports as $report) {
            $reportId = $report['id'];
            
            // Delete associated files
            $fileStmt = $pdo->prepare("SELECT filename FROM incident_files WHERE incident_id = ?");
            $fileStmt->execute([$reportId]);
            $files = $fileStmt->fetchAll(PDO::FETCH_COLUMN);
            
            foreach ($files as $filename) {
                $filePath = $uploadDir . $filename;
                if (file_exists($filePath)) {
                    unlink($filePath);
                }
            }
            
            // Delete file records
            $deleteFilesStmt = $pdo->prepare("DELETE FROM incident_files WHERE incident_id = ?");
            $deleteFilesStmt->execute([$reportId]);
            
            // Delete the incident report
            $deleteIncidentStmt = $pdo->prepare("DELETE FROM incidents WHERE id = ?");
            $deleteIncidentStmt->execute([$reportId]);
            
            $deletedCount++;
        }
        
        // Also clean up very old reports (older than 1 day) as safety measure
        $veryOldStmt = $pdo->prepare("
            DELETE FROM incidents 
            WHERE created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)
        ");
        $veryOldResult = $veryOldStmt->execute();
        $veryOldDeleted = $veryOldStmt->rowCount();
        
        $totalDeleted = $deletedCount + $veryOldDeleted;
        
        // Commit transaction
        $pdo->commit();
        
        // Log cleanup operation
        $logFile = "../../data/cleanup_log.txt";
        $logEntry = date('Y-m-d H:i:s') . " - MANUAL FORCE CLEANUP: Deleted {$totalDeleted} expired reports\n";
        file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
        
        return [
            'success' => true,
            'message' => "Force cleanup completed - deleted {$totalDeleted} expired reports",
            'deleted_count' => $totalDeleted,
            'expired_12h' => $deletedCount,
            'very_old' => $veryOldDeleted
        ];
        
    } catch (PDOException $e) {
        // Rollback transaction on error
        $pdo->rollback();
        error_log("Force cleanup error: " . $e->getMessage());
        
        return [
            'success' => false,
            'error' => 'Failed to cleanup expired reports: ' . $e->getMessage(),
            'deleted_count' => 0
        ];
    }
}

// Main execution
if ($_SERVER['REQUEST_METHOD'] === 'POST' || php_sapi_name() === 'cli') {
    $result = forceCleanupAllReports();
    
    if (php_sapi_name() === 'cli') {
        echo "Force cleanup completed:\n";
        echo "Success: " . ($result['success'] ? 'Yes' : 'No') . "\n";
        echo "Deleted: " . $result['deleted_count'] . " reports\n";
        if (isset($result['error'])) {
            echo "Error: " . $result['error'] . "\n";
        }
    } else {
        echo json_encode($result);
    }
} else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
}
?>
