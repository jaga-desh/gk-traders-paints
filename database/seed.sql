-- Applied in one transaction by the setup runner. Never update existing rows.
START TRANSACTION;
INSERT INTO roles (code) SELECT 'admin' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE code = 'admin');
INSERT INTO roles (code) SELECT 'staff' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE code = 'staff');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Interior Paints', 'interior-paints', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'interior-paints' OR name = 'Interior Paints');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Exterior Paints', 'exterior-paints', 2 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'exterior-paints' OR name = 'Exterior Paints');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Waterproofing', 'waterproofing', 3 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'waterproofing' OR name = 'Waterproofing');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Wood Coatings', 'wood-coatings', 4 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'wood-coatings' OR name = 'Wood Coatings');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Metal Paints', 'metal-paints', 5 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'metal-paints' OR name = 'Metal Paints');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Putty', 'putty', 6 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'putty' OR name = 'Putty');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Primer', 'primer', 7 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'primer' OR name = 'Primer');
INSERT INTO categories (name, slug, sort_order)
SELECT 'Brushes and Tools', 'brushes-and-tools', 8 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'brushes-and-tools' OR name = 'Brushes and Tools');
INSERT INTO brands (name, slug)
SELECT 'Asian Paints', 'asian-paints' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'asian-paints' OR name = 'Asian Paints');
INSERT INTO brands (name, slug)
SELECT 'Berger Paints', 'berger' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'berger' OR name IN ('Berger Paints', 'Berger'));
INSERT INTO brands (name, slug)
SELECT 'Nerolac', 'nerolac' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'nerolac' OR name = 'Nerolac');
INSERT INTO brands (name, slug)
SELECT 'Indigo Paints', 'indigo' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'indigo' OR name IN ('Indigo Paints', 'Indigo'));
INSERT INTO brands (name, slug)
SELECT 'Birla White', 'birla-white' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'birla-white' OR name = 'Birla White');
INSERT INTO brands (name, slug)
SELECT 'Dr. Fixit', 'dr-fixit' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM brands WHERE slug = 'dr-fixit' OR name = 'Dr. Fixit');
COMMIT;
