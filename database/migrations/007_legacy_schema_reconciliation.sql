-- Additive adapter for the audited XAMPP legacy profile only.
-- Do not run through db:setup or against a client schema until separately reviewed.
-- Every statement is restart-aware. MariaDB DDL commits implicitly.

ALTER TABLE roles
  ADD COLUMN IF NOT EXISTS id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE FIRST,
  ADD COLUMN IF NOT EXISTS code VARCHAR(32) NULL;
UPDATE roles SET code=role_key WHERE code IS NULL;
ALTER TABLE roles ADD UNIQUE INDEX IF NOT EXISTS uq_roles_code (code);

CREATE TABLE IF NOT EXISTS schema_migrations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  version_name VARCHAR(120) NOT NULL UNIQUE,
  checksum CHAR(64) CHARACTER SET ascii NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS status ENUM('active','hidden') NOT NULL DEFAULT 'active';
UPDATE categories SET status=IF(is_active=1,'active','hidden');
ALTER TABLE categories ADD INDEX IF NOT EXISTS idx_categories_status_sort (status,sort_order);

ALTER TABLE brands
  ADD COLUMN IF NOT EXISTS slug VARCHAR(140) NULL,
  ADD COLUMN IF NOT EXISTS status ENUM('active','hidden') NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS logo_path VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS public_description TEXT NULL,
  ADD COLUMN IF NOT EXISTS approved_logo_path VARCHAR(255) NULL;
UPDATE brands SET status=IF(is_active=1,'active','hidden'),
  slug=CASE LOWER(name)
    WHEN 'asian paints' THEN 'asian-paints'
    WHEN 'berger paints' THEN 'berger'
    WHEN 'berger' THEN 'berger'
    WHEN 'nerolac' THEN 'nerolac'
    WHEN 'indigo paints' THEN 'indigo'
    WHEN 'indigo' THEN 'indigo'
    WHEN 'birla white' THEN 'birla-white'
    WHEN 'dr. fixit' THEN 'dr-fixit'
    ELSE CONCAT('legacy-brand-',id) END
WHERE slug IS NULL;
ALTER TABLE brands ADD UNIQUE INDEX IF NOT EXISTS uq_brands_slug (slug);
ALTER TABLE brands ADD INDEX IF NOT EXISTS idx_brands_status_name (status,name);

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS slug VARCHAR(200) NULL,
  ADD COLUMN IF NOT EXISTS product_code VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS finish VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS surface_type VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS coverage VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS price_inr DECIMAL(12,2) NULL,
  ADD COLUMN IF NOT EXISTS specifications JSON NULL,
  ADD COLUMN IF NOT EXISTS status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS approved_model_path VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS model_alt_text VARCHAR(250) NULL;
UPDATE products SET slug=CONCAT('legacy-product-',id),
  status=IF(is_active=1,'draft','archived'),
  surface_type=COALESCE(surface_type,NULL),
  coverage=CASE WHEN coverage_per_litre IS NULL THEN NULL ELSE CONCAT(coverage_per_litre,' per litre') END,
  specifications=CASE WHEN technical_specifications IS NULL THEN NULL ELSE JSON_OBJECT('legacyTechnicalSpecifications',technical_specifications) END
WHERE slug IS NULL;
ALTER TABLE products ADD UNIQUE INDEX IF NOT EXISTS uq_products_slug (slug);
ALTER TABLE products ADD INDEX IF NOT EXISTS idx_products_public_status (status,category_id,brand_id);
ALTER TABLE products ADD INDEX IF NOT EXISTS idx_products_catalogue_created (status,created_at,id);

CREATE TABLE IF NOT EXISTS product_packaging_sizes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  product_id BIGINT UNSIGNED NOT NULL,
  size_label VARCHAR(80) NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id),
  UNIQUE KEY uq_product_packaging_size (product_id,size_label),
  INDEX idx_packaging_product_order (product_id,sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO product_packaging_sizes (product_id,size_label,sort_order)
  SELECT product_id,label,sort_order FROM product_sizes;

CREATE TABLE IF NOT EXISTS product_variants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_code VARCHAR(140) NOT NULL,
  size_label VARCHAR(80) NULL,
  colour_name VARCHAR(140) NULL,
  shade_code VARCHAR(100) NULL,
  colour_hex CHAR(7) CHARACTER SET ascii NULL,
  image_path VARCHAR(255) NULL,
  price_inr DECIMAL(12,2) NULL,
  availability VARCHAR(100) NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id),
  UNIQUE KEY uq_product_variant_code (product_id,variant_code),
  INDEX idx_product_variant_public_order (product_id,status,sort_order),
  CHECK (price_inr IS NULL OR price_inr >= 0),
  CHECK (colour_hex IS NULL OR colour_hex REGEXP '^#[0-9a-fA-F]{6}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  kind ENUM('technical-data','safety-data','brochure','application-guide','warranty') NOT NULL,
  document_path VARCHAR(255) NOT NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id),
  INDEX idx_product_document_public_order (product_id,status,sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE product_images
  ADD COLUMN IF NOT EXISTS image_path VARCHAR(255) NULL;
UPDATE product_images SET image_path=CASE
  WHEN image_url REGEXP '^[a-fA-F0-9-]{36}\\.webp$' THEN image_url ELSE NULL END
WHERE image_path IS NULL;
ALTER TABLE product_images ADD INDEX IF NOT EXISTS idx_product_images_path_order (product_id,sort_order,id);

ALTER TABLE colours
  ADD COLUMN IF NOT EXISTS slug VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS code VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS hex_value CHAR(7) CHARACTER SET ascii NULL,
  ADD COLUMN IF NOT EXISTS brand_id BIGINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS finish VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft';
UPDATE colours SET code=CONCAT('legacy-',id),hex_value=hex_code,
  slug=CONCAT('legacy-shade-',id),status='draft' WHERE code IS NULL OR hex_value IS NULL OR slug IS NULL;
ALTER TABLE colours ADD UNIQUE INDEX IF NOT EXISTS uq_colours_public_slug (slug);
ALTER TABLE colours ADD INDEX IF NOT EXISTS idx_colours_public_status (status,family,brand_id);
ALTER TABLE colours ADD CONSTRAINT IF NOT EXISTS fk_colours_brand_reconcile FOREIGN KEY (brand_id) REFERENCES brands(id);

CREATE TABLE IF NOT EXISTS colour_palettes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS palette_colours (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  palette_id BIGINT UNSIGNED NOT NULL,
  colour_id BIGINT UNSIGNED NOT NULL,
  position_index SMALLINT UNSIGNED NOT NULL,
  FOREIGN KEY (palette_id) REFERENCES colour_palettes(id),
  FOREIGN KEY (colour_id) REFERENCES colours(id),
  UNIQUE KEY uq_palette_colour (palette_id,colour_id),
  UNIQUE KEY uq_palette_position (palette_id,position_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO colour_palettes (id,name,slug,status)
  SELECT id,name,slug,'draft' FROM colour_collections;
INSERT IGNORE INTO palette_colours (palette_id,colour_id,position_index)
  SELECT collection_id,colour_id,sort_order FROM colour_collection_items;
CREATE TABLE IF NOT EXISTS colour_products (
  colour_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (colour_id,product_id),
  FOREIGN KEY (colour_id) REFERENCES colours(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS slug VARCHAR(200) NULL,
  ADD COLUMN IF NOT EXISTS details TEXT NULL,
  ADD COLUMN IF NOT EXISTS offer_type VARCHAR(40) NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS discount_type ENUM('percentage','fixed','none') NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS discount_value DECIMAL(12,2) NULL,
  ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS minimum_purchase_inr DECIMAL(12,2) NULL,
  ADD COLUMN IF NOT EXISTS maximum_discount_inr DECIMAL(12,2) NULL,
  ADD COLUMN IF NOT EXISTS redemption_instructions TEXT NULL,
  ADD COLUMN IF NOT EXISTS exclusions TEXT NULL,
  ADD COLUMN IF NOT EXISTS eligibility TEXT NULL,
  ADD COLUMN IF NOT EXISTS availability_conditions TEXT NULL,
  ADD COLUMN IF NOT EXISTS image_path VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS preview_upcoming BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS starts_at DATETIME NULL,
  ADD COLUMN IF NOT EXISTS ends_at DATETIME NULL,
  ADD COLUMN IF NOT EXISTS status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft';
UPDATE offers SET details=description,
  slug=CONCAT('legacy-offer-',id),
  image_path=CASE WHEN image_url REGEXP '^[a-fA-F0-9-]{36}\\.webp$' THEN image_url ELSE NULL END,
  starts_at=CASE WHEN valid_from IS NULL THEN NULL ELSE CONCAT(valid_from,' 00:00:00') END,
  ends_at=CASE WHEN valid_until IS NULL THEN NULL ELSE CONCAT(valid_until,' 23:59:59') END,
  status='draft'
WHERE slug IS NULL;
ALTER TABLE offers ADD UNIQUE INDEX IF NOT EXISTS uq_offers_reconciled_slug (slug);
ALTER TABLE offers ADD INDEX IF NOT EXISTS idx_offers_reconciled_public (status,featured,starts_at,ends_at);
CREATE TABLE IF NOT EXISTS offer_products (
  offer_id BIGINT UNSIGNED NOT NULL, product_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id,product_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id), FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS offer_brands (
  offer_id BIGINT UNSIGNED NOT NULL, brand_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id,brand_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id), FOREIGN KEY (brand_id) REFERENCES brands(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS offer_categories (
  offer_id BIGINT UNSIGNED NOT NULL, category_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id,category_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id), FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE enquiries
  MODIFY phone VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS reference VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS request_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ADD COLUMN IF NOT EXISTS request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ADD COLUMN IF NOT EXISTS preferred_contact_method ENUM('phone','email','whatsapp') NULL,
  ADD COLUMN IF NOT EXISTS alternative_contact VARCHAR(254) NULL,
  ADD COLUMN IF NOT EXISTS preferred_contact_time VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS project_details TEXT NULL,
  ADD COLUMN IF NOT EXISTS product_id BIGINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS offer_id BIGINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS context_json JSON NULL;
ALTER TABLE enquiries ADD UNIQUE INDEX IF NOT EXISTS uq_enquiries_reference (reference);
ALTER TABLE enquiries ADD UNIQUE INDEX IF NOT EXISTS uq_enquiries_request_key (request_key);
ALTER TABLE enquiries ADD CONSTRAINT IF NOT EXISTS fk_enquiries_product_reconcile FOREIGN KEY (product_id) REFERENCES products(id);
ALTER TABLE enquiries ADD CONSTRAINT IF NOT EXISTS fk_enquiries_offer_reconcile FOREIGN KEY (offer_id) REFERENCES offers(id);

CREATE TABLE IF NOT EXISTS business_settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  setting_key VARCHAR(120) NOT NULL UNIQUE,
  setting_value JSON NOT NULL,
  updated_by BIGINT UNSIGNED NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO business_settings (setting_key,setting_value)
  SELECT setting_key,JSON_QUOTE(setting_value) FROM website_settings WHERE is_public=1;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  role_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash CHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM('active','disabled') NOT NULL DEFAULT 'active',
  FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO users (id,role_id,email,password_hash,status,created_at,updated_at)
  SELECT a.id,r.id,a.email,LEFT(a.password_hash,60),IF(a.is_active=1,'active','disabled'),a.created_at,a.updated_at
  FROM admins a JOIN roles source_role ON source_role.role_key=a.role_key
  JOIN roles r ON r.code=IF(source_role.role_key='owner','admin',source_role.role_key)
  WHERE CHAR_LENGTH(a.password_hash)>=60;

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS actor_id BIGINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS action_name VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS resource_type VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS resource_id BIGINT UNSIGNED NULL;
UPDATE audit_logs SET action_name=action,resource_type=entity_type,
  resource_id=CASE WHEN entity_id REGEXP '^[0-9]+$' THEN CAST(entity_id AS UNSIGNED) ELSE NULL END
WHERE action_name IS NULL;

CREATE TABLE IF NOT EXISTS phase12_schema_reconciliations (
  version_name VARCHAR(120) NOT NULL PRIMARY KEY,
  checksum CHAR(64) CHARACTER SET ascii NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  source_profile VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
