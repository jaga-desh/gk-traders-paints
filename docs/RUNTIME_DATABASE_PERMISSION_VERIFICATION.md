# Phase 13I runtime permission verification

**19 December 2026 · Approval D · Original MariaDB `127.0.0.1:3306`**

## Decision and evidence

The owner authorized only the missing table operations in the [43-table matrix](RUNTIME_DATABASE_PERMISSION_MATRIX.md) for the existing `gk_app@127.0.0.1` account on `gk_traders_paints`. The approved offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` remains immutable. The separate Approval D evidence is restricted to the current Windows user and SYSTEM at `D:\MariaDB_Backup_2026_12_19\phase13i-runtime-20261219-084827`. Its `before.json`, `applied.json`, `post-verification.json` and `rollback.sql` contain no passwords. The rollback file targets only Approval D additions. The snapshot records the nine-account, seven-schema-grant, 46-table-grant pre-change inventory and 266 table counts and checksums. It is a grant rollback aid, not a substitute for the full offline backup.

The reviewed operations came from `backend/src/models/admin-store.js`, `admin-management.js`, `backend/src/services/session-store.js`, `backend/src/controllers/images.js` and public store queries. No operation outside the approved matrix was added. DELETE was confined to eight association tables used to replace links or images. Audit records remain append-only to the runtime account, and staff records cannot be deleted by it.

## Isolated rehearsal and security

A disposable Migration 008 clone ran on loopback port 43320 at `D:\MariaDB_Backup_2026_12_19\phase13i-20261219-012000\clone`. Its exact client schema was `gk_test_phase13i_20261219`. The existing clone test account was reduced from schema DML to the original 27 table grants, then received precisely the reviewed additions. The resulting 36 table-grant entries had no schema or global privileges. No new account was created. Both existing admin verification scripts passed under this profile: **13/13 authentication checks** and **13/13 management groups**, zero failed or skipped. These cover login, role authorization, session revocation, catalogue and staff management, variants, media, documents, inventory, enquiries and audit persistence. Seven public API routes returned HTTP 200.

The scripts now use a separate cleanup connection only when the exact disposable schema, port, data directory, loopback bind and root identity match. That connection removes test fixtures; it does not broaden application runtime grants. A failed first authentication run left three isolated test users, which were identified by their integration fixture addresses and removed without touching the original instance. Both final reruns passed. A post-test clone-to-original comparison matched 41/43 raw table checksums and 43/43 table row projections after excluding only the expected creation/application timestamps on `roles` and `phase13_admin_migrations`. Those timestamps differ because the clone and original received Migration 008 at different times. No unexplained row drift remained.

Twelve negative probes on the clone were denied: system and administrator credential table reads, unrelated schema read, CREATE TABLE, ALTER TABLE, DROP TABLE, TRUNCATE TABLE, CREATE USER, GRANT, UPDATE and DELETE on audit records, and DELETE on users. Application authorization checks remained independent of SQL grants. No destructive probe ran on the original.

## Original grant application

Immediately before application, the original server identity, secure administrator login, 008 checksum, all existing grants and all 266 non-system table counts and checksums matched the protected baseline. Approval D added **56 specific operations across 27 tables**: nine SELECT, 24 INSERT, 15 UPDATE and eight DELETE operations. Nine tables gained their first grant entry. The resulting original inventory is **nine accounts, seven schema-grant rows and 55 table-grant rows**. The runtime account has 36 exact-schema table-grant entries, zero schema grants, zero global privileges and no GRANT OPTION. A post-change comparison with the earlier protected inventory matched all nine account identities and plugins, all seven schema-grant rows, and all 19 table-grant rows belonging to other accounts.

| Table | Added operations |
|---|---|
| `admin_role_permissions` | SELECT |
| `admin_sessions` | SELECT, INSERT, UPDATE |
| `audit_logs` | SELECT, INSERT |
| `brands`, `business_settings`, `categories`, `colours`, `colour_palettes`, `offers`, `products`, `product_documents`, `product_variants`, `users` | INSERT, UPDATE on each |
| `colour_products`, `offer_brands`, `offer_categories`, `offer_products`, `palette_colours`, `product_packaging_sizes` | INSERT, DELETE on each |
| `customers` | SELECT, INSERT, UPDATE |
| `enquiries` | UPDATE |
| `enquiry_internal_notes`, `inventory_adjustments`, `media_assets` | SELECT, INSERT on each |
| `media_asset_links` | SELECT, INSERT, UPDATE, DELETE |
| `phase13_admin_migrations` | SELECT |
| `product_images` | INSERT, UPDATE, DELETE |

The post-change query authenticated as `gk_app@127.0.0.1`, read the exact 008 marker and checksum, and matched every effective table permission to the matrix. Administrator metadata inspection confirmed the original **43 client tables, 377 columns, 140 indexes, 45 foreign keys and nine check constraints**. The restricted account's information-schema view shows only its 36 authorized tables, as expected. All **266/266** non-system table counts and extended checksums matched the pre-grant capture, and **296/296** base tables passed `CHECK TABLE`. The original 64 pre-008 client records and subsequent approved 008 metadata were therefore preserved across this grant-only operation. No client row or schema was edited under Approval D. Administrator access succeeded for the inventory and integrity checks. The guarded integration account passed seven database tests on its isolated schema.

## Application and local security

The frontend, API liveness, database readiness, categories, brands, products, offers, settings and phpMyAdmin login form returned HTTP 200. An unauthenticated admin dashboard request returned HTTP 401. The production preview smoke passed with zero browser errors and kept the known optional blog unavailable state. Three follow-up phpMyAdmin login page requests returned HTTP 200 in 1292, 649 and 505 ms, and the current Apache error-log tail had no related error. The earlier isolated eight-second timeout was not reproduced. This does not establish a latency guarantee.

No live owner login or admin write was attempted. The blog query still references `blog_posts.status` while the table uses `is_published`; it requires a separately approved application correction. No phpMyAdmin configuration, owner credential, original client record or database schema was changed under Approval D.

## Rollback and remaining gates

If Approval D grants must be withdrawn, first pause admin writes and take a fresh grant and data inventory. Verify the original instance and current grants against `post-verification.json`. Review `rollback.sql` in the protected evidence directory; it contains REVOKE statements for only the 56 added table operations. Execute it with an authorized administrator under a separate change approval, then verify the nine-account, seven-schema-grant, 46-table-grant baseline and application behavior. Do not restore the pre008 offline backup merely to reverse permissions: it predates Migration 008 and later writes. A full restore requires its own outage approval and reconciliation of later records.

Live owner authentication, authorized end-to-end admin writes and deployment remain separate gates. [Phase 13I](PHASE_13I_REPORT.md) records the final regression results and the Phase 13J approval request.

## Phase 13J account availability

Read-only inventory found one active `admin` user, no `owner` or `super_admin` users, and no current sessions. Phase 13J owner verification stopped as instructed. No login, user creation, password reset or grant change occurred. A separate account designation/provisioning approval is needed before supervised live owner login.
