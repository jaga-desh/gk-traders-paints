# Database migration guide

## Migration tracks

The canonical migrations `001_initial.sql` through `006_enquiries.sql` apply to a new canonical schema. The isolated canonical database `gk_test_phase12_20261217` records all six with verified checksums.

The populated client schema was a separate legacy profile. Its original application history for 001–006 cannot be established; those migrations were not executed or falsely stamped. Migration 007 is a profile-specific additive adapter with its own `phase12_schema_reconciliations` tracker. It was approved and applied to `gk_traders_paints` with SHA-256 `FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0`. Its structures and checksum are verified against the isolated restored clone. `db:setup` excludes 007 from normal canonical migration history.

## Live status

Migration 007 added the canonical fields and tables required by the API, including `product_variants` and `product_documents`. It preserved the legacy `enquiries.phone` width (`varchar(32)`) and changed only its nullability. All original 23 table row counts, primary keys, column values, indexes and constraints match the pre-migration baseline. The separate marker records the approved checksum; `schema_migrations` remains empty.

The first post-DDL verification stopped before recording the marker due MariaDB's `DEFAULT NULL` metadata representation for the reviewed nullable phone field. The check was corrected. A deeper row comparison identified 18 `updated_at` values advanced by migration backfills; those values were restored from the verified pre-migration snapshot under a write lock. The final full-column comparison passed. See [schema reconciliation](DATABASE_SCHEMA_RECONCILIATION.md).

## Diagnostics and safe operations

Run the diagnostic with the application's restricted account:

```powershell
npm.cmd run db:diagnose
```

It checks TCP connectivity, runtime authentication, MariaDB version, canonical migration history and the independent 007 checksum without printing credentials or customer rows. It reports migrations 001–006 as “legacy history unknown; not recorded.”

The live legacy adapter runner requires the exact approved checksum, separate baseline and tested `gk_test_*` schemas, the verified backup and an explicit acknowledgement. It rechecks target identity and prevents concurrent writes for the migration window. It does not stamp 001–006. MariaDB DDL implicitly commits; if a run stops, inspect the actual schema and tracker, compare with the tested profile, and resume only after those checks pass. Do not blindly rerun SQL or edit an applied migration.

For a new canonical database only, use the normal setup process and a separately configured schema-scoped migration account. Never put administrative migration credentials in the API runtime `.env`; never run canonical setup against the populated legacy client schema. Isolated test schemas must begin with `gk_test_` and use guarded non-root credentials. See [integration](DATABASE_INTEGRATION_GUIDE.md) and [backup](DATABASE_BACKUP_GUIDE.md) guides.

## Current migration status

| File | Live client | Isolated canonical test schema |
|---|---|---|
| 001 initial | Unknown historic state; not stamped | Applied; checksum verified |
| 002 product catalogue fields | Unknown; legacy overlap | Applied; checksum verified |
| 003 product details | Unknown; legacy overlap | Applied; checksum verified |
| 004 colour gallery | Unknown; legacy overlap | Applied; checksum verified |
| 005 offers | Unknown; legacy overlap | Applied; checksum verified |
| 006 enquiries | Unknown; legacy phone width differs | Applied; checksum verified |
| 007 legacy reconciliation | Applied; checksum verified in separate tracker | Not part of canonical track; tested on restored legacy clone |

Readiness, actual API results and the final verification record are in [PHASE_12_REPORT.md](PHASE_12_REPORT.md). Do not alter historical status without evidence that each migration's complete requirements were already applied.

## Administration and username migrations

The local MariaDB installation is already reconciled. Migration 008 is recorded in phase13_admin_migrations. Its reviewed SHA-256 is 343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857. Migration 009 is recorded in schema_migrations. Its SHA-256 is 8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c. Do not replay these migrations on the existing installation. MariaDB DDL can commit implicitly. Inspect the current schema and the separate trackers before considering any repair.

The cloud deployment uses the separately verified TiDB schema and fresh compatibility records for 007, 008 and 009. The 001 through 006 history stays unstamped. The setup principal has been removed. See [cloud checks](ARCHITECTURE.md) and [deployment](DEPLOYMENT_GUIDE.md).
