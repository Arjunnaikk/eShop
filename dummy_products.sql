-- ======================================================================
-- ESHOP DUMMY PRODUCT SEED DATA
-- Target Database: eshop_product_db
-- Table: products
-- Schema:
--   id, name, description, category, price, stock_quantity, merchant_id, created_at
-- ======================================================================

USE eshop_product_db;

-- 1. ELECTRONICS (5 Products)
INSERT INTO products (name, description, category, price, stock_quantity, merchant_id) VALUES
('Sony WH-1000XM5 Noise Cancelling Headphones', 'Industry-leading noise cancellation, 30-hour battery life, and crystal-clear hands-free calling with 8 microphones.', 'electronics', 29990.00, 25, 1),
('Apple MacBook Air M3 (16GB, 512GB SSD)', 'Ultra-thin, liquid retina display, all-day 18-hour battery life, powered by Apple M3 8-core CPU.', 'electronics', 114900.00, 12, 1),
('Bose SoundLink Revolve+ II Bluetooth Speaker', 'Deep, immersive 360-degree sound with water and dust-resistant aluminum body.', 'electronics', 24500.00, 18, 1),
('Samsung Galaxy S24 Ultra 5G (256GB)', 'Dynamic AMOLED 2X display, 200MP camera system, built-in S-Pen, and titanium frame.', 'electronics', 129999.00, 10, 1),
('DJI Mini 4 Pro 4K Drone', 'Lightweight under 249g folding drone with omnidirectional obstacle sensing and 4K/60fps HDR video.', 'electronics', 84990.00, 8, 1);

-- 2. FASHION & APPAREL (5 Products)
INSERT INTO products (name, description, category, price, stock_quantity, merchant_id) VALUES
('Oversized Heavyweight Cotton Hoodie', '450 GSM French terry cotton hoodie with double-layered hood and relaxed dropped-shoulder fit.', 'fashion', 2499.00, 45, 2),
('Vintage Washed Denim Jacket', '100% rigid vintage denim jacket with antique brass buttons and dual chest flap pockets.', 'fashion', 3799.00, 30, 2),
('Premium Linen Relaxed Casual Shirt', 'Breathable pure European flax linen button-down shirt designed for summer comfort.', 'fashion', 1899.00, 50, 2),
('Urban Cargo Utility Trousers', 'Durable ripstop cotton trousers with 6 ergonomic tactical pockets and adjustable hem cinches.', 'fashion', 2299.00, 35, 2),
('Classic Merino Wool Knit Sweater', 'Ultra-soft extra-fine Australian merino wool crewneck pullover sweater.', 'fashion', 4200.00, 20, 2);

-- 3. GAMING & SETUP (5 Products)
INSERT INTO products (name, description, category, price, stock_quantity, merchant_id) VALUES
('Keychron Q1 Pro Wireless Mechanical Keyboard', 'CNC aluminum body, hot-swappable tactile switches, QMK/VIA programmable with south-facing RGB.', 'gaming', 16999.00, 22, 1),
('Logitech G Pro X Superlight 2 Wireless Mouse', 'Ultralight 60g competitive gaming mouse with HERO 2 sensor and LIGHTFORCE hybrid switches.', 'gaming', 13995.00, 15, 1),
('ASUS ROG Swift 27-inch 240Hz OLED Gaming Monitor', '0.03ms response time, 1440p QHD OLED panel, HDR10 with custom heatsink cooling.', 'gaming', 68990.00, 7, 1),
('SteelSeries Arctis Nova Pro Wireless Headset', 'Multi-system dual wireless, active noise cancellation, and infinite power hot-swap battery system.', 'gaming', 32990.00, 12, 1),
('Sony PlayStation 5 Slim Digital Console', 'Next-gen console with 1TB high-speed NVMe SSD, Ray Tracing, and DualSense haptic feedback.', 'gaming', 44990.00, 9, 1);

-- 4. HOME & WORKSPACE (5 Products)
INSERT INTO products (name, description, category, price, stock_quantity, merchant_id) VALUES
('Ergonomic Mesh High-Back Task Chair', 'Breathable 3D mesh ergonomic desk chair with adaptive lumbar support and 4D armrests.', 'home', 18990.00, 16, 3),
('Solid Oak Dual-Motor Standing Desk (140x70)', 'Whisper-quiet dual motor electric height-adjustable desk with memory presets and anti-collision sensor.', 'home', 34990.00, 10, 3),
('ScreenBar Halo LED Monitor Light Bar', 'Auto-dimming clamp monitor lamp with back ambient backlight and wireless controller puck.', 'home', 12499.00, 28, 3),
('Philips Hue Smart RGB Ambient Desk Lamp', '16 million colors plus warm-to-cool white light, compatible with Apple HomeKit and Google Home.', 'home', 6990.00, 40, 3),
('Fellow Stagg EKG Electric Pour-Over Kettle', 'Precision gooseneck spout, variable temperature control, and built-in brew stopwatch.', 'home', 15499.00, 14, 3);

-- 5. WATCHES & ESSENTIALS (5 Products)
INSERT INTO products (name, description, category, price, stock_quantity, merchant_id) VALUES
('Seiko Presage Automatic Japanese Watch', 'Exquisite radial sunburst dial, 23-jewel automatic movement with 41-hour power reserve and sapphire crystal.', 'accessories', 38500.00, 12, 2),
('Full Grain Italian Leather Bi-Fold Wallet', 'Vegetable-tanned full-grain cowhide wallet with RFID blocking layer and 8 card slots.', 'accessories', 2799.00, 60, 2),
('Bellroy Transit Water-Resistant Backpack 20L', 'Streamlined commuter daypack with padded 15-inch laptop pocket and quick-access sunglass compartment.', 'accessories', 18490.00, 20, 2),
('Polarized Aviator Titanium Sunglasses', 'Ultralight aerospace titanium frame with scratch-resistant 100% UV400 polarized lenses.', 'accessories', 7990.00, 30, 2),
('MagSafe Minimalist Aluminum Card Holder & Stand', 'Precision-milled aluminum RFID wallet with multi-angle kickstand and strong neodymium magnets.', 'accessories', 1499.00, 80, 2);
