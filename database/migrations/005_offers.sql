-- Additive offer publication and catalogue relationships. Existing promotions stay unpublished
-- unless their existing published status and validity dates already make them eligible.
ALTER TABLE offers
  ADD COLUMN slug VARCHAR(200) NULL AFTER id,
  ADD COLUMN offer_type VARCHAR(40) NOT NULL DEFAULT 'general' AFTER title,
  ADD COLUMN discount_type ENUM('percentage','fixed','none') NOT NULL DEFAULT 'none' AFTER offer_type,
  ADD COLUMN discount_value DECIMAL(12,2) NULL AFTER discount_type,
  ADD COLUMN coupon_code VARCHAR(80) NULL AFTER discount_value,
  ADD COLUMN minimum_purchase_inr DECIMAL(12,2) NULL AFTER coupon_code,
  ADD COLUMN maximum_discount_inr DECIMAL(12,2) NULL AFTER minimum_purchase_inr,
  ADD COLUMN terms TEXT NULL AFTER maximum_discount_inr,
  ADD COLUMN redemption_instructions TEXT NULL AFTER terms,
  ADD COLUMN exclusions TEXT NULL AFTER redemption_instructions,
  ADD COLUMN eligibility TEXT NULL AFTER exclusions,
  ADD COLUMN availability_conditions TEXT NULL AFTER eligibility,
  ADD COLUMN image_path VARCHAR(255) NULL AFTER availability_conditions,
  ADD COLUMN featured BOOLEAN NOT NULL DEFAULT FALSE AFTER image_path,
  ADD COLUMN preview_upcoming BOOLEAN NOT NULL DEFAULT FALSE AFTER featured;

UPDATE offers SET slug = CONCAT('offer-', id) WHERE slug IS NULL;
ALTER TABLE offers MODIFY slug VARCHAR(200) NOT NULL, ADD UNIQUE KEY uq_offers_slug (slug),
  ADD INDEX ix_offers_public (status, featured, starts_at, ends_at),
  ADD CONSTRAINT ck_offer_discount CHECK (
    (discount_type='none' AND discount_value IS NULL) OR
    (discount_type='percentage' AND discount_value>0 AND discount_value<=100) OR
    (discount_type='fixed' AND discount_value>0)
  ),
  ADD CONSTRAINT ck_offer_minimum CHECK (minimum_purchase_inr IS NULL OR minimum_purchase_inr>=0),
  ADD CONSTRAINT ck_offer_maximum CHECK (maximum_discount_inr IS NULL OR maximum_discount_inr>0);

CREATE TABLE offer_products (
  offer_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id, product_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE offer_brands (
  offer_id BIGINT UNSIGNED NOT NULL,
  brand_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id, brand_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
  FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE offer_categories (
  offer_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (offer_id, category_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
