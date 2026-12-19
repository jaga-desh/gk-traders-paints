> **Phase 13F update, 18 December 2026:** The original instance was recovered under separate owner approval. All seven schema grants and 46 table grants match the recovered inventory; full database integrity and client-data checks passed. The original API is ready. Migration 008, management persistence and restricted-account security checks passed only on a disposable clone; final unit, browser, database, lint, build and smoke checks passed. The investigation below is a historical record of the offline Phase 13E state. See [Phase 13F results](PHASE_13F_REPORT.md).

# Phase 13E MariaDB backup and corruption recovery

**Status** — All seven schema grants recovered on disposable clones. The original instance remains offline and unchanged during this investigation.

## Confirmed corruption

The owner reported the phpMyAdmin result of `CHECK TABLE mysql.db`: Aria error 176, “Read page with wrong checksum,” with the table marked corrupt. The account exists as `gk_test_runner_20261217@127.0.0.1`; phpMyAdmin showed global `USAGE`, no grant option, and could not inspect database-specific grants. The corruption may contribute to the integration connection denial, but it is not yet established as the only cause.

## Historical inspection before maintenance

- Active executable: `C:\xampp\mysql\bin\mysqld.exe`, MariaDB 10.4.32, launched with the existing `C:\xampp\mysql\bin\my.ini` and `--standalone --console`.
- Active configuration: `datadir=C:/xampp/mysql/data`, port 3306, `bind-address=127.0.0.1`, `basedir=C:/xampp/mysql`.
- The active data directory contains 629 files in 14 folders, totaling 143,129,365 bytes (about 136.5 MiB). The destination drive D: has about 311.8 GB free; C: has about 8.1 GB free.
- `D:\MariaDB_Backup_2026_12_18` exists, was owned by the current Windows user and was empty at inspection.
- The existing SQL backup `%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-191935.sql` remains accessible (31,792 bytes); SHA-256 matches the previously documented `B95C27ABC4CAA80C811A6CABA81819E87B46DD69D0D6C55BF164EE3F7A40C1B3`. Earlier Phase 12 records a successful restore to an isolated schema. This logical dump is not a full MariaDB instance backup.
- `C:\xampp\mysql\backup` contains 137 files from 2019 (40,362,193 bytes); it is not treated as a compatible current recovery copy and will not be restored over the active data directory.
- Pre-maintenance API liveness and readiness were HTTP 200. The API (4000), Vite (5173), Apache (80/443), and MariaDB (3306) were active. Eight local TCP sessions were established on MariaDB. No MariaDB Windows service is registered; the server was attached to a PowerShell console.
- The file error log `C:\xampp\mysql\data\mysql_error.log` was last modified before the current process start and contains earlier startup recovery entries. The console showed ordinary aborted pooled connections and a “Sort aborted” message while phpMyAdmin queried `mysql.db`; this is consistent with the reported issue but does not replace the CHECK TABLE result.

## Backup and repair rehearsal

The approved maintenance interruption was used to stop the API/frontend and MariaDB. The API's eight MariaDB sessions closed. Apache remained up with only XAMPP's stock document root; no MariaDB connections remained. The first raw copy was created at `D:\MariaDB_Backup_2026_12_18\data`. Its initial 629-file/14-folder copy matched the source, but the subsequent `aria_chk --check` without an explicit read-only flag changed its `mysql.db.MAI` state. That copy is retained for audit and is not considered the pristine recovery copy.

A second unique byte-for-byte file snapshot was made from the stopped original at `D:\MariaDB_Backup_2026_12_18\verified-copy-20261218-211931\data`, with the active configuration saved as the sibling `my.ini`. It contains 629 files, 14 folders and 143,129,365 data bytes. All 629 file paths, sizes and SHA-256 hashes matched the source at copy time; the configuration hash also matched. Manifest: `D:\MariaDB_Backup_2026_12_18\verified-copy-20261218-211931\manifest-sha256.csv`. The MariaDB process had exited and port 3306 was free, but its old PID file remained and no normal-shutdown log was captured. Therefore this is a hash-verified file copy, **not a proven clean-shutdown snapshot or tested database restore**.

On a separate duplicate of that snapshot, offline `aria_chk --recover` reported a wrong CRC on data page 1 and recovered 0 of 7 `mysql.db` records. Its post-check returned OK only for the resulting empty table. A second fresh clone tested `aria_chk --safe-recover`; it also reported a wrong CRC and recovered 0 records. Both clones were disposable; the verified backup was not passed to either repair command and remains unchanged.

MariaDB was started once using the original XAMPP configuration to restore service. Its own startup safe-repair attempt also reported `Rows lost (Found 0 of 7)` and aborted. The server did not start. Read-only hash comparison afterward shows `mysql.db.MAD` still matches the verified snapshot, while `mysql.db.MAI` and the Aria log/control files differ because of that automatic attempt. The verified snapshot is from before this startup attempt and remains the rollback point. No manual `REPAIR TABLE`, direct `aria_chk` against the original, table replacement, grant/account changes, password changes, migration, or client-row writes have been performed.

## Investigation and outcome

The original remains offline. The owner authorized investigation and isolated experiments only. The earlier loss of all seven records on repair clones was avoided by replaying the copied Aria log on a compatible historical baseline. No original file was repaired, replaced or restored. No accounts, grants or passwords were changed.

The [recovery report](DATABASE_RECOVERY_REPORT.md) records the locations, dates, compatibility checks, exact grant patterns, table lists and rollback procedure. The three 17 December SQL dumps contain application data only. The Phase 8 folders and archives, staged Git documents, prior reports and scripts contain partial guidance. The local XAMPP baseline has just three database grants. Its definition and log prefix matched the instance and enabled a disposable reconstruction. Direct replacement would lose grants. No complete clean privilege backup was found. Windows shadow copy enumeration was blocked by access restrictions. File History produced no accessible backup.

### Recovered access

- Seven schema records matched the saved index and both data page checksums. Two historical empty-user test patterns, one phpMyAdmin grant, one legacy API grant, two reconciliation grants and one integration runner grant account for all seven. The checked table inventory has 46 additional grants across two users.
- The configured runtime account authenticated with global USAGE, no schema grant, SELECT on 27 tables and INSERT on enquiries. The test runner authenticated with SELECT, INSERT, UPDATE, DELETE and CREATE TEMPORARY TABLES on its designated test schema. Neither could read categories from the other schema. No password correction or extra privilege is justified by these results. The earlier denial is consistent with the damaged privilege table, though the exact cause at that moment remains unproven.
- Reconciliation and historical accounts were decoded from file evidence. Their current business use and authentication remain unverified. No general schema grants should be added to the application identities.
- The db data and index were reconstructed in isolation. The empty procs_priv bitmap and the one-row proxies_priv file also showed damage. A matching bitmap and the intact proxy data prefix were validated on disposable copies. The four candidate files and comparison hashes are recorded in the restricted recovery folder. The source of log text in those data files is still unknown.

### Rehearsal results on MariaDB 10.4.32

| Verification | Result |
|---|---|
| Private analysis copy | 630 manifest entries matched before investigation. The immutable snapshot was used only as a copy source |
| First clone, loopback 43316 | Started, 24 Aria checks passed before startup, 55 accessible tables passed quick SQL checks |
| Guarded `npm.cmd run db:test` | **7 executed, 7 passed, 0 failed, 0 skipped**, exit 0, first clone only. Includes real enquiry persistence, idempotency, staff access, migration tracking and transaction rollback |
| First clone shutdown | The listener closed after the Windows shutdown event. PID 26300 remained pending at the last check. No forced stop was performed |
| Second clone, loopback 43317 | Based on a copy of the post-failure files. Automatic Aria repair was off. 24 Aria checks and 264 InnoDB file checks passed before startup. 27 runtime and 28 test tables passed extended SQL checks |
| Application on both clones | In-process HTTP tests using the existing backend returned 200 for health, readiness, categories (8), brands (6), products, offers and settings |
| Second clone shutdown | Explicit console capture recorded shutdown complete and process exit. All 24 offline Aria checks passed again. All 259 non-system individual InnoDB files matched the inputs |
| Original services | No listener on 3306, 4000 or 5173. Original API health and readiness are unavailable. No administrative SQL integrity check has been performed on the original |

The first clone was launched hidden with a file error log. The second used explicit standard output and error capture. Only the second yielded a confirmed clean exit. The reason for the first stall has not been established. Retain both trees separately and avoid using either tested server tree as a drop-in replacement.

### Recovery decision

The recommended approach is a separately approved change restricted to the four validated files, after a new offline backup and comparison against the post-failure inputs. Allow an estimated 15–30 minutes of supervised maintenance after approval, longer if validation or shutdown fails. Keep writes paused until privileged checks, schema inventory, permission comparisons, API checks and checks for the other applications pass. The original is already unavailable. Neither time to approval nor total downtime can be predicted.

If a check fails before startup, revert the four files as a set. After startup, preserve the changed state and evaluate full, time-consistent rollback while offline. A rollback returns to damaged files and may not restore availability. Never mix InnoDB files or Aria logs from different points in time. No loss of grants was observed in the second rehearsal. The broad historical grants, the logging anomaly, and untested accounts remain material risks.

### Acceptance still pending

The Phase 13D baseline of 123 unit and 120 browser passes, lint, build and production smoke is historical. These were not rerun during the investigation. Migration 008 still matches the expected SHA-256 `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. It was neither rehearsed nor applied during this investigation. Migrations 001–006 remain unstamped on the legacy instance. Original recovery, administrative integrity checks, separate migration rehearsal, management persistence and full regression remain pending. Phase 13 is incomplete. Phase 14 has not started.
