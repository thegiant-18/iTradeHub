<?php
require_once 'config.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';

// ── Public: list approved products ───────────────────────────────────────────
if ($action === 'getAll') {
    $category = trim($_GET['category'] ?? '');
    $search   = trim($_GET['search']   ?? '');

    $sql    = "SELECT p.id, p.title, p.description, p.price, p.category,
                      p.image, p.status, p.created_at, u.username AS seller_username, p.seller_id
               FROM products p
               JOIN users u ON p.seller_id = u.id
               WHERE p.status = 'approved'";
    $params = [];

    if ($category !== '') {
        $sql     .= " AND p.category = ?";
        $params[] = $category;
    }
    if ($search !== '') {
        $sql     .= " AND (p.title LIKE ? OR p.description LIKE ?)";
        $term     = '%' . $search . '%';
        $params[] = $term;
        $params[] = $term;
    }

    $sql .= " ORDER BY p.created_at DESC LIMIT 100";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    jsonResponse($stmt->fetchAll());
}

// ── Public: single product ────────────────────────────────────────────────────
if ($action === 'get') {
    $id   = (int) ($_GET['id'] ?? 0);
    $stmt = $pdo->prepare("
        SELECT p.*, u.username AS seller_username
        FROM products p JOIN users u ON p.seller_id = u.id
        WHERE p.id = ?
    ");
    $stmt->execute([$id]);
    $product = $stmt->fetch();
    $product
        ? jsonResponse($product)
        : jsonResponse(['success' => false, 'message' => 'Product not found.'], 404);
}

// ── From here on: login required ─────────────────────────────────────────────
requireLogin();

switch ($action) {

    // ── Add a product listing ─────────────────────────────────────────────────
    case 'add':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            jsonResponse(['success' => false, 'message' => 'POST required.'], 405);
        }

        $title       = trim($_POST['title']       ?? '');
        $description = trim($_POST['description'] ?? '');
        $price       = (float)($_POST['price']    ?? 0);
        $category    = trim($_POST['category']    ?? '');

        if (!$title || !$description || $price <= 0 || !$category) {
            jsonResponse(['success' => false, 'message' => 'All fields are required.'], 400);
        }
        if ($price > 9999999) {
            jsonResponse(['success' => false, 'message' => 'Price is too high.'], 400);
        }

        $imageName = 'placeholder.png';

        if (!empty($_FILES['image']['name']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
            $allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            $finfo   = finfo_open(FILEINFO_MIME_TYPE);
            $mime    = finfo_file($finfo, $_FILES['image']['tmp_name']);
            finfo_close($finfo);

            if (!in_array($mime, $allowed, true)) {
                jsonResponse(['success' => false, 'message' => 'Only JPG, PNG, GIF, WEBP images allowed.'], 400);
            }
            if ($_FILES['image']['size'] > MAX_FILE_SIZE) {
                jsonResponse(['success' => false, 'message' => 'Image must be under 5 MB.'], 400);
            }

            $ext       = strtolower(pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION));
            $imageName = bin2hex(random_bytes(12)) . '.' . $ext;

            if (!is_dir(UPLOAD_DIR)) {
                mkdir(UPLOAD_DIR, 0755, true);
            }
            if (!move_uploaded_file($_FILES['image']['tmp_name'], UPLOAD_DIR . $imageName)) {
                jsonResponse(['success' => false, 'message' => 'Image upload failed.'], 500);
            }
        }

        $stmt = $pdo->prepare("
            INSERT INTO products (seller_id, title, description, price, category, image)
            VALUES (?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$_SESSION['user_id'], $title, $description, $price, $category, $imageName]);

        jsonResponse(['success' => true, 'message' => 'Listing submitted! It goes live after admin review.']);
        break;

    // ── Buy a product ─────────────────────────────────────────────────────────
    case 'buy':
        $data       = json_decode(file_get_contents('php://input'), true);
        $product_id = (int)($data['product_id'] ?? 0);
        $buyer_id   = $_SESSION['user_id'];

        $stmt = $pdo->prepare("SELECT * FROM products WHERE id = ? AND status = 'approved'");
        $stmt->execute([$product_id]);
        $product = $stmt->fetch();

        if (!$product) {
            jsonResponse(['success' => false, 'message' => 'Product is not available.'], 404);
        }
        if ((int)$product['seller_id'] === $buyer_id) {
            jsonResponse(['success' => false, 'message' => "You can't buy your own listing."], 400);
        }

        // Insert order and mark product sold in a transaction
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("INSERT INTO orders (product_id, buyer_id, seller_id) VALUES (?, ?, ?)");
            $stmt->execute([$product_id, $buyer_id, $product['seller_id']]);

            $stmt = $pdo->prepare("UPDATE products SET status = 'sold' WHERE id = ?");
            $stmt->execute([$product_id]);

            $pdo->commit();
        } catch (Exception $e) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Purchase failed. Please try again.'], 500);
        }

        jsonResponse(['success' => true, 'message' => 'Purchase successful! Contact the seller to arrange collection.']);
        break;

    // ── Delete own listing ────────────────────────────────────────────────────
    case 'delete':
        $product_id = (int)($_GET['id'] ?? 0);

        if (isAdmin()) {
            $stmt = $pdo->prepare("DELETE FROM products WHERE id = ?");
            $stmt->execute([$product_id]);
        } else {
            // Sellers may only delete pending listings they own
            $stmt = $pdo->prepare("DELETE FROM products WHERE id = ? AND seller_id = ? AND status != 'sold'");
            $stmt->execute([$product_id, $_SESSION['user_id']]);
        }
        jsonResponse(['success' => true]);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Unknown action.'], 400);
}
?>
