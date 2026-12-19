# Runtime database permission matrix

**19 December 2026 — Original gk_app@127.0.0.1 on gk_traders_paints**

Approval D applied the reviewed missing operations on 19 December 2026 after isolated rehearsal. The `Existing` column records the pre-Approval D state; `Missing` records the **approved additions now applied**. The account now has 36 table-grant entries, zero schema grants and zero global privileges. This matrix covers all 43 live base tables. Required operations follow the current admin and public API code. They are table scoped and exclude GRANT OPTION, DELETE on business records, DDL, unrelated schemas and global permissions. Empty means no current workflow needs a grant. See [verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md).

| Table | Before Approval D | Required and current | Added under Approval D | Purpose |
|---|---|---|---|---|
| `admins` | — | — | — | No current workflow |
| `admin_role_permissions` | — | Select | Select | Role checks |
| `admin_sessions` | — | Select, Insert, Update | Select, Insert, Update | Persistent login and revocation |
| `audit_logs` | — | Select, Insert | Select, Insert | Audit trail |
| `blog_categories` | Select | Select | — | Existing public read |
| `blog_posts` | Select | Select | — | Existing public read |
| `bookings` | — | — | — | No current workflow |
| `brands` | Select | Select, Insert, Update | Insert, Update | Brand management |
| `business_settings` | Select | Select, Insert, Update | Insert, Update | Store settings |
| `categories` | Select | Select, Insert, Update | Insert, Update | Category management |
| `colours` | Select | Select, Insert, Update | Insert, Update | Manufacturer colours |
| `colour_collections` | Select | Select | — | Existing public read |
| `colour_collection_items` | Select | Select | — | Existing public read |
| `colour_palettes` | Select | Select, Insert, Update | Insert, Update | Palette management |
| `colour_products` | Select | Select, Insert, Delete | Insert, Delete | Colour to product associations |
| `comparison_gallery` | — | — | — | No current workflow |
| `customers` | — | Select, Insert, Update | Select, Insert, Update | Customer management |
| `enquiries` | Select, Insert | Select, Insert, Update | Update | Customer enquiries and assignments |
| `enquiry_internal_notes` | — | Select, Insert | Select, Insert | Enquiry notes |
| `inventory_adjustments` | — | Select, Insert | Select, Insert | Inventory history |
| `loyalty_accounts` | — | — | — | No current workflow |
| `loyalty_transactions` | — | — | — | No current workflow |
| `media_assets` | — | Select, Insert | Select, Insert | Media uploads |
| `media_asset_links` | — | Select, Insert, Update, Delete | Select, Insert, Update, Delete | Media associations |
| `offers` | Select | Select, Insert, Update | Insert, Update | Offer management |
| `offer_brands` | Select | Select, Insert, Delete | Insert, Delete | Offer to brand associations |
| `offer_categories` | Select | Select, Insert, Delete | Insert, Delete | Offer to category associations |
| `offer_products` | Select | Select, Insert, Delete | Insert, Delete | Offer to product associations |
| `palette_colours` | Select | Select, Insert, Delete | Insert, Delete | Palette membership |
| `phase12_schema_reconciliations` | Select | Select | — | Existing public read |
| `phase13_admin_migrations` | — | Select | Select | Admin schema readiness |
| `products` | Select | Select, Insert, Update | Insert, Update | Product management |
| `product_documents` | Select | Select, Insert, Update | Insert, Update | Manufacturer documents |
| `product_images` | Select | Select, Insert, Update, Delete | Insert, Update, Delete | Product image associations |
| `product_packaging_sizes` | Select | Select, Insert, Delete | Insert, Delete | Product packaging |
| `product_sizes` | Select | Select | — | Existing public read |
| `product_variants` | Select | Select, Insert, Update | Insert, Update | Variant and stock management |
| `rewards` | — | — | — | No current workflow |
| `roles` | Select | Select | — | Existing public read |
| `schema_migrations` | Select | Select | — | Existing public read |
| `users` | Select | Select, Insert, Update | Insert, Update | Staff and credentials |
| `visualizer_uploads` | — | — | — | No current workflow |
| `website_settings` | Select | Select | — | Existing public read |

## Permission boundary

The `Added under Approval D` cells are historical change evidence. Each operation was granted only on its named table, retaining the earlier public reads and enquiry INSERT. There were 27 changed tables and nine new table-grant entries. The admin APIs also enforce application roles and session checks. Database grants alone do not authorize an owner login.

The public catalogue, categories, brands, offers and database readiness return HTTP 200. The runtime account now reads `phase13_admin_migrations` and its exact effective table privileges match the required column. The 13 isolated management groups passed under this table-level profile. Live owner authentication and authorized end-to-end admin writes remain unverified. Write tests remain limited to isolated databases.

The optional blog feed is a separate query compatibility issue. `blog_posts` has `is_published` while the current query uses `status`. Its existing SELECT grant is sufficient once that application query is corrected. Migration 008 does not alter this table.

Source reviewed in `backend/src/models/admin-store.js`, `admin-management.js`, `backend/src/services/session-store.js`, `backend/src/controllers/images.js` and `backend/src/models/store.js`. The original grant inventory and every table in this matrix were verified after application.
