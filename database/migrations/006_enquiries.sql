-- Additive public enquiry intake. Preserve all existing customer and enquiry records.
ALTER TABLE enquiries
  MODIFY phone VARCHAR(25) NULL,
  ADD COLUMN reference VARCHAR(32) NULL AFTER id,
  ADD COLUMN request_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER reference,
  ADD COLUMN request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER request_key,
  ADD COLUMN preferred_contact_method ENUM('phone','email','whatsapp') NULL AFTER email,
  ADD COLUMN enquiry_type VARCHAR(40) NULL AFTER preferred_contact_method,
  ADD COLUMN alternative_contact VARCHAR(254) NULL AFTER enquiry_type,
  ADD COLUMN preferred_contact_time VARCHAR(120) NULL AFTER alternative_contact,
  ADD COLUMN project_details TEXT NULL AFTER preferred_contact_time,
  ADD COLUMN offer_id BIGINT UNSIGNED NULL AFTER product_id,
  ADD COLUMN context_json JSON NULL AFTER project_details,
  ADD UNIQUE KEY uq_enquiries_reference (reference),
  ADD UNIQUE KEY uq_enquiries_request_key (request_key),
  ADD CONSTRAINT fk_enquiries_offer FOREIGN KEY (offer_id) REFERENCES offers(id),
  ADD CONSTRAINT ck_enquiries_contact CHECK (preferred_contact_method IS NULL OR
    (preferred_contact_method='email' AND email IS NOT NULL) OR
    (preferred_contact_method IN ('phone','whatsapp') AND phone IS NOT NULL));
