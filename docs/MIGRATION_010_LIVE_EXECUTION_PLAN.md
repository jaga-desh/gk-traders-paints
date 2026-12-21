# Migration 010 Live Execution Plan

**Prepared:** 20 December 2026  
**Target:** original local MariaDB instance, `127.0.0.1:3306`, schema `gk_traders_paints`  
**State:** Prepared for owner review. Migration 010 has not been run on this target.

## Current evidence

- Target identity is MariaDB 10.4.32, bound to loopback, using `C:\xampp\mysql\data\`.
- Migration history contains `009_username_authentication.sql` with checksum `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`. History for earlier migrations remains unknown.
- Migration 010 has no tracking row. None of its nine target table names currently exists in the live schema.
- `media_assets.media_type` currently permits `product-image`, `category-image`, `brand-logo`, `offer-artwork` and `document`. The migration adds `homepage-banner`; the table currently has zero rows.
- All 36 live base tables use InnoDB. The current runtime account `gk_app@127.0.0.1` has no non-USAGE global privileges and has no schema DDL rights.
- The migration file is 7,888 bytes with SHA-256 `1f1de7816a3876e7edeb50dcd9f3ebfec009aeddc5ac4835a2adb4ceac8ed09e`.

## Fresh pre-migration backup

The new logical backup is:

`D:\MariaDB_Backup_2026_12_20\pre-migration010-live-20261220-113411442\gk_traders_paints.sql`

The restricted runtime account created a single-transaction dump of the affected application schema only. It contains 36 table definitions and data, is 64,068 bytes, and its SHA-256 is `b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`. The exporter checked the live instance identity, the absence of global privileges, all table row counts before and after the dump, the absent 010 marker, dump completion markers and the saved file hash. All 36 tables are InnoDB. Its `verification.json` records every table's row count and all grants visible to the restricted `gk_app@127.0.0.1` runtime account. The runtime credential cannot read the MariaDB system account table, so this is not a fresh full server-account inventory. Both the temporary credential file directory and backup directory were ACL restricted to the current operator, SYSTEM and local Administrators; broad Users and Authenticated Users access was checked absent. Earlier same-day copies remain preserved.

The dump includes application account hashes and business/customer records. Keep the folder private. The verification JSON contains no passwords or hashes. The exact logical dump was restored and compared in a disposable 43324 schema; the result is documented in the superseding verification section below.

The backup metadata includes all 36 table names and row counts and the grants visible to the restricted runtime account. A complete MariaDB server-account and grant inventory could not be queried with `gk_app`; no root credential was requested or used.

## Dependencies and expected changes

The migration changes the `media_assets.media_type` ENUM and creates these nine tables:

1. `booking_schedule_mutex`
2. `bookings`
3. `booking_events`
4. `loyalty_members`
5. `loyalty_rewards`
6. `loyalty_redemptions`
7. `loyalty_transactions`
8. `loyalty_rules`
9. `homepage_banners`

The reviewed SQL contains 12 statements, eight named secondary indexes, 13 foreign keys and seven CHECK constraints. It inserts one booking mutex row and one disabled loyalty rule that requires verified purchases. The new foreign keys depend on the existing `users` and `media_assets` tables. The migration uses DDL, which commits implicitly in MariaDB; a multi-statement transaction cannot provide rollback.

The separate clone rehearsal encountered two empty incompatible legacy tables. They were preserved on the clone under archive names. The current live preflight found neither name in the target schema. If either appears before execution, stop and re-audit; do not rename or drop it automatically.

## Minimum proposed migration permissions

Use a temporary account restricted to `gk_traders_paints` on `127.0.0.1`, with only `SELECT`, `INSERT`, `CREATE`, `ALTER`, `INDEX` and `REFERENCES`. `SELECT` is for guarded preflight and migration tracking. `INSERT` covers singleton rows and the migration tracking record. `CREATE`, `ALTER`, `INDEX` and `REFERENCES` cover the reviewed DDL. No global privileges, `GRANT OPTION`, `DROP`, `DELETE`, or `UPDATE` are needed by the reviewed statements. Keep `gk_app` as the runtime identity. Account provisioning and grant changes remain unperformed and require approval as part of the live migration authorization.

## Execution gates after separate owner approval

1. Confirm the approval names this exact instance, schema, file checksum, backup path and permission scope.
2. Recheck port, bind address, data directory, server version, 009 marker, 010 absence, all nine table names, media ENUM and backup hash. Stop on any difference from this report.
3. Reconfirm the application is healthy and arrange the brief DDL maintenance window. Do not claim a measured duration; the live ALTER has not been timed.
4. Create the temporary schema-scoped migration identity through a private local credential prompt. Never put its password in command arguments, output or reports.
5. Execute only the checksum-matched Migration 010 SQL against this guarded target. Record each statement outcome. Do not assert transactional rollback.
6. Verify the media ENUM, nine exact table definitions, indexes, foreign keys, CHECK constraints, singleton rows and one matching tracking checksum. Compare all pre-existing table counts, checksums where supported, account grants and runtime identity.
7. Verify API liveness/readiness, public responses and owner dashboard availability. Confirm bookings, loyalty and banners are now reachable but remain empty until approved data is entered.
8. Remove the temporary migration identity and verify `gk_app` grants remain unchanged. Save sanitized evidence.
9. Exact dump restore and database-backed booking, loyalty, banner and dashboard assertions have passed on a migrated disposable clone; see the superseding status below. The full owner integration suite and current live grant inventory remain pending.

## Recovery and rollback

The verified rehearsal procedure stops when identity or checksum checks fail. Because DDL implicitly commits, do not run an improvised reverse script or drop newly created tables after an error. Stop further writes to the affected module, preserve the partial state and use a reviewed forward repair. Restoring the pre-migration SQL dump over the live schema would replace tables and can discard records written after the backup; it would require a separately approved maintenance outage, an exact restore rehearsal and a plan to preserve post-backup writes. The clone's independent physical restoration passed, but point-in-time recovery and restoration of this new logical dump have not been tested.

No live execution duration has been measured. The recommended planning estimate is to reserve a **30-minute maintenance window**, with the user-visible interruption expected around the `media_assets` ALTER and final readiness verification. This is a conservative scheduling allowance, not a measured downtime promise.

## Approval gate

No live SQL, account creation, grant change or Migration 010 application was performed during preparation. Live execution approval should be requested only after the exact backup restore and migrated application workflow tests pass, and after the full server account/grant inventory is confirmed through an authorized read-only administrator session. The owner must then explicitly approve the exact execution and temporary account scope above.

## Superseding status — 20 December 2026

The exact dump restored into a separate 43324 schema. All 36 table row counts, definitions, indexes, foreign keys and CHECK clauses matched. Migration 010 created all nine expected tables and passed database-backed booking, loyalty, banner and owner-dashboard API tests. Persistence survived a full database restart. Re-import rollback restored the exact pre-migration 36-table shape/counts and removed the 010 marker. Durations: restore 1,148 ms; migration 255 ms; rollback plus restore 1,255 ms. See [machine evidence](screenshots/database-rehearsal/logical-restore-migration010-result.json).

The original MariaDB was down during an approved read-only administrator-inventory attempt. Starting the existing configuration exited after log messages for an Aria checkpoint recovery error and failure to open `mysql.plugin`. Startup attempts stopped. Liveness is 200, readiness is 503. The full live grant inventory and clean 29-case owner integration run remain missing. Latest regression: 197/197 unit; 149/150 Playwright; DB suite 17 passed, 11 skipped, 1 failed; ESLint/build passed; dependency audit found 0 vulnerabilities; production smoke failed on readiness.

**NO-GO:** do not apply live Migration 010 until MariaDB recovery is separately resolved, readiness is genuinely 200, owner tests complete without skips/failures, and the privileged read-only account/grant inventory is recorded and compared. The read-only inventory approval did not authorize repair or privilege modification.
