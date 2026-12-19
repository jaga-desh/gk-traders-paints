# Database relationships

The [baseline](../database/migrations/001_initial.sql) uses InnoDB, utf8mb4, numeric primary keys, timestamps, unique constraints, indexes and foreign keys. The schema snapshot is identical to migration 001. A Vitest check detects drift.

| Area | Relationships |
| --- | --- |
| Access | roles → users → audit_logs. A user can author blog_posts and update business_settings. |
| Catalogue | categories and brands → products → product_images. Offers may target a product. |
| Inspiration | brands → colours. palette_colours links colours and colour_palettes and fixes their order. |
| Customers | customers → bookings and enquiries. An enquiry may reference a product or arrive before a customer account exists. |
| Rewards | customers → loyalty_accounts → loyalty_transactions. reward_redemptions links an account and reward. The ledger can link to a redemption in the same account and an acting user. |
| Operations | schema_migrations stores each applied filename and normalized SQL SHA-256 checksum. |

## Data changes

Keep applied migration files immutable. Add a numbered file using the same naming convention for subsequent changes. End each statement with a semicolon at the end of its line. The setup runner deliberately disables multi-statement connections. Review new migrations and take backups before execution. DDL has implicit commits. If setup fails during DDL, stop and inspect the schema before attempting repair.

The seed uses a transaction and inserts only missing reference rows. Administrator creation writes the user and audit record in one transaction. Future loyalty changes must lock the account, use unique request keys and commit ledger, redemption and balance updates together. Keep timestamps in UTC. Do not store secrets in business_settings.

## Phase 12 live verification

MariaDB 10.4.32 is available and loopback-bound. Before reconciliation, the client schema had 23 InnoDB tables using `utf8mb4_unicode_ci`, with legacy structures such as `admins` vs `users`, `website_settings` vs `business_settings`, `is_active` vs `status`, existing `products.sku`, `colours.family`, and legacy offer/enquiry fields. The live schema and restored backup matched across all 23 original tables before migration. Corrected Migration 007, including product variants/documents, was approved and applied to this profile; its checksum is recorded in the separate reconciliation tracker. Canonical migration history 001–006 remains unknown and unstamped. Readiness now returns HTTP 200. See [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md) for preserved legacy relationships and verified results.
## Phase 11 enquiries

Migration `006_enquiries.sql` preserves existing enquiries and adds nullable unique public references, unique request keys and request hashes, preferred contact method, enquiry type, optional project context JSON and an optional foreign key to a published offer. New rows can have email without phone when email is the preferred method. Existing customer links, product links and internal statuses remain intact. The API verifies submitted product and offer IDs before inserting, and one request key maps to one persisted enquiry. No customer or enquiry fixture is inserted by the migration. Readiness now includes migration 006.

## Phase 10 offers

Migration `005_offers.sql` preserves the existing nullable `offers.product_id` primary association and adds `offer_products`, `offer_brands` and `offer_categories` link tables with foreign keys to published catalogue entities. The API checks publication status before returning applicable products. Canonical migration 005 remains unstamped on the live legacy profile because its prior application history is unknown; Migration 007 added the compatible offer structures without claiming that history. No offers are seeded or published. See [schema reconciliation](DATABASE_SCHEMA_RECONCILIATION.md).

## Administration, accounts and media

Migration 008 added permission metadata, stock fields, enquiry assignment, user profile fields, inventory adjustments, media assets and an administration tracker. Migration 009 added a unique username and optional contact email. Both migrations are recorded on the original installation. Existing administrator passwords were preserved.

On TiDB Cloud, media_chunks.asset_id refers to media_assets.id. A composite primary key orders binary pieces within each asset. Each upload commits with its media metadata and audit record. The cloud-only table is absent from the local MariaDB profile. See [architecture](ARCHITECTURE.md).
