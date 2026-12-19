# Phase 12 — Backend integration and database reconciliation

**Status: complete.** Corrected Migration 007 was applied to the approved live schema and independently verified. API liveness and genuine database readiness both return HTTP 200. Phase 13 has not started.

## Live migration and preservation

- Target: local MariaDB 10.4.32, `gk_traders_paints`, bound to `127.0.0.1:3306`.
- Approved file: `database/migrations/007_legacy_schema_reconciliation.sql`; SHA-256 `FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0`.
- Pre-migration backup: `%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-191935.sql`; 31,792 bytes; SHA-256 `B95C27ABC4CAA80C811A6CABA81819E87B46DD69D0D6C55BF164EE3F7A40C1B3`. Restore to `gk_test_liveverify_20261217_191935` succeeded. The live schema matched the pre-migration baseline across all 23 tables, columns, indexes, constraints, foreign keys and row counts.
- Only Migration 007 was applied. Its 52 statements completed. The first post-check correctly stopped before recording the reconciliation marker because MariaDB reports nullable `enquiries.phone` with `DEFAULT NULL`; the reviewed type remained `varchar(32)`. The check was corrected to account for this MariaDB metadata representation.
- An additional full-column comparison found that the backfill updates had advanced the automatic `updated_at` timestamps for six brands and twelve colours. Those 18 timestamp values were restored from the verified pre-migration snapshot under a write lock. All original column values now match the backup exactly.
- Final verification confirms all 23 original table row counts, primary-key sets, original column values, indexes and constraints are preserved. The only original-column definition change is the approved `enquiries.phone` nullability change (`varchar(32) NOT NULL` to `varchar(32) NULL`). New canonical structures, including `product_variants` and `product_documents`, match the isolated-tested schema.
- Migration 007 is recorded in `phase12_schema_reconciliations` with the approved checksum. `schema_migrations` remains empty. Migrations 001–006 have **unknown legacy application history** and were not stamped or run.

## Runtime account and live APIs

The private runtime configuration uses `gk_app`, not root. Authentication and API reads were verified after the migration. Runtime privileges remain schema/table scoped with no global DDL or account-management privileges; read access was added only for the canonical tables needed by readiness, catalogue, colour, offers, settings and authentication. Existing enquiry insertion access remains table scoped. The runtime credential was rotated and was not included in reports or screenshots.

Live HTTP results:

| Endpoint | Result |
|---|---|
| `/api/health` | 200 |
| `/api/health/ready` | 200; database query and reconciliation marker verified |
| `/api/categories` | 200; 8 database records |
| `/api/brands` | 200; 6 database records, including Berger Paints (`berger`) and Indigo Paints (`indigo`) |
| `/api/products` | 200; accurate empty published catalogue |
| `/api/products/nonexistent-phase12-check` | 404 |
| `/api/colours`, `/api/palettes`, `/api/offers` | 200; accurate empty published results |
| `/api/settings` | 200; `directory: database` |
| `/api/auth/login` with a nonexistent test identity | 401; live users/roles query returns the uniform invalid-credentials response |

No fictional product, price, offer, colour, customer or enquiry was added to the live database. Runtime SELECT access to the empty `product_variants` and `product_documents` tables was directly verified. Product variant/document reads, enquiry persistence/idempotency, and successful stored-user login plus admin-session authorization were verified with temporary records on the isolated restored clone; cleanup removed all test fixtures. Live product detail records and successful owner login were not available to test because the live product catalogue is empty and no owner password was supplied. The legacy blog feed remains unavailable pending its own schema compatibility work.

## Verification

| Check | Result |
|---|---:|
| Unit tests | 107/107 passed |
| Playwright | 112/112 passed; natural exit code 0; catalogue suite 10/10 |
| Isolated database integration | 7/7 passed |
| ESLint | Passed; zero warnings |
| Production build | Passed |
| Production smoke | Passed; liveness 200, readiness 200, zero browser errors |
| Runtime diagnostic | MariaDB reachable, `gk_app` authenticated, 007 checksum verified |
| Live full-column and schema verification | Passed across all 23 original tables |

Automated test total: **226/226** (107 unit + 112 Playwright + 7 database integration).

Captured sanitized evidence is under [screenshots/phase-12](screenshots/phase-12), including live readiness, database-backed APIs, reconciliation checksum, isolated migration checks, integration tests, production smoke, and 390px/1440px website and Contact captures. Earlier `*-503` screenshots are preserved as historical pre-migration evidence; the current `*-200` captures supersede them.

## Remaining limitations and next phase

- The legacy database has no historical evidence for migrations 001–006. Their status remains unknown; they are intentionally not marked as applied.
- Existing legacy category names and slugs remain intact and do not fully match the approved reference taxonomy. Do not rewrite those IDs or names without a separately reviewed mapping.
- No approved live product, published shade, palette, offer or public business setting exists; the site continues to show honest empty states.
- The blog feed still needs a separate compatibility review. Live customer enquiry persistence was deliberately not tested with a fabricated client record.

Phase 12 acceptance is complete for the approved database reconciliation and verified runtime foundation. Phase 13 has not been started; review its business-data and taxonomy inputs before beginning it.
