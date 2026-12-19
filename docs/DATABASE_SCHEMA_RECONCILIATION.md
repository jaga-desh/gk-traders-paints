## Current reconciliation decision, 19 December 2026

Approval C applied Migration 008 to the original with the verified checksum. The original now has 43 application tables, 377 columns, 140 indexes, 131 constraints, 45 foreign keys and nine checks. All 64 preexisting client rows retained their original-column values. The 007 reconciliation marker remains, the 008 admin marker is present once, and canonical 001–006 history remains unstamped. The seven new tables and 11 altered existing tables match the isolated rehearsal. See the [live execution report](MIGRATION_008_LIVE_EXECUTION_REPORT.md).

[Phase 13H](PHASE_13H_REPORT.md) is accepted at 258/259 historical checksums and 36/36 client checksums. The sole phpMyAdmin timestamp difference was retained in the new baseline. Before execution, [Phase 13I](PHASE_13I_REPORT.md) reverified the original 007 profile with 36 tables, 307 columns, 116 indexes, 107 constraints and 64 rows. Canonical 001–006 history remains unstamped. The live 008 tracker is now present once with the approved checksum.

The [rehearsal](MIGRATION_008_REHEARSAL_REPORT.md) preserved all original values. Two product text limits and the category and brand sort columns kept their existing compatible definitions. The resulting 43 tables, 377 columns, 140 indexes and 131 constraints passed verification. Only the isolated schemas received the 008 marker. A verified current offline backup, temporary access and [live execution approval](LIVE_MIGRATION_008_PLAN.md) are outstanding.

## Historical checkpoints

> Phase 13G readiness (18 December 2026): read-only inspection confirms the original is still on Migration 007; Migration 008 marker count is zero. Current file checksum remains `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. No live migration account was added and no 001–006 rows were stamped. See [live migration plan](LIVE_MIGRATION_008_PLAN.md) and [Phase 13G](PHASE_13G_REPORT.md).

> Phase 13F update (18 December 2026): original MariaDB privilege-table recovery passed, with 7/7 schema and 46/46 table grants preserved and 259/259 non-system table logical comparisons matching the isolated baseline. The recovered live client schema still has Migration 007 with its approved checksum and no Migration 008 marker. Migration 008 was applied and verified only in the disposable `gk_test_phase13f_20261218` clone on port 43317; its exact current checksum is `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. Migrations 001–006 remain unstamped. See [PHASE_13F_REPORT.md](PHASE_13F_REPORT.md). The Phase 12 audit below records its original 17 December scope.

> Phase 13C recovery (18 December 2026): MariaDB was restarted using the existing loopback-only XAMPP config; live runtime authentication and HTTP readiness now pass. Migration administrator credentials are not configured, and the isolated test account lacks access to its gk_test schema. See [Phase 13C report](PHASE_13C_REPORT.md). Manufacturer PDF workflows are implemented but await isolated persistence verification.

> Phase 13E update (18 December 2026): hash-verified full data-directory snapshot retained outside the workspace. Both offline recovery methods on separate clones yielded 0/7 `mysql.db` rows; MariaDB's automatic startup recovery likewise failed, and MariaDB is currently down. No manual repair or grants/accounts were changed. See [Phase 13E report](PHASE_13E_REPORT.md) and [database recovery log](DATABASE_RECOVERY_REPORT.md).

> Phase 13D final verification (18 December 2026): runtime database authentication/readiness and Migration 007 checksum verification pass. Migrations 001-006 remain unknown; Migration 008 was not rehearsed or applied. The isolated integration account remains denied at its `gk_test_*` target, so 0/7 DB tests executed. No live schema or data was changed. See [Phase 13D report](PHASE_13D_REPORT.md) for sanitized auth/config details and required isolated grants.

> Phase 13B continuation (18 December 2026): see [the current checkpoint](PHASE_13B_REPORT.md). Product image association and protected preview routes have been added locally. Migration 008 remains unapplied and its current checksum requires isolated rehearsal. Database integration remains blocked by isolated-account access denial and migration-account authentication failure.

# Phase 12 database schema reconciliation

**Review date:** 17 December 2026  
**Outcome:** Approved Migration 007 was applied to `gk_traders_paints`, matched against the isolated-tested schema, and recorded with its approved SHA-256. API readiness is HTTP 200. The original 23-table data and schema were verified as preserved, with only the approved `enquiries.phone` nullability change and additive canonical structures.

## Backup and pre-migration profile

The pre-migration export is outside the repository and web roots:

- `%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-191935.sql`
- 31,792 bytes; SHA-256 `B95C27ABC4CAA80C811A6CABA81819E87B46DD69D0D6C55BF164EE3F7A40C1B3`.
- The dump identifies `gk_traders_paints` and MariaDB 10.4.32 and contains table definitions, data statements and a completion marker. It restored with exit code 0 into `gk_test_liveverify_20261217_191935`.
- Before migration, all 23 live base tables matched the restored baseline in table/column metadata, indexes, constraints, foreign keys, row counts, primary keys and original column values.

The initial legacy counts were 1 admin, 3 roles, 8 categories, 6 brands, 12 colours, 1 colour collection, 12 collection links, and zero products, offers, enquiries or business settings. Other original tables were also retained and compared. No client fixture records were introduced.

## Migration decision and execution

The live profile overlapped with, but did not match, the canonical migrations 001–006. In particular, legacy roles, categories, brands, products, colours, offers, enquiries, settings, and admin authentication had different columns or relationships. `schema_migrations` did not exist before reconciliation, so the historic state of 001–006 could not be inferred. Those files were not executed or stamped.

Migration 007 is a separately tracked adapter for this audited legacy profile. Its approved checksum was `FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0`. It adds canonical columns, tables and relationships while retaining legacy structures. It creates `product_variants` and `product_documents` for populated product detail queries, maps existing collection links into draft palettes, maps existing sizes, and projects stored administrators into canonical users. Legacy products, colours, palettes and offers remain unpublished/draft; no commercial data is invented.

The exact approved migration was rehearsed on the restored clone, including repeated-run checksum behavior, database readiness, public APIs, a temporary published product/variant/document detail fixture, enquiry persistence/idempotency, and a stored-user authentication query. The isolated test records were cleaned up.

Before live execution, the backup hash, migration hash, test-clone marker, target identity, row counts and schema were rechecked. The approved additive SQL completed under a MariaDB read-only maintenance window. MariaDB DDL commits implicitly. The initial post-check stopped before adding grants or the marker because nullable `enquiries.phone` reports `DEFAULT NULL` in `information_schema`; the reviewed type remained `varchar(32)`. The validator was corrected for this MariaDB representation and the completed schema was checked against the tested clone before recording the marker.

## Post-migration preservation audit

The final checks compared the live schema with both the pre-migration baseline and the isolated migrated clone:

- All 23 original tables remain.
- Original row counts and primary-key sets match the pre-migration baseline.
- All original column values match the pre-migration baseline.
- Original indexes, constraints and foreign keys remain present and unchanged.
- New canonical columns/tables match the isolated-tested schema.
- `enquiries.phone` remains `varchar(32)` and is now nullable as approved.
- `schema_migrations` has zero rows. `phase12_schema_reconciliations` records Migration 007 with the approved checksum.

The full-column comparison initially found only automatic `updated_at` changes caused by backfill updates: six brands and twelve colours. All other legacy column values matched. Those 18 timestamps were restored from the verified pre-migration snapshot under a write lock; a full comparison then passed. No customer, product, offer or enquiry test records were added to the client schema.

## Legacy migration status

| File | Live status | Decision |
|---|---|---|
| 001 initial | Unknown historic application; no canonical history row | Do not stamp or rerun against the populated legacy schema |
| 002 product catalogue fields | Unknown; legacy `sku` overlaps canonical fields | Do not run canonical migration |
| 003 product details | Unknown; legacy product structure differs | Use additive 007 structures for the audited profile |
| 004 colour gallery | Unknown; legacy `family` and `hex_code` differ | Keep legacy fields; add canonical public fields |
| 005 offers | Unknown; legacy terms/date/status fields differ | Keep offers unpublished pending approved data review |
| 006 enquiries | Unknown; legacy phone width differs | Preserve `varchar(32)` and apply reviewed nullable extension |
| 007 legacy reconciliation | Applied; exact checksum verified in separate reconciliation tracker | Repeat verification performs no DDL |

The setup runner excludes 007 from ordinary canonical migration history. `npm.cmd run db:diagnose` now reports 001–006 as “legacy history unknown; not recorded” and verifies 007 against the local file checksum.

## Runtime account and API verification

The application uses the restricted `gk_app` account. Its credentials were rotated and verified without exposing the secret. It has no global DDL or account-management privileges. Table-scoped SELECT grants were added for canonical readiness, user/role, catalogue, variant/document, colour/palette, offers and settings reads; existing enquiry SELECT/INSERT remains scoped to that table.

The existing API process returned:

| Request | Result |
|---|---|
| `GET /api/health` | 200 |
| `GET /api/health/ready` | 200; real database query and reconciliation checksum |
| Categories | 200; 8 rows |
| Brands | 200; 6 rows; Berger Paints/`berger` and Indigo Paints/`indigo` verified |
| Product list | 200; zero published products |
| Product detail for unknown slug | 404 |
| Colours, palettes, offers | 200; zero published records |
| Settings | 200; `directory: database` |
| Login query with nonexistent test identity | 401 `INVALID_CREDENTIALS`; live users/roles read succeeds without exposing account existence |

The restored clone verified populated product detail variant/document queries, enquiry persistence/idempotency, and successful login plus admin-session authorization for a temporary stored user. All clone fixtures were removed. The live product table is empty, so no populated live detail is available. No owner password was provided for a successful live login. Blog compatibility remains outside migration 007 and its homepage feed remains unavailable; this is disclosed rather than hidden.

## Automated verification and evidence

- Unit: 107/107 passed.
- Playwright: 112/112 passed, natural exit code 0; catalogue-focused suite 10/10 passed.
- Isolated database integration: 7/7 passed.
- ESLint: passed with zero warnings.
- Production build: passed.
- Production smoke: passed; liveness 200, readiness 200, zero browser errors.
- `npm.cmd run db:diagnose`: TCP reachable, runtime authentication successful, 007 checksum verified.

Automated total: 226/226 tests.

Sanitized outputs, including live database readiness, API results, migration checksum, integration tests, production smoke and 390px/1440px website and Contact captures, are in [screenshots/phase-12](screenshots/phase-12). Detailed acceptance results are in [PHASE_12_REPORT.md](PHASE_12_REPORT.md).
