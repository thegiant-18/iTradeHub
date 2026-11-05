SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    username   VARCHAR(50)  UNIQUE NOT NULL,
    email      VARCHAR(100) UNIQUE NOT NULL,
    password   VARCHAR(255) NOT NULL,
    user_type  ENUM('user','admin') DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email    (email),
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Products ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    seller_id   INT NOT NULL,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    price       DECIMAL(10,2) NOT NULL,
    category    VARCHAR(50),
    image       VARCHAR(255) DEFAULT 'placeholder.png',
    status      ENUM('pending','approved','rejected','sold') DEFAULT 'pending',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_seller   (seller_id),
    INDEX idx_status   (status),
    INDEX idx_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Orders ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    buyer_id   INT NOT NULL,
    seller_id  INT NOT NULL,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status     ENUM('pending','completed','cancelled') DEFAULT 'completed',
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (buyer_id)   REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (seller_id)  REFERENCES users(id)    ON DELETE CASCADE,
    INDEX idx_buyer      (buyer_id),
    INDEX idx_seller_ord (seller_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO users (username, email, password, user_type)
VALUES ('admin', 'admin@itradehub.co.za',
        '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin')
ON DUPLICATE KEY UPDATE id=id;

INSERT INTO users (username, email, password, user_type)
VALUES ('john_doe', 'john@example.com',
        '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user')
ON DUPLICATE KEY UPDATE id=id;

-----Sample Table-----------------------
INSERT INTO products (seller_id, title, description, price, category, image, status) VALUES
(2, 'iPhone 12 Pro Max', 'Excellent condition, includes original charger and silicone case. Battery health 91%.', 6999.99, 'Electronics', 'placeholder.png', 'approved'),
(2, 'Gaming Chair', 'Ergonomic racing-style chair, barely used. Black/red colour. Collection only.', 1500.00, 'Furniture', 'placeholder.png', 'approved'),
(2, 'Nike Air Max 90', 'Size 9 UK, worn twice. Clean soles. Comes with original box.', 800.00, 'Clothing', 'placeholder.png', 'pending'),
(1, 'Python & JavaScript Book Bundle', '5 programming books: Fluent Python, Eloquent JS, Clean Code, and more.', 450.00, 'Books', 'placeholder.png', 'approved');
