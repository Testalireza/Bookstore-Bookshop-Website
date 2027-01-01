-- =====================================================================
--  کوکوبوک (Kokobook) — MySQL / MariaDB schema
--  Charset: utf8mb4  |  Collation: utf8mb4_unicode_ci  |  Engine: InnoDB
--  This file is executed automatically by install.php (and can also be
--  imported manually through phpMyAdmin).
-- =====================================================================

-- ---------------------------------------------------------------------
--  users : storefront accounts + admin + lightweight CRM profile of
--  guests who only have a tag/note saved by the admin.
--  Guest profiles have an empty password_hash and can never log in until
--  they register with the same phone number (the account is "claimed").
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL DEFAULT '',
  `identifier` VARCHAR(190) NOT NULL COMMENT 'normalized email, mobile (09xxxxxxxxx) or literal admin username',
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'password_hash output. Empty for guest CRM profiles that cannot log in',
  `role` ENUM('user','admin') NOT NULL DEFAULT 'user',
  `tag` VARCHAR(100) NULL DEFAULT NULL COMMENT 'custom CRM tag set by admin',
  `note` TEXT NULL COMMENT 'internal CRM note',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_identifier` (`identifier`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  novels : catalog (800 titles seeded from data/novels.json)
--  genre stores genre keys wrapped in commas e.g. ",scifi,adventure,"
--  so that "%,scifi,%" is an exact key match.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `novels` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sku` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `author` VARCHAR(255) NOT NULL DEFAULT '',
  `price` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'final price in Toman',
  `old_price` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'price before discount in Toman',
  `off_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `rating` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `review_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `stock` INT UNSIGNED NOT NULL DEFAULT 0,
  `pages` INT UNSIGNED NULL DEFAULT NULL,
  `genre` VARCHAR(120) NOT NULL DEFAULT ',other,',
  `level` VARCHAR(60) NOT NULL DEFAULT '',
  `binding` VARCHAR(60) NOT NULL DEFAULT '',
  `size` VARCHAR(60) NOT NULL DEFAULT '',
  `description` TEXT NULL,
  `cover_index` INT NOT NULL DEFAULT -1 COMMENT 'index in the cover sprite sheets (0..799), -1 = typographic cover',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_novels_sku` (`sku`),
  KEY `idx_novels_genre` (`genre`),
  KEY `idx_novels_price` (`price`),
  KEY `idx_novels_rating` (`rating`),
  KEY `idx_novels_off` (`off_percent`),
  KEY `idx_novels_stock` (`stock`),
  KEY `idx_novels_cover` (`cover_index`),
  KEY `idx_novels_created` (`created_at`),
  KEY `idx_novels_title` (`title`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  orders : one row per checkout. All money values are Toman integers
--  calculated on the server. discount = customer saving (old_price -
--  price)*qty and is informational (already reflected in subtotal).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_code` VARCHAR(32) NOT NULL,
  `user_id` INT UNSIGNED NULL DEFAULT NULL,
  `customer_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `address` VARCHAR(500) NOT NULL,
  `postal_code` VARCHAR(20) NULL DEFAULT NULL,
  `payment_method` VARCHAR(40) NOT NULL,
  `note` VARCHAR(1000) NULL,
  `subtotal` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `discount` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `shipping` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `total` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `status` VARCHAR(30) NOT NULL DEFAULT 'جدید' COMMENT 'جدید | در حال پردازش | ارسال شده | تحویل شده | لغو شده',
  `tracking_code` VARCHAR(64) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_orders_code` (`order_code`),
  KEY `idx_orders_user` (`user_id`),
  KEY `idx_orders_phone` (`phone`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_created` (`created_at`),
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  order_items : snapshot of each line at purchase time.
--  title / unit_price are copied so history survives catalog edits.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `novel_id` INT UNSIGNED NULL DEFAULT NULL,
  `title` VARCHAR(255) NOT NULL,
  `unit_price` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `qty` INT UNSIGNED NOT NULL DEFAULT 1,
  `spiral_bind` TINYINT(1) NOT NULL DEFAULT 0,
  `line_total` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_items_order` (`order_id`),
  KEY `idx_items_novel` (`novel_id`),
  CONSTRAINT `fk_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_items_novel` FOREIGN KEY (`novel_id`) REFERENCES `novels` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  banners : homepage hero slider
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `banners` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kicker` VARCHAR(200) NOT NULL DEFAULT '',
  `title` VARCHAR(200) NOT NULL,
  `subtitle` VARCHAR(500) NOT NULL DEFAULT '',
  `btn` VARCHAR(100) NOT NULL DEFAULT '',
  `link` VARCHAR(255) NOT NULL DEFAULT '',
  `image` VARCHAR(255) NOT NULL DEFAULT '',
  `theme` VARCHAR(30) NOT NULL DEFAULT 'blue',
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_banners_active` (`active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  blog_posts : magazine articles. body is a JSON array of paragraphs.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `blog_posts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(100) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `cat` VARCHAR(100) NOT NULL DEFAULT '',
  `date_label` VARCHAR(60) NOT NULL DEFAULT '' COMMENT 'display date e.g. ۱۱ دی ۱۴۰۵',
  `read_time` VARCHAR(60) NOT NULL DEFAULT '' COMMENT 'display text e.g. ۶ دقیقه',
  `grad` VARCHAR(120) NOT NULL DEFAULT '' COMMENT 'cover gradient CSS colors',
  `excerpt` TEXT NULL,
  `body` MEDIUMTEXT NULL COMMENT 'JSON array of paragraph strings',
  `published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_blog_slug` (`slug`),
  KEY `idx_blog_published` (`published`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  settings : key/value store (pricing, shipping, store contact ...)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `settings` (
  `name` VARCHAR(100) NOT NULL,
  `value` TEXT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
