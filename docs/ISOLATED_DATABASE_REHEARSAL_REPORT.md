# Isolated Database Rehearsal Report

**Phase:** Isolated Database Rehearsal and Owner Integration Testing  
**Date:** 20 December 2026  
**Migration, rollback and owner integration passed on separate 43324 copies.** Fresh administrator reset awaits explicit approval and private local entry. The 43322 replacement and 43323 snapshot retry are retired.

See the [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) for the operator procedure and [local evidence summary](screenshots/database-rehearsal/fresh-rehearsal-summary.png).

## Current isolation checks

The diagnostic server on 43323 shut down gracefully with exit code 0. The original server on 3306 and the existing clone on 43322 remained separate. The tests used the original pre-010 backup on loopback port 43324 with new per-copy data and configuration paths. The working copy for administrator recovery has never been started. The other test copies are offline.

- Restricted authentication passed on startup, restart and a separately restored snapshot. Empty and incorrect inputs were rejected.
- [All 29 integration tests passed](OWNER_INTEGRATION_TEST_REPORT.md), including the 11 owner cases. The test schema was isolated from the 43 source tables.
- [Migration 010](MIGRATION_010_VERIFICATION_REPORT.md) passed twice. [Physical restoration](DATABASE_ROLLBACK_VERIFICATION.md) matched all 43 pre-migration tables and restored the original migration history.
- Post-test comparison of the live baseline passed. This check covers the restricted account's visible inventory.

## Backup checks

- Protected 18 December backup: **630** manifest entries; **143,135,137 bytes**; 0 missing, size-mismatched or hash-mismatched files.
- Pre-009 backup: **643** manifest entries; **131,336,004 bytes**; 0 missing, size-mismatched or hash-mismatched files.
- New offline pre-Migration-010 clone snapshot: `D:\MariaDB_Backup_2026_12_19\pre-migration010-rehearsal-20261220-123858`, **904** files, **17** directories, **158,875,664 bytes**; all 904 SHA-256 entries verified.

No previous backup was overwritten or removed. The new pre-migration snapshot was made while port 43322 was stopped. It contains the clone `data` directory and its isolated configuration.

## Live read-only baseline

The baseline query used the restricted runtime account and checked the expected live schema, port, datadir and bind address before collecting counts. It recorded visible table names/counts, role/status totals, the runtime table-grant inventory and Migration 010 marker state. It captured no row values, password hashes or customer details. The result is in [`live-baseline.json`](screenshots/database-rehearsal/live-baseline.json). It records 36 runtime-visible tables, one active owner, one active admin and no Migration 010 marker.

## Earlier clone assessment

The previous 43322 clone had one admin, no owner or super-admin and 009-only history. The subsequent recovered snapshot contained 903 entries, including its own configuration. It was verified as evidence and was not used for the new tests. Error 1045 from that copy remains an authentication rejection of undetermined cause. See the [historical diagnosis](CLONE_ADMIN_AUTH_RECOVERY_REPORT.md).
