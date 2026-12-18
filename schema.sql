-- ======================================================================
-- EShoppingZone Database Schemas (MySQL)
-- Microservices: Product Service & Cart Service
-- ======================================================================

-- ----------------------------------------------------------------------
-- 1. PRODUCT SERVICE DATABASE
-- ----------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS eshop_product_db;
USE eshop_product_db;

CREATE TABLE IF NOT EXISTS products (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL COMMENT 'Product title/name',
    description TEXT COMMENT 'Detailed product description',
    category VARCHAR(50) NOT NULL COMMENT 'Product category (e.g., electronics, books, apparel)',
    price DECIMAL(10, 2) NOT NULL COMMENT 'Product unit price',
    stock_quantity INT NOT NULL DEFAULT 0 COMMENT 'Available inventory stock',
    merchant_id BIGINT NOT NULL COMMENT 'ID of merchant who listed the product',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Timestamp when product was created',
    INDEX idx_products_category (category),
    INDEX idx_products_merchant (merchant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sample Seed Data for Product Service
INSERT IGNORE INTO products (id, name, description, category, price, stock_quantity, merchant_id) VALUES
(1, 'Wireless Noise Canceling Headphones', 'Over-ear Bluetooth headphones with active noise cancellation', 'electronics', 129.99, 45, 1),
(2, 'Mechanical Gaming Keyboard', 'RGB backlit mechanical keyboard with blue tactile switches', 'electronics', 79.50, 30, 1),
(3, 'Clean Code by Robert C. Martin', 'A Handbook of Agile Software Craftsmanship', 'books', 34.99, 100, 2),
(4, 'Designing Data-Intensive Applications', 'The Definitive Guide to Reliable Systems by Martin Kleppmann', 'books', 42.00, 60, 2),
(5, 'Cotton Crewneck T-Shirt', '100% breathable organic cotton daily casual wear', 'apparel', 19.99, 150, 3);


-- ----------------------------------------------------------------------
-- 2. CART SERVICE DATABASE
-- ----------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS eshop_cart_db;
USE eshop_cart_db;

-- 2.1 Carts Table
CREATE TABLE IF NOT EXISTS carts (
    cart_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE COMMENT 'Customer user ID',
    INDEX idx_carts_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.2 Cart Items Table
CREATE TABLE IF NOT EXISTS cart_items (
    cart_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cart_id BIGINT NOT NULL COMMENT 'Reference to carts table',
    product_id BIGINT NOT NULL COMMENT 'ID referencing product in Product Service',
    quantity INT NOT NULL DEFAULT 1 COMMENT 'Quantity of this product in cart',
    CONSTRAINT uc_cart_product UNIQUE (cart_id, product_id),
    INDEX idx_cart_items_cart (cart_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sample Seed Data for Cart Service
INSERT IGNORE INTO carts (cart_id, user_id) VALUES (1, 101);
INSERT IGNORE INTO cart_items (cart_item_id, cart_id, product_id, quantity) VALUES
(1, 1, 1, 1),
(2, 1, 3, 2);
