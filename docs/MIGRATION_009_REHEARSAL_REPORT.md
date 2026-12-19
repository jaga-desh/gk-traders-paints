# Migration 009 rehearsal report

**Status: historical rehearsal passed; fresh current-schema rehearsal pending. Updated 19 December 2026.**

## Historical evidence

Migration `009_username_authentication.sql` was previously rehearsed and rerun on a disposable clone at `127.0.0.1:43320`, database `gk_test_phase13i_20261219`, MariaDB 10.4.32. SHA-256 was `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`. The report recorded two pre-existing clone users preserved, nullable unique username, nullable email, unchanged unrelated metadata and exact 009 checksum tracking. Historical clone tracking recorded 009 only; it did not assert 001–008 history.

The rehearsal verifier's first comparison included the expected new column and produced a false mismatch; it was corrected to compare only original account columns. The corrected run and idempotency rerun passed. These are historical results, not a fresh rehearsal against a clone of today's 008 live schema.

## Clone credential containment

A clone-only grant diagnostic previously exposed a stored authentication hash in command output. The secret value is intentionally omitted. Fresh listener inspection confirms port 43320 is closed. That clone is retired and must not be restarted or reused. No original credential was involved or changed. Future grant checks must parse results in memory and emit only redacted scope/status fields. Avoid raw `SHOW GRANTS` output.

## Fresh preparation inspection

Read-only inspection on 19 December confirmed the original schema has the verified 007 reconciliation and 008 admin-management markers, but no 009 marker and no `users.username` column. Original `users.email` remains non-null. Migration 009's current file matches the expected SHA-256. The original runtime account authenticated; no DDL was run.

Available complete offline backup `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` predates live 008. It is a verified historical recovery point, not a current 008 source. Other existing local backup folders contain reports, configs or artifacts and are not represented as a fresh full 008 backup. No new backup was created because the requested offline operation requires a separately approved maintenance window; no extra protected secret copy was made.

## Fresh rehearsal status

Not executed. It requires a fresh protected copy/restoration of the current 008 state, exact target isolation, a non-exposed clone credential and verified baseline. Reusing the retired 43320 clone would violate the credential-containment requirement. Rehearse on a new restored copy only after the backup and isolation checks in [execution checklist](MIGRATION_009_EXECUTION_CHECKLIST.md).

## What a passing fresh rehearsal must prove

- Correct isolated MariaDB identity, data/log/temp paths, schema, host and port.
- Exact migration checksum before execution; only migration 009 added to tracking, with historical 001–006 left unknown unless independently evidenced.
- 007/008 schema/tracking baseline is intact before 009.
- Existing account rows, password hashes, role IDs, sessions and business records are unchanged by the migration.
- Username is nullable `VARCHAR(32)` with `ascii_general_ci` unique index; email nullability changes as intended; unrelated indexes/FKs/columns are unchanged.
- Rerun after completed DDL is safe; interruption after implicit DDL commit is detected, documented and safely resumed.
- Existing admin username assignment is explicit and tested on the clone with its unchanged password; owner provisioning is clone-only and separately approved for live use.
- Admin workflows, authorization, audit/session behavior, application compatibility and restoration/code rollback pass.

No live Migration 009, username assignment, owner provisioning or original database change occurred.
