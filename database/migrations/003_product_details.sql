-- Apply after 002_product_catalogue_fields.sql. Additive Phase 7 public detail data.
ALTER TABLE brands
  ADD COLUMN public_description TEXT NULL,
  ADD COLUMN approved_logo_path VARCHAR(255) NULL;

ALTER TABLE products
  ADD COLUMN approved_model_path VARCHAR(255) NULL,
  ADD COLUMN model_alt_text VARCHAR(250) NULL;

CREATE TABLE product_variants (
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
  UNIQUE (product_id, variant_code),
  INDEX (product_id, status, sort_order),
  CHECK (price_inr IS NULL OR price_inr >= 0),
  CHECK (colour_hex IS NULL OR colour_hex REGEXP '^#[0-9a-fA-F]{6}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  kind ENUM('technical-data','safety-data','brochure','application-guide','warranty') NOT NULL,
  document_path VARCHAR(255) NOT NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id),
  INDEX (product_id, status, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
