-- Additive Phase 8 migration. Existing colours remain private until reviewed and published.
ALTER TABLE colours
  ADD COLUMN slug VARCHAR(160) NULL,
  ADD COLUMN family VARCHAR(120) NULL,
  ADD COLUMN finish VARCHAR(100) NULL,
  ADD COLUMN status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  ADD UNIQUE KEY colour_public_slug (slug),
  ADD INDEX colour_public_status (status, family, brand_id);

-- Store operator creates links only after checking manufacturer/product documentation.
CREATE TABLE colour_products (
  colour_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (colour_id, product_id),
  FOREIGN KEY (colour_id) REFERENCES colours(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
