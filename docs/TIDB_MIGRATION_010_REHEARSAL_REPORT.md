# TiDB Cloud Migration 010 isolated rehearsal — 20 December 2026

## Target and scope

The approved `gk_test_tidb_20261220` schema was created on the existing TLS TiDB Cloud cluster. Two restricted accounts have schema-scoped grants only. This report covers the isolated schema; production Migration 010 has not been applied.

## Compatibility finding and correction

The first runner execution completed the 12 migration statements and inserted the checksum marker, then failed in verification. TiDB returned zero CHECK rows from `information_schema.TABLE_CONSTRAINTS`, although `SHOW CREATE TABLE` contained all seven CHECK definitions. A deliberately invalid `booking_schedule_mutex` row was rejected inside a rolled-back transaction, confirming enforcement. The verification runner now reads the seven definitions from `SHOW CREATE TABLE` and performs the behavioral enforcement check. It reports the exact failing phase and error and tracks whether a prior step wrote to the schema.

The initial runner also incorrectly compared `schema_migrations` against its pre-insert count and could miscount legacy archives on repetition. Those comparisons were corrected without changing the migration SQL or checksum. Repeated guarded verification passed twice with no new schema writes. The original evidence file is preserved.

## Verified isolated schema

| Check | Result |
|---|---|
| Baseline definitions | 44 verified before migration |
| Current base tables | 53 |
| Migration 010 feature tables | 9/9 |
| Expected indexes | 8/8 |
| Foreign keys | 13/13 |
| CHECK definitions and enforcement | 7/7; invalid row rejected |
| Existing media enum | Preserved |
| Additive `media_purpose` | `varchar(32)`, nullable |
| Legacy bookings and loyalty archives | Both present, 0 prior records each |
| Migration 010 checksum marker | `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285` |
| Feature records after tests | Only the two required singleton defaults |

## Database-backed tests

The first full TiDB integration run had 24 passes and five failures. A concurrency failure allowed two first owners because the advisory lock did not serialize TiDB sessions. Provisioning now locks the existing owner role row inside the transaction. Eight synthetic accounts left by that failed run were inventoried and removed by an exact-name, test-schema-only cleanup. The revised 11 owner tests passed. A TiDB temporary-table transaction assertion was addressed by testing the catalogue cover workflow against real isolated tables. A later catalogue run exceeded the old 15-second network test limit; the TiDB-only test timeout is now 45 seconds, with assertions unchanged.

The final full isolated suite passed **32/32, 0 failed, 0 skipped**. It includes the 11 owner cases and new API persistence tests for booking creation, duplicate/conflicting slots, confirmation history, loyalty registration, points and redemption, banner upload and publication, media chunk storage, public image retrieval, and unauthorized upload rejection. Post-run read-only inventory found zero test users, sessions and user audit fixtures; booking, loyalty and banner workflow tables were empty.

## Local regression

- Unit tests: 202/202 passed after the provisioning change.
- ESLint: passed.
- Production frontend build: passed.
- Production dependency audit: zero vulnerabilities.
- Playwright: 151/151 passed before these backend and isolated-test changes. It was not rerun because no frontend or browser-test behavior changed.

## Rollback and production status

The temporary isolated migration account still has its approved schema-scoped DDL grants. A guarded, idempotent private-prompt cleanup launcher is prepared at `backend/scripts/revoke-tidb-test-migration-grants.ps1`; its Windows PowerShell 5.1 self-test, Node syntax check and ESLint passed. It has **not** been run against TiDB Cloud because the administrator password must be entered privately by the operator. Do not report those privileges as revoked until its post-revocation `SHOW GRANTS` check succeeds.

The isolated migration is restart-safe and repeat verification passed, but a TiDB DDL rollback or full restore was **not** executed. TiDB DDL is not a transaction rollback. A production recovery mechanism and maintenance procedure must be verified before production DDL. Do not infer production readiness from the isolated account or schema.

Production Migration 010, first-owner provisioning, source push, Render deployment and Vercel deployment each remain subject to separate owner approval. The worktree has 289 changed paths; the source and secret review is incomplete, so no release commit is prepared. No public service URLs exist yet.

## Final rehearsal continuation — 20 December 2026

Fresh integration test results are 32/32 on the dedicated isolated test schema, with no writes to `gk_restore_rehearsal_20261220`. Unit tests passed 234/234 and the full browser suite passed 151/151. The current recovery rehearsal schema still needs the independent read-only post-migration verifier before the 126-record preservation, all feature constraints and zero-orphan claims are re-certified. No Migration 010 DDL was repeated.

The protected production backup was verified at the file level (44/44), and the restricted runtime identity completed a read-only comparison of 37 visible tables. Six table data checksums differ from the backup-time records while row counts and normalized DDL match; seven tables are invisible to this runtime identity. This is not proof of production data loss. A privileged baseline comparison is still required. No production changes occurred.
