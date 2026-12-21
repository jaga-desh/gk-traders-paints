# Migration 010 Rehearsal Plan

**MariaDB schema rehearsal and physical restoration passed on 20 December 2026.** See [actual results](MIGRATION_010_VERIFICATION_REPORT.md). Live migration is not authorized. The steps below include additional application-level gates for future targets.

## Migration identity and scope

Source: `database/migrations/010_booking_loyalty_banners.sql`  
Previously recorded SHA-256: `1F1DE7816A3876E7EDEB50DCD9F3EBFEC009AEDDC5AC4835A2ADB4CEAC8ED09E` (recompute before any rehearsal; do not rely on this report alone).

The file first widens `media_assets.media_type` to include `homepage-banner`, then creates nine tables:

1. `booking_schedule_mutex`
2. `bookings`
3. `booking_events`
4. `loyalty_members`
5. `loyalty_rewards`
6. `loyalty_redemptions`
7. `loyalty_transactions`
8. `loyalty_rules`
9. `homepage_banners`

It inserts one mutex row and one disabled/zero-valued loyalty-rule row using `INSERT IGNORE`. Foreign keys target existing `users` and `media_assets` tables. Indexes cover booking schedule/status and history, loyalty status/history, and public banner scheduling. CHECK constraints enforce supported durations, positive point values and valid banner date order.

## Compatibility and risk notes

- MariaDB DDL statements implicitly commit; the complete file must not be treated as one rollback-capable transaction.
- `ALTER TABLE ... MODIFY ENUM` must be checked against the clone’s current enum values, engine and server version. It must preserve every current value and row.
- `CREATE TABLE IF NOT EXISTS` plus `INSERT IGNORE` makes portions repeatable, but it does not prove that an existing same-named table has the correct definition. Compare exact columns, indexes, foreign keys and constraints before deciding whether a rerun is safe.
- Verify the migration tracking mechanism expected by the application. Do not mark migrations 001–006 as applied based on assumptions.
- No product, customer, booking or points sample may be inserted into the original database.

## Required prerequisites and authorization

1. Obtain approval for the specific disposable MariaDB instance/schema and any backup/restore operations.
2. Confirm the clone is bound to loopback and is not the original port-3306 instance.
3. Record a verified pre-run backup/copy and a sanitized identity tuple: server version, port, bind address, data directory, schema, account and migration history.
4. Compute and independently verify SHA-256 of the migration file.
5. Use a restricted migration account scoped only to the isolated target schema. Keep credentials out of reports and command history.
6. Confirm the clone starts from the agreed pre-010 baseline and verify any pre-existing conflicting feature tables. Only the two reviewed, empty legacy tables qualify for preservation under their archive names. Stop on any other collision.

The 43324 test harness checks the run-specific data directory, loopback listener and restricted account. It uses independent copies for owner tests, migration verification and physical restoration.

## Rehearsal steps

1. Capture schema inventory and row counts for all tables; record the existing media enum definition and migration history.
2. Run the migration once on the disposable clone and capture each statement result.
3. Compare all nine new definitions to the SQL, including column type/null/default, primary/unique keys, secondary indexes, foreign keys and CHECK constraints.
4. Verify exactly one singleton mutex row and one disabled loyalty rule row. Confirm no pre-existing rows changed and original table counts/checksums remain equal.
5. Run the application’s booking, conflict, event/history, loyalty transaction, duplicate request, rollback, authorization and banner tests against the clone.
6. Re-run migration only after validating all existing structures. Record whether the second run is safe; resolve the enum ALTER’s idempotence on the clone before any live proposal.
7. Test failure recovery on a second disposable copy by interrupting/failing a statement where safe. Because DDL auto-commits, recovery is restore-from-copy plus a reviewed forward reconciliation, not an assumed SQL rollback.
8. Verify application readiness and relevant admin/public routes against the migrated clone.
9. Compare original client database identity/read-only baseline before and after; all writes and DDL must target the disposable copy. Only approved read-only checks may access the original instance.

## Rollback and decision

Preferred rollback for a rehearsal is discard/recreate the disposable clone from its verified pre-run backup. Never remove or replace the original data directory. For live production, prepare a separate change plan and explicit approval; table drops or destructive reverse migration are not approved by this plan. Preserve newly written records if a future live rollback is needed and choose forward repair or restore only after owner review.

The [restore report](DATABASE_ROLLBACK_VERIFICATION.md) covers a clean physical recovery. Mid-statement interruption, end-to-end application flows against the migrated copy and cloud compatibility require separate evidence.
