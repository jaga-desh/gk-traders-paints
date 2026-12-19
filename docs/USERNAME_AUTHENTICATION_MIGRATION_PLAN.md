# Username authentication migration plan

## Candidate migration

`database/migrations/009_username_authentication.sql` adds `users.username VARCHAR(32)` with ASCII case-insensitive collation and a unique index. It allows `users.email` to be null but preserves the existing unique email index. Existing usernames are nullable; no existing account is silently renamed or assigned a generated identifier. Existing password hashes, role assignments and other business data are untouched.

The migration is restart-aware using MariaDB `IF NOT EXISTS` clauses and is designed for MariaDB 10.4. DDL can implicitly commit, so the procedure checks actual schema state and the checksum marker before and after each run. The live original database is explicitly excluded until separate approval.

## Isolated rehearsal

- Instance: disposable restored clone, MariaDB 10.4.32, loopback port 43320.
- Schema: `gk_test_phase13i_20261219`.
- Account: `gk_mig_phase13i@127.0.0.1`; observed database privileges were schema-scoped, with no non-USAGE global privileges.
- Migration SHA-256: `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`.
- Outcome: initial verifier compared `SELECT *` including the expected new nullable column and reported a false preservation failure. Its comparison was corrected to hash only pre-existing account columns. The second run and subsequent idempotency rerun passed.
- Final checks: 2 existing clone user rows matched before/after; username is nullable and indexed uniquely with `ascii_general_ci`; email is nullable; other checked columns, indexes and foreign keys matched; tracking contains the exact 009 checksum.

The clone's migration tracking lists only `009_username_authentication.sql`. That records only this verified migration and does not imply historical migrations 001–008 were applied. The clone-only legacy history remains incomplete/unknown. The rehearsal does not change the original instance.

## Rollback and restoration

Migration 009 is additive and does not delete records. For an isolated rehearsal rollback, discard the disposable clone and recreate it from the protected pre-rehearsal snapshot; do not reverse the live account schema by dropping the username column. For a future approved live migration, stop writes, preserve a verified offline backup, and use the reviewed restoration plan if checks fail. A full restore returns the database to its backup point and can remove later legitimate writes, so it requires separate operational approval and reconciliation.

Before any live execution, confirm backup integrity and restore compatibility, verify the original schema and migration history read-only, recheck account grants, confirm the checksum, rehearse on a fresh clone, and approve the exact maintenance window. No original migration is authorized by this report.

## Current original-instance preparation check — 19 December 2026

Read-only verification confirmed MariaDB 10.4.32, `gk_traders_paints`, port 3306, `127.0.0.1` bind; the runtime account authenticated. 007 and 008 checksums match their markers. The `users.username` column and 009 tracker are absent; email remains non-null. Current Migration 009 SHA-256 matches the expected rehearsed file. The previous 43320 rehearsal environment is retired and closed following a clone-only diagnostic exposure, and must not be reused. A fresh 008-based rehearsal is pending.

Minimum permission proposal for the reviewed runner: `ALTER` on `users` and `SELECT, INSERT` on `schema_migrations`; no global privilege, `GRANT OPTION`, or unrelated schema access. This is a proposal only and has not been granted on the original instance. See [live execution checklist](MIGRATION_009_EXECUTION_CHECKLIST.md).
