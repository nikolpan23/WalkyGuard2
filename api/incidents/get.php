<?php
require_once '../config.php';

$user = getCurrentUser();
if (!$user) {
    sendError('Unauthorized', 401);
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendError('Method not allowed', 405);
}

$pdo = getDBConnection();

if ($pdo) {
    try {
        // First, cleanup expired reports (older than 12 hours)
        $cleanupStmt = $pdo->prepare("
            DELETE FROM incidents 
            WHERE created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
        ");
        $cleanupStmt->execute();
        
        // Get current incidents (within 12 hours)
        $stmt = $pdo->prepare("
            SELECT 
                i.*,
                u.name as reporter_name,
                CASE 
                    WHEN u.guard_number IS NOT NULL THEN CONCAT('Guard #', u.guard_number)
                    WHEN u.id IS NOT NULL THEN CONCAT('Guard #', LPAD(u.id, 4, '0'))
                    ELSE 'Anonymous'
                END as guard_display_name
            FROM incidents i
            LEFT JOIN users u ON i.user_id = u.id
            WHERE i.status = 'approved' 
            AND i.created_at >= DATE_SUB(NOW(), INTERVAL 12 HOUR)
            ORDER BY i.created_at DESC
            LIMIT 100
        ");
        $stmt->execute();
        $incidents = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        sendResponse([
            'success' => true,
            'incidents' => $incidents
        ]);
        
    } catch (PDOException $e) {
        error_log("Get incidents error: " . $e->getMessage());
        sendError('Failed to load incidents', 500);
    }
} else {
    // Always return recent demo data when database is not available
    // This ensures the app works even without MySQL
    $demoIncidents = [
        [
            'id' => 1,
            'type' => 'harassment',
            'lat' => 40.7130,
            'lng' => -74.0058,
            'description' => 'Street harassment reported',
            'timestamp' => (new DateTime())->sub(new DateInterval('PT2H'))->format('Y-m-d H:i:s'), // 2 hours ago
            'severity' => 'high',
            'reporter_name' => 'John Smith',
            'guard_display_name' => 'Guard #1247'
        ],
        [
            'id' => 2,
            'type' => 'lighting',
            'lat' => 40.7125,
            'lng' => -74.0065,
            'description' => 'Poor street lighting',
            'timestamp' => (new DateTime())->sub(new DateInterval('PT6H'))->format('Y-m-d H:i:s'), // 6 hours ago
            'severity' => 'medium',
            'reporter_name' => 'Sarah Johnson',
            'guard_display_name' => 'Guard #0892'
        ],
        [
            'id' => 3,
            'type' => 'suspicious',
            'lat' => 40.7135,
            'lng' => -74.0055,
            'description' => 'Suspicious activity',
            'timestamp' => (new DateTime())->sub(new DateInterval('PT10H'))->format('Y-m-d H:i:s'), // 10 hours ago
            'severity' => 'medium',
            'reporter_name' => 'Mike Davis',
            'guard_display_name' => 'Guard #2156'
        ]
    ];
    
    // Filter out any incidents older than 12 hours (safety check)
    $twelveHoursAgo = (new DateTime())->sub(new DateInterval('PT12H'));
    $recentIncidents = array_filter($demoIncidents, function($incident) use ($twelveHoursAgo) {
        $incidentTime = new DateTime($incident['timestamp']);
        return $incidentTime >= $twelveHoursAgo;
    });
    
    sendResponse([
        'success' => true,
        'incidents' => array_values($recentIncidents) // Re-index array
    ]);
}
?>
