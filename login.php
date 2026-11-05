<?php
require_once 'config.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Invalid request method.'], 405);
}

$data = json_decode(file_get_contents('php://input'), true);

if (empty($data['email']) || empty($data['password'])) {
    jsonResponse(['success' => false, 'message' => 'Email and password are required.'], 400);
}

$email = trim($data['email']);

$stmt = $pdo->prepare("SELECT id, username, email, password, user_type FROM users WHERE email = ? LIMIT 1");
$stmt->execute([$email]);
$user = $stmt->fetch();

if ($user && password_verify($data['password'], $user['password'])) {
    session_regenerate_id(true); // prevent session fixation
    $_SESSION['user_id']   = $user['id'];
    $_SESSION['username']  = $user['username'];
    $_SESSION['user_type'] = $user['user_type'];

    jsonResponse([
        'success' => true,
        'user'    => [
            'id'        => $user['id'],
            'username'  => $user['username'],
            'user_type' => $user['user_type'],
        ]
    ]);
} else {
    // Identical message to prevent user enumeration
    jsonResponse(['success' => false, 'message' => 'Invalid email or password.'], 401);
}
?>
