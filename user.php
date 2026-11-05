<?php
require_once 'config.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'check':
        if (isLoggedIn()) {
            jsonResponse([
                'loggedIn' => true,
                'user'     => [
                    'id'        => $_SESSION['user_id'],
                    'username'  => $_SESSION['username'],
                    'user_type' => $_SESSION['user_type'],
                ]
            ]);
        } else {
            jsonResponse(['loggedIn' => false]);
        }
        break;

    case 'logout':
        session_destroy();
        jsonResponse(['success' => true]);
        break;

    case 'orders':
        requireLogin();
        $stmt = $pdo->prepare("
            SELECT o.id AS order_id, o.order_date, o.status AS order_status,
                   p.title, p.price, p.image, p.category,
                   u.username AS seller_name
            FROM orders o
            JOIN products p ON o.product_id = p.id
            JOIN users    u ON o.seller_id  = u.id
            WHERE o.buyer_id = ?
            ORDER BY o.order_date DESC
        ");
        $stmt->execute([$_SESSION['user_id']]);
        jsonResponse($stmt->fetchAll());
        break;

    case 'mylistings':
        requireLogin();
        $stmt = $pdo->prepare("
            SELECT * FROM products
            WHERE seller_id = ?
            ORDER BY created_at DESC
        ");
        $stmt->execute([$_SESSION['user_id']]);
        jsonResponse($stmt->fetchAll());
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Unknown action.'], 400);
}
?>
