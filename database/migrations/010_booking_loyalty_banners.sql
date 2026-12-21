-- Additive appointment, loyalty and homepage banner capabilities.
-- Apply only to a new schema or a verified isolated clone after taking a backup.

ALTER TABLE media_assets MODIFY media_type ENUM('product-image','category-image','brand-logo','offer-artwork','document','homepage-banner') NOT NULL;

CREATE TABLE IF NOT EXISTS booking_schedule_mutex (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  CHECK (id=1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO booking_schedule_mutex (id) VALUES (1);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  booking_reference VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  request_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  customer_name VARCHAR(160) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL,
  customer_email VARCHAR(254) NULL,
  service_type VARCHAR(80) NOT NULL,
  scheduled_at DATETIME(3) NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  status ENUM('pending','confirmed','cancelled','completed') NOT NULL DEFAULT 'pending',
  customer_note VARCHAR(2000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  version INT UNSIGNED NOT NULL DEFAULT 1,
  INDEX idx_bookings_schedule_status (scheduled_at,status),
  INDEX idx_bookings_phone_created (customer_phone,created_at),
  CHECK (duration_minutes BETWEEN 30 AND 240 AND MOD(duration_minutes,30)=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  actor_id BIGINT UNSIGNED NULL,
  action_name VARCHAR(40) NOT NULL,
  old_status VARCHAR(20) NULL,
  new_status VARCHAR(20) NULL,
  old_scheduled_at DATETIME(3) NULL,
  new_scheduled_at DATETIME(3) NULL,
  note VARCHAR(1000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_booking_event_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_booking_event_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_booking_event_history (booking_id,created_at,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  membership_code CHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(32) NOT NULL UNIQUE,
  email VARCHAR(254) NULL,
  points_balance BIGINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('active','frozen') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_loyalty_members_status_created (status,created_at,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_rewards (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  description VARCHAR(2000) NULL,
  points_cost BIGINT UNSIGNED NOT NULL,
  status ENUM('draft','active','retired') NOT NULL DEFAULT 'draft',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_loyalty_rewards_status_cost (status,points_cost),
  CHECK (points_cost > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_redemptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id BIGINT UNSIGNED NOT NULL,
  reward_id BIGINT UNSIGNED NOT NULL,
  request_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  points_spent BIGINT UNSIGNED NOT NULL,
  status ENUM('pending','fulfilled','cancelled') NOT NULL DEFAULT 'pending',
  created_by BIGINT UNSIGNED NOT NULL,
  fulfilled_by BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_loyalty_redemption_member FOREIGN KEY (member_id) REFERENCES loyalty_members(id),
  CONSTRAINT fk_loyalty_redemption_reward FOREIGN KEY (reward_id) REFERENCES loyalty_rewards(id),
  CONSTRAINT fk_loyalty_redemption_creator FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_loyalty_redemption_fulfiller FOREIGN KEY (fulfilled_by) REFERENCES users(id),
  INDEX idx_loyalty_redemption_history (member_id,created_at,id),
  CHECK (points_spent > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id BIGINT UNSIGNED NOT NULL,
  redemption_id BIGINT UNSIGNED NULL,
  request_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  kind ENUM('earn','redeem','refund','adjustment') NOT NULL,
  points_delta BIGINT NOT NULL,
  verified_purchase_ref VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
  actor_id BIGINT UNSIGNED NULL,
  reason VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_loyalty_tx_member FOREIGN KEY (member_id) REFERENCES loyalty_members(id),
  CONSTRAINT fk_loyalty_tx_redemption FOREIGN KEY (redemption_id) REFERENCES loyalty_redemptions(id),
  CONSTRAINT fk_loyalty_tx_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_loyalty_tx_history (member_id,created_at,id),
  CHECK (points_delta <> 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_rules (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  points_per_1000_inr DECIMAL(8,2) NOT NULL DEFAULT 0,
  minimum_purchase_inr DECIMAL(10,2) NOT NULL DEFAULT 0,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  requires_verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by BIGINT UNSIGNED NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_loyalty_rules_actor FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
  CHECK (id=1 AND points_per_1000_inr>=0 AND minimum_purchase_inr>=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO loyalty_rules (id,points_per_1000_inr,minimum_purchase_inr,enabled,requires_verified_purchase)
VALUES (1,0,0,FALSE,TRUE);

CREATE TABLE IF NOT EXISTS homepage_banners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  heading VARCHAR(180) NOT NULL,
  description VARCHAR(1000) NULL,
  cta_label VARCHAR(80) NULL,
  cta_path VARCHAR(500) NULL,
  media_asset_id BIGINT UNSIGNED NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  starts_at DATETIME(3) NULL,
  ends_at DATETIME(3) NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  version INT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_home_banner_media FOREIGN KEY (media_asset_id) REFERENCES media_assets(id) ON DELETE SET NULL,
  CONSTRAINT fk_home_banner_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_home_banner_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_home_banner_public (is_enabled,starts_at,ends_at,sort_order,id),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at>starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
