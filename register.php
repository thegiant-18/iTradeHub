<?php
require_once 'config.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Invalid request method.'], 405);
}

$data = json_decode(file_get_contents('php://input'), true);

if (empty($data['username']) || empty($data['email']) || empty($data['password'])) {
    jsonResponse(['success' => false, 'message' => 'All fields are required.'], 400);
}

$username = trim($data['username']);
$email    = strtolower(trim($data['email']));
$password = $data['password'];

if (strlen($username) < 3 || strlen($username) > 50) {
    jsonResponse(['success' => false, 'message' => 'Username must be 3–50 characters.']);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse(['success' => false, 'message' => 'Invalid email address.']);
}
if (strlen($password) < 6) {
    jsonResponse(['success' => false, 'message' => 'Password must be at least 6 characters.']);
}

// Sanitise username: letters, numbers, underscores, hyphens only
if (!preg_match('/^[\w\-]+$/', $username)) {
    jsonResponse(['success' => false, 'message' => 'Username may only contain letters, numbers, _ and -.']);
}

$hashed = password_hash($password, PASSWORD_DEFAULT);

try {
    $stmt = $pdo->prepare("INSERT INTO users (username, email, password) VALUES (?, ?, ?)");
    $stmt->execute([$username, $email, $hashed]);
    jsonResponse(['success' => true, 'message' => 'Account created! You can now log in.']);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        jsonResponse(['success' => false, 'message' => 'Username or email is already taken.']);
    }
    jsonResponse(['success' => false, 'message' => 'Registration failed. Please try again.'], 500);
}
?>
