# Product details and asset data guide

Product pages at `/products/:slug` read the public product API. Only published products with an active brand and category are returned. Empty descriptions, missing images, missing prices and missing technical fields remain explicit; do not replace them with invented retail claims.

## Approved assets

Store optimized JPEG, PNG or WebP source files through the authenticated image workflow. Public media is served as UUID WebP files. Product gallery alt text must describe the supplied image. The API accepts a model only when an approved HTTPS `.glb` or `.gltf` URL is recorded. Model attribution and rights approval must be retained by the content owner. A model is optional; the UI has a generic category illustration fallback, labelled as illustration.

## Variants and product fields

Migration 002 supplies catalogue fields and package sizes. Migration 003 adds `product_variants` and `product_documents`. Variant rows remain draft until explicitly published. Record only verified size, shade name/code, hex preview, variant price and availability. A missing price is shown as “Price on enquiry”; no size based price calculation is performed. Product JSON specifications are allowlisted by the API. Product information and technical sections appear only when their source values exist.

Document rows allow PDF data sheets, safety sheets, brochures, application guides and warranties. Upload only manufacturer/client-approved PDFs; the public API returns HTTPS PDF URLs. No document is created by this phase.

## Enquiry and discovery

Enquiry links carry product ID, slug, name, brand, size, colour and variant code to the editable Contact draft. Favourites use the Phase 6 local storage. Comparison uses its existing three item context state and public catalogue query. Related items share a published category or brand; that relationship is catalogue discovery, not a chemical compatibility claim.

## Database

Apply 002, then 003 using the restricted application account and migration runner. Both are additive; neither inserts product records. Migration 003 has not been applied to the store database while MariaDB/credentials are unavailable.
