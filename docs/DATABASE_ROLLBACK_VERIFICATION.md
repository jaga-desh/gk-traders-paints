# Database Rollback Verification

## Pre-Migration-010 clone snapshot

The isolated clone was stopped before snapshotting. Its separate data directory and `isolated.ini` were copied to `D:\MariaDB_Backup_2026_12_19\pre-migration010-rehearsal-20261220-123858`. The snapshot contains 904 files in 17 folders, totaling 158,875,664 bytes. Its generated manifest currently verifies with zero missing, size or SHA-256 mismatches.

This snapshot belongs to the disposable clone only. It is not a new live-client backup and does not authorize restore over `C:\xampp\mysql\data`.

## Actual restore verification on 20 December 2026

**Passed.** After the Migration 010 repeat test, the runner restored the original pre-010 data into a new, empty directory named `probe-050b7a9f50`. It verified all 903 source data files before launch, generated an isolated configuration and started only that copy on 127.0.0.1 port 43324. The migrated copy remained offline. This was an independent physical restore with no in-place replacement.

- 43 of 43 original application tables matched the recorded row counts and checksums. All 43 passed integrity checks.
- Original legacy table names and Migration 009 were present. Migration 010 was absent.
- A temporary read-only verification account was retired. The account and grant inventory matched the pre-test fingerprint.
- The restored instance exited cleanly and the restricted live comparison passed.

The procedure did not exercise a live cutover, point-in-time recovery, or reconciliation of post-migration writes. A live rollback would require separate authorization, a current production backup and a plan for preserving later writes.

[Restore evidence](screenshots/database-rehearsal/rollback-result.json)

See the [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) for the operator procedure and [local evidence summary](screenshots/database-rehearsal/fresh-rehearsal-summary.png).
