-- Add verified catalogue attributes without changing existing product records.
ALTER TABLE products
  ADD COLUMN product_code VARCHAR(100) NULL,
  ADD COLUMN sku VARCHAR(100) NULL,
  ADD COLUMN finish VARCHAR(100) NULL,
  ADD COLUMN surface_type VARCHAR(120) NULL,
  ADD COLUMN application VARCHAR(160) NULL,
  ADD COLUMN coverage VARCHAR(160) NULL,
  ADD INDEX idx_products_product_code (product_code),
  ADD INDEX idx_products_sku (sku),
  ADD INDEX idx_products_catalogue_order (status, created_at, id);

CREATE TABLE product_packaging_sizes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  product_id BIGINT UNSIGNED NOT NULL,
  size_label VARCHAR(80) NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id),
  UNIQUE (product_id, size_label),
  INDEX (product_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
