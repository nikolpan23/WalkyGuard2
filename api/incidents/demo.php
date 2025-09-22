<?php
/**
 * Simple incidents endpoint that always returns recent demo data
 * No database or authentication required - perfect for automatic expiry testing
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit();
}

// Always return recent demo data (within 12 hours)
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

echo json_encode([
    'success' => true,
    'incidents' => array_values($recentIncidents),
    'note' => 'Demo data - reports auto-expire after 12 hours',
    'server_time' => (new DateTime())->format('Y-m-d H:i:s')
]);
?>
