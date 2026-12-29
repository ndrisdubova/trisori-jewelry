-- Trisori Jewelry: the MySQL / MariaDB tables.
-- The server creates them itself when it starts. To create them by hand instead (cPanel → phpMyAdmin →
-- your database → Import), import this file. Running it again changes nothing.

CREATE TABLE IF NOT EXISTS settings (
  name VARCHAR(64) NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(80) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  regular_price DECIMAL(12,2) NULL,
  stock INT NULL,
  details MEDIUMTEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY products_position (position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media (
  id CHAR(24) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size BIGINT NOT NULL,
  chunk_size INT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_chunks (
  media_id CHAR(24) NOT NULL,
  n INT NOT NULL,
  data MEDIUMBLOB NOT NULL,
  PRIMARY KEY (media_id, n),
  CONSTRAINT media_chunks_media FOREIGN KEY (media_id) REFERENCES media (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  name VARCHAR(120) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  password_hash VARCHAR(255) NULL,
  legacy_salt VARCHAR(100) NULL,
  legacy_hash CHAR(64) NULL,
  reset_token_hash CHAR(64) NULL,
  reset_expires_at BIGINT NULL,
  photo MEDIUMTEXT NULL,
  address TEXT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(20) NOT NULL,
  email VARCHAR(254) NOT NULL,
  customer_name VARCHAR(120) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'placed',
  history TEXT NOT NULL,
  cancelled_at BIGINT NULL,
  items MEDIUMTEXT NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0,
  coupon TEXT NULL,
  delivery DECIMAL(12,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL,
  payment VARCHAR(20) NOT NULL DEFAULT 'cash',
  address TEXT NULL,
  guest TINYINT(1) NOT NULL DEFAULT 0,
  access_key CHAR(32) NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY orders_email (email),
  KEY orders_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS messages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL DEFAULT '',
  email VARCHAR(254) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  reason VARCHAR(100) NOT NULL DEFAULT '',
  piece VARCHAR(200) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  page VARCHAR(500) NOT NULL DEFAULT '',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  sent_at VARCHAR(40) NOT NULL,
  PRIMARY KEY (id),
  KEY messages_sent (sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscribers (
  email VARCHAR(254) NOT NULL,
  subscribed_at BIGINT NOT NULL,
  source VARCHAR(40) NOT NULL DEFAULT 'footer',
  unsubscribe_token CHAR(32) NULL,
  PRIMARY KEY (email),
  KEY subscribers_token (unsubscribe_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newsletter_campaigns (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  button_label VARCHAR(40) NULL,
  button_url VARCHAR(500) NULL,
  audience VARCHAR(20) NOT NULL DEFAULT 'subscribers',
  recipients MEDIUMTEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'sending',
  note VARCHAR(255) NULL,
  created_at BIGINT NOT NULL,
  finished_at BIGINT NULL,
  PRIMARY KEY (id),
  KEY newsletter_campaigns_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newsletter_deliveries (
  campaign_id INT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'pending',
  error VARCHAR(255) NULL,
  sent_at BIGINT NULL,
  token CHAR(32) NULL,
  PRIMARY KEY (campaign_id, email),
  KEY newsletter_deliveries_status (campaign_id, status),
  KEY newsletter_deliveries_token (token),
  CONSTRAINT newsletter_deliveries_campaign FOREIGN KEY (campaign_id) REFERENCES newsletter_campaigns (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS coupons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  type ENUM('percent', 'fixed') NOT NULL,
  value DECIMAL(12,2) NOT NULL,
  min_subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  max_uses INT NULL,
  expires_at BIGINT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  customers TEXT NOT NULL,
  once_per_customer TINYINT(1) NOT NULL DEFAULT 1,
  note VARCHAR(200) NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY coupons_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS coupon_uses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  coupon_id INT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  order_id VARCHAR(20) NOT NULL,
  used_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY coupon_uses_coupon (coupon_id, email),
  CONSTRAINT coupon_uses_coupon FOREIGN KEY (coupon_id) REFERENCES coupons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS coupon_sends (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  coupon_id INT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  lang VARCHAR(5) NOT NULL DEFAULT 'sq',
  sent_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY coupon_sends_coupon (coupon_id),
  CONSTRAINT coupon_sends_coupon FOREIGN KEY (coupon_id) REFERENCES coupons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_guards (
  email VARCHAR(254) NOT NULL,
  fails INT NOT NULL DEFAULT 0,
  locked_until BIGINT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_optouts (
  email VARCHAR(254) NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
