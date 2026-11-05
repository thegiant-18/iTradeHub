<?php
require_once 'config.php';

header('Content-Type: application/json');

requireAdmin();

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'pending':
        $stmt = $pdo->query("
            SELECT p.id, p.title, p.description, p.price, p.category, p.image, p.created_at,
                   u.username AS seller_username
            FROM products p
            JOIN users u ON p.seller_id = u.id
            WHERE p.status = 'pending'
            ORDER BY p.created_at ASC
        ");
        jsonResponse($stmt->fetchAll());
        break;

    case 'all':
        $stmt = $pdo->query("
            SELECT p.id, p.title, p.price, p.category, p.status, p.created_at,
                   u.username AS seller_username
            FROM products p
            JOIN users u ON p.seller_id = u.id
            ORDER BY p.created_at DESC
            LIMIT 200
        ");
        jsonResponse($stmt->fetchAll());
        break;

    case 'approve':
        $id   = (int)($_GET['id'] ?? 0);
        $stmt = $pdo->prepare("UPDATE products SET status = 'approved' WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Product approved.']);
        break;

    case 'reject':
        $id   = (int)($_GET['id'] ?? 0);
        // Delete image file if not placeholder
        $row = $pdo->prepare("SELECT image FROM products WHERE id = ?");
        $row->execute([$id]);
        $prod = $row->fetch();
        if ($prod && $prod['image'] !== 'placeholder.png') {
            $path = UPLOAD_DIR . $prod['image'];
            if (file_exists($path)) @unlink($path);
        }
        $stmt = $pdo->prepare("DELETE FROM products WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Product rejected and removed.']);
        break;

    case 'users':
        $stmt = $pdo->query("
            SELECT id, username, email, user_type, created_at
            FROM users
            ORDER BY created_at DESC
            LIMIT 200
        ");
        jsonResponse($stmt->fetchAll());
        break;

    case 'makeAdmin':
        $id   = (int)($_GET['id'] ?? 0);
        // Prevent demoting yourself
        if ($id === (int)$_SESSION['user_id']) {
            jsonResponse(['success' => false, 'message' => 'Cannot change your own role.']);
        }
        $stmt = $pdo->prepare("UPDATE users SET user_type = 'admin' WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true]);
        break;

    case 'deleteUser':
        $id = (int)($_GET['id'] ?? 0);
        if ($id === (int)$_SESSION['user_id']) {
            jsonResponse(['success' => false, 'message' => 'Cannot delete yourself.']);
        }
        $stmt = $pdo->prepare("DELETE FROM users WHERE id = ? AND user_type != 'admin'");
        $stmt->execute([$id]);
        jsonResponse(['success' => true]);
        break;

    case 'stats':
        $users    = $pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
        $products = $pdo->query("SELECT COUNT(*) FROM products")->fetchColumn();
        $orders   = $pdo->query("SELECT COUNT(*) FROM orders")->fetchColumn();
        $pending  = $pdo->query("SELECT COUNT(*) FROM products WHERE status = 'pending'")->fetchColumn();
        jsonResponse(compact('users', 'products', 'orders', 'pending'));
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Unknown action.'], 400);
}
?>
