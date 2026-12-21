# Migration 010 Verification Report

**Passed on the fresh disposable MariaDB copy on 20 December 2026.** Live Migration 010 remains unapplied and outside approval.

## Reviewed migration

- File: `database/migrations/010_booking_loyalty_banners.sql`
- SHA-256: `1F1DE7816A3876E7EDEB50DCD9F3EBFEC009AEDDC5AC4835A2ADB4CEAC8ED09E`
- SQL statements: 12
- Scope: extend `media_assets.media_type`; create `booking_schedule_mutex`, `bookings`, `booking_events`, `loyalty_members`, `loyalty_rewards`, `loyalty_redemptions`, `loyalty_transactions`, `loyalty_rules` and `homepage_banners`; insert one mutex row and a disabled verified-purchase-only loyalty rule.
- Expected named indexes: 8
- Expected named foreign keys: 13
- Expected CHECK constraints: 7
- Existing clone records affected by design: no update/delete statements; the media enum definition changes, and the two `INSERT IGNORE` statements initialize singleton rows.

The snapshot-derived copy is on the verified Migration 009 baseline and has no Migration 010 marker. The names `bookings` and `loyalty_transactions` already exist as empty legacy tables with incompatible definitions; the other seven canonical names are absent. The live port-3306 baseline contains no 010 marker. The clone-only runner preserves these legacy tables under explicit archive names before creating the nine canonical tables.

## Execution and preservation

The runner verified the original 904 entries, then started a separate 903-data-file copy named `probe-4f6cc86cfb` on 127.0.0.1 port 43324. It verified the 43-table baseline and existing Migration 009 checksum. A restricted account held SELECT, INSERT, CREATE, ALTER, INDEX and REFERENCES on the cloned application schema. A separate temporary account performed the two reviewed renames with source and destination permissions restricted to those tables.

The empty legacy tables `bookings` and `loyalty_transactions` were checked for their expected definitions and dependencies and preserved with the suffix `_legacy_pre010`. No original table was dropped. The verifier now sorts both sides of metadata comparisons consistently, including names with underscores.

## Verified results

| Check | Actual result |
|---|---|
| First execution and rerun | All 12 statements executed on each pass |
| Definitions | 9 InnoDB tables, 83 columns, 9 primary keys, 7 unique indexes, 8 named indexes, 13 foreign keys and 7 CHECK constraints |
| Negative inserts in a rolled-back transaction | 7 invalid CHECK rows rejected with 4025, orphan event with 1452 and duplicate key with 1062 |
| Data | Existing counts and checksums preserved, media enum expanded and both singleton defaults verified |
| Tracking | Original 009 unchanged, one matching 010 marker, no fabricated 001–006 entries |
| Repeat execution | Schema, existing records and migration history matched |
| Cleanup | Temporary accounts retired, baseline account and grant inventory matched |
| Rollback | [Physical restoration verified](DATABASE_ROLLBACK_VERIFICATION.md) |

The MariaDB rehearsal did not exercise the TiDB Cloud engine or public browser routes against the migrated copy. The later full browser regression passed locally against the original database and fixtures. Isolated TiDB compatibility and actual hosting remain separate acceptance items.

## Application workflow coverage boundary

The rehearsal evidence above proves migration execution, schema definitions, integrity constraints, repeated execution and physical clone restoration. The 29-case isolated integration suite covers the pre-010 base schema and owner/admin/staff authorization, not booking, loyalty or banner CRUD against a migrated database. Playwright booking/loyalty/banner cases use API fixtures and do not prove MariaDB persistence. Therefore persisted booking creation/status changes, loyalty enrollment/point adjustment/redemption, banner publication and their combined owner dashboard metrics remain **not verified** on the migrated clone. Do not infer application acceptance from the schema-only migration evidence. These checks are required before live migration approval.

[Migration evidence](screenshots/database-rehearsal/migration010-result.json)

See the [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) for the operator procedure and [local evidence summary](screenshots/database-rehearsal/fresh-rehearsal-summary.png).

## Superseding final safety verification — 20 December 2026

The approved exact logical dump was rechecked at 64,068 bytes and SHA-256 `b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`. It restored into a separate schema on the verified loopback clone at port 43324. All 36 table row counts, definitions, indexes, foreign keys and CHECK clauses matched the read-only pre-migration shape. Restore duration: 1,148 ms.

Migration 010 ran only on that restored test schema. All nine feature tables were created; all 12 statements completed in 255 ms. API requests authenticated as a generated owner verified booking creation, availability, duplicate/conflict prevention, confirmation, cancellation and history; loyalty registration, point adjustment, duplicate prevention, redemption and transaction history; banner creation, publication, expiry, unpublication and unsafe CTA rejection; actual dashboard booking/loyalty summaries, recent activity and unauthorized dashboard rejection. Data persisted after a complete MariaDB restart.

Rollback removed only the nine isolated feature tables and re-imported the exact SQL dump. The original 36-table shape and row counts matched; the Migration 010 marker was absent. Rollback plus restore took 1,255 ms, and temporary test accounts were retired. Machine evidence is [logical-restore-migration010-result.json](screenshots/database-rehearsal/logical-restore-migration010-result.json).

Latest complete checks: **197/197 unit**, **149/150 Playwright**, **17 passed / 11 skipped / 1 failed** in the configured DB integration suite, ESLint passed, production build passed, and `npm audit --audit-level=high` found zero vulnerabilities. The DB failure is a missing `admin_sessions` table in the configured legacy test schema; the 11 owner tests remained guarded and skipped. The Playwright failure expected an empty Blog state while the API rendered its database-unavailable state. Production smoke failed because readiness returned 503.

An approved attempt to start original MariaDB for a read-only administrator inventory failed. Its log reported an Aria checkpoint recovery failure and inability to open `mysql.plugin`. No repair, account/grant change, live DDL or live row modification was attempted. The 3306 account/grant inventory remains pending. The prior 376/376 result is historical, not the latest full regression result. **Live migration recommendation: NO-GO.**
