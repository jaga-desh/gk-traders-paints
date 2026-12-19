-- Additive Phase 13 administration foundation. Rehearse on a restored gk_test_* schema.
-- Do not apply to a client database until this exact checksum is separately approved.

ALTER TABLE roles
  ADD COLUMN IF NOT EXISTS permissions_version SMALLINT UNSIGNED NOT NULL DEFAULT 1;

INSERT IGNORE INTO roles (role_key,display_name,code) VALUES
  ('super_admin','Super administrator','super_admin'),
  ('store_admin','Store administrator','store_admin'),
  ('product_manager','Product manager','product_manager'),
  ('customer_support','Customer support','customer_support'),
  ('content_manager','Content manager','content_manager'),
  ('read_only','Read only','read_only');

CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_code VARCHAR(80) NOT NULL,
  PRIMARY KEY (role_id,permission_code),
  CONSTRAINT fk_admin_permission_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code
FROM roles r
JOIN (
  SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'catalog:read' UNION ALL
  SELECT 'products:write' UNION ALL SELECT 'categories:write' UNION ALL SELECT 'brands:write' UNION ALL
  SELECT 'colours:write' UNION ALL SELECT 'palettes:write' UNION ALL SELECT 'offers:write' UNION ALL
  SELECT 'enquiries:read' UNION ALL SELECT 'enquiries:write' UNION ALL SELECT 'customers:read' UNION ALL SELECT 'customers:write' UNION ALL
  SELECT 'inventory:read' UNION ALL SELECT 'inventory:write' UNION ALL SELECT 'media:write' UNION ALL
  SELECT 'settings:write' UNION ALL SELECT 'users:write' UNION ALL SELECT 'audit:read'
) p
WHERE r.code IN ('admin','owner','super_admin');

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code FROM roles r
JOIN (
  SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'catalog:read' UNION ALL
  SELECT 'products:write' UNION ALL SELECT 'categories:write' UNION ALL SELECT 'brands:write' UNION ALL
  SELECT 'colours:write' UNION ALL SELECT 'palettes:write' UNION ALL SELECT 'offers:write' UNION ALL
  SELECT 'enquiries:read' UNION ALL SELECT 'enquiries:write' UNION ALL SELECT 'customers:read' UNION ALL SELECT 'customers:write' UNION ALL
  SELECT 'inventory:read' UNION ALL SELECT 'inventory:write' UNION ALL SELECT 'media:write' UNION ALL
  SELECT 'settings:write' UNION ALL SELECT 'audit:read'
) p WHERE r.code='store_admin';

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code FROM roles r
JOIN (SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'catalog:read' UNION ALL
      SELECT 'products:write' UNION ALL SELECT 'categories:write' UNION ALL SELECT 'brands:write' UNION ALL
      SELECT 'inventory:read' UNION ALL SELECT 'inventory:write') p
WHERE r.code IN ('product_manager');

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code FROM roles r
JOIN (SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'enquiries:read' UNION ALL
      SELECT 'enquiries:write' UNION ALL SELECT 'customers:read') p
WHERE r.code IN ('staff','customer_support');

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code FROM roles r
JOIN (SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'catalog:read' UNION ALL
      SELECT 'colours:write' UNION ALL SELECT 'palettes:write' UNION ALL SELECT 'offers:write' UNION ALL
      SELECT 'media:write') p
WHERE r.code IN ('content_manager');

INSERT IGNORE INTO admin_role_permissions (role_id,permission_code)
SELECT r.id,p.permission_code FROM roles r
JOIN (SELECT 'dashboard:read' AS permission_code UNION ALL SELECT 'catalog:read' UNION ALL
      SELECT 'inventory:read') p
WHERE r.code IN ('read_only');

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS short_description VARCHAR(500) NULL,
  ADD COLUMN IF NOT EXISTS paint_type VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS recommended_coats SMALLINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS drying_time VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS application_method VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS stock_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stock_quantity DECIMAL(12,3) NULL,
  ADD COLUMN IF NOT EXISTS low_stock_threshold DECIMAL(12,3) NULL;

ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS sku VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS packaging_quantity DECIMAL(10,3) NULL,
  ADD COLUMN IF NOT EXISTS packaging_unit VARCHAR(24) NULL,
  ADD COLUMN IF NOT EXISTS finish VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS stock_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stock_quantity DECIMAL(12,3) NULL,
  ADD COLUMN IF NOT EXISTS low_stock_threshold DECIMAL(12,3) NULL;
ALTER TABLE product_variants ADD UNIQUE INDEX IF NOT EXISTS uq_variant_sku (sku);
ALTER TABLE product_variants MODIFY status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft';
ALTER TABLE product_documents MODIFY status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft';
ALTER TABLE product_documents ADD COLUMN IF NOT EXISTS updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_path VARCHAR(255) NULL;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0;
ALTER TABLE colours ADD COLUMN IF NOT EXISTS description TEXT NULL;
ALTER TABLE colour_palettes ADD COLUMN IF NOT EXISTS description TEXT NULL;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS is_disabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS terms_conditions TEXT NULL;
ALTER TABLE enquiries
  MODIFY status ENUM('new','in_progress','resolved','closed') NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS assigned_to BIGINT UNSIGNED NULL;
ALTER TABLE enquiries ADD INDEX IF NOT EXISTS idx_enquiry_status_created (status,created_at,id);
ALTER TABLE enquiries ADD CONSTRAINT IF NOT EXISTS fk_enquiry_assigned_user
  FOREIGN KEY (assigned_to) REFERENCES users(id);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS last_login_at DATETIME(3) NULL,
  ADD COLUMN IF NOT EXISTS created_by BIGINT UNSIGNED NULL;
ALTER TABLE users ADD CONSTRAINT IF NOT EXISTS fk_user_created_by FOREIGN KEY (created_by) REFERENCES users(id);

CREATE TABLE IF NOT EXISTS inventory_adjustments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NULL,
  variant_id BIGINT UNSIGNED NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  previous_quantity DECIMAL(12,3) NULL,
  adjustment_quantity DECIMAL(12,3) NOT NULL,
  new_quantity DECIMAL(12,3) NOT NULL,
  reason VARCHAR(240) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES products(id),
  CONSTRAINT fk_inventory_variant FOREIGN KEY (variant_id) REFERENCES product_variants(id),
  CONSTRAINT fk_inventory_actor FOREIGN KEY (changed_by) REFERENCES users(id),
  CONSTRAINT chk_inventory_target CHECK ((product_id IS NULL) <> (variant_id IS NULL)),
  CONSTRAINT chk_inventory_nonnegative CHECK (previous_quantity >= 0 AND new_quantity >= 0),
  INDEX idx_inventory_product_created (product_id,created_at),
  INDEX idx_inventory_variant_created (variant_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_assets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  filename CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  media_type ENUM('product-image','category-image','brand-logo','offer-artwork','document') NOT NULL,
  storage_path VARCHAR(255) NOT NULL UNIQUE,
  original_name VARCHAR(180) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  sha256 CHAR(64) CHARACTER SET ascii NOT NULL,
  alt_text VARCHAR(250) NULL,
  uploaded_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_media_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id),
  INDEX idx_media_type_created (media_type,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  CONSTRAINT fk_admin_session_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_admin_session_user_live (user_id,revoked_at,expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiry_internal_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enquiry_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  note TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_enquiry_note_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id),
  CONSTRAINT fk_enquiry_note_author FOREIGN KEY (author_id) REFERENCES users(id),
  INDEX idx_enquiry_note_created (enquiry_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_asset_links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  media_asset_id BIGINT UNSIGNED NOT NULL,
  entity_type ENUM('product','variant','category','brand','offer','document') NOT NULL,
  entity_id BIGINT UNSIGNED NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  alt_text VARCHAR(250) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_media_link_asset FOREIGN KEY (media_asset_id) REFERENCES media_assets(id),
  UNIQUE KEY uq_media_entity_order (entity_type,entity_id,sort_order,media_asset_id),
  INDEX idx_media_entity_primary (entity_type,entity_id,is_primary)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS phase13_admin_migrations (
  version_name VARCHAR(120) NOT NULL PRIMARY KEY,
  checksum CHAR(64) CHARACTER SET ascii NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  source_profile VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
