<?php
session_start();

define('DB_HOST', 'sql305.infinityfree.com');
define('DB_NAME', 'if0_43347310_itradehub');   
define('DB_USER', 'if0_43347310');             
define('DB_PASS', 'QSPf9tGXx0lGlJU');         

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    // In production, hide DB details:
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Check config.php.']);
    exit;
}


function isLoggedIn(): bool {
    return isset($_SESSION['user_id']);
}

function isAdmin(): bool {
    return isset($_SESSION['user_type']) && $_SESSION['user_type'] === 'admin';
}

function requireLogin(): void {
    if (!isLoggedIn()) {
        jsonResponse(['success' => false, 'message' => 'Please log in first.'], 401);
    }
}

function requireAdmin(): void {
    if (!isAdmin()) {
        jsonResponse(['success' => false, 'message' => 'Admin access required.'], 403);
    }
}

function jsonResponse(array $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

define('UPLOAD_DIR', dirname(__DIR__) . '/uploads/');
define('UPLOAD_URL', '../uploads/');
define('MAX_FILE_SIZE', 5 * 1024 * 1024); // 5 MB
?>
