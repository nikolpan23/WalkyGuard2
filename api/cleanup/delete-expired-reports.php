<?php
/**
 * Clean up expired reports (older than 12 hours)
 * This script should be run periodically via cron job or similar scheduler
 */

// Set headers to avoid undefined index warnings when running from CLI
if (php_sapi_name() === 'cli') {
    $_SERVER['REQUEST_METHOD'] = 'POST';
}

require_once '../config.php';

// Set execution time limit for long-running operations
set_time_limit(300); // 5 minutes

function deleteExpiredReports() {
    $pdo = getDBConnection();
    
    if (!$pdo) {
        error_log("Cleanup: Failed to connect to database");
        return false;
    }
    
    try {
        // Start transaction
        $pdo->beginTransaction();
        
        // Get expired reports (older than 12 hours)
        $stmt = $pdo->prepare("
            SELECT id, category 
            FROM incidents 
            WHERE created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
        ");
        $stmt->execute();
        $expiredReports = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $deletedCount = 0;
        $uploadDir = '../../uploads/incidents/';
        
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
        
        // Commit transaction
        $pdo->commit();
        
        // Log cleanup operation
        $logFile = "../../data/cleanup_log.txt";
        $logEntry = date('Y-m-d H:i:s') . " - Deleted {$deletedCount} expired reports (>12 hours old)\n";
        file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
        
        echo json_encode([
            'success' => true,
            'message' => "Successfully deleted {$deletedCount} expired reports",
            'deleted_count' => $deletedCount
        ]);
        
        return true;
        
    } catch (PDOException $e) {
        // Rollback transaction on error
        $pdo->rollback();
        error_log("Cleanup error: " . $e->getMessage());
        
        echo json_encode([
            'success' => false,
            'error' => 'Failed to cleanup expired reports'
        ]);
        
        return false;
    }
}

// Function to cleanup Firestore reports (if Firebase Admin SDK is available)
function deleteExpiredFirestoreReports() {
    // Note: This would require Firebase Admin SDK for server-side operations
    // For now, we'll log that this needs to be implemented
    $logFile = "../../data/cleanup_log.txt";
    $logEntry = date('Y-m-d H:i:s') . " - Firestore cleanup requires Firebase Admin SDK (client-side cleanup needed)\n";
    file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
}

// Main execution
if ($_SERVER['REQUEST_METHOD'] === 'POST' || php_sapi_name() === 'cli') {
    $result = deleteExpiredReports();
    deleteExpiredFirestoreReports();
    
    if (php_sapi_name() === 'cli') {
        echo "Cleanup completed\n";
    }
} else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
}
?>
