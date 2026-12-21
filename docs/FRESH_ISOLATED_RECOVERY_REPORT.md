# Fresh MariaDB recovery and verification

20 December 2026 · Local work only · MariaDB 10.4.32

**Migration 010, physical restoration, all 29 database tests and fresh clone administrator verification passed.** Live credentials were unchanged. These results supersede the earlier snapshot retry instructions.

## Source and isolation

MariaDB returned error 1045 on the old recovered copy. That establishes a rejected credential. It cannot identify the cause of the credential mismatch. No old password was retried. The new workflow starts from the original pre-010 backup.

| Verified manifest | Files matched by size and SHA-256 |
|---|---:|
| 18 December verified copy | 630 / 630 |
| Pre-009 | 643 / 643 |
| Pre-010 rehearsal, 158,875,664 bytes | 904 / 904 |
| Preserved recovered snapshot, 236,473,756 bytes | 903 / 903 |

The pre-010 manifest includes 903 data files plus `isolated.ini`. The recovered manifest includes its own configuration and lacks the temporary `data\ibtmp1`. Each inventory was verified against its own pinned manifest. No source or protected manifest was overwritten.

| Local listener | Verified state |
|---|---|
| 3306 | PID 28884, XAMPP `my.ini`, `C:\xampp\mysql\data`. Read-only comparison passed before and after. |
| 43322 | Existing separate clone PID 27416 left in place. |
| 43323 | Diagnostic PID 1484, config under `clone-auth-recovery-20261220-151526`. Verified executable, PID, listener, data location and no clients. Signalled the process-specific Windows MariaDB shutdown event. Exit code 0, PID file gone, listener released. |
| 43324 | Fresh loopback-only copies, one at a time. All test servers shut down. Administrator working copy still offline. |

The live check covers instance identity, 36 visible table names and row counts, role/status counts, runtime table grants and absence of the 010 marker. This is a restricted comparison. Full live table checksums and privileged grant inventories were outside its scope. No live writes were authorized or performed by the recovery scripts.

## Recovery path

The operator-only working directory is `D:\MariaDB_Backup_2026_12_20\fresh-010-4d2728fc44e24ad0926169452b1931c7\working\data`. All 903 data files match the original. Configuration is generated for the selected copy, with independent paths for data, temporary files, PID, logs and restricted exports. The launcher checks the listener, executable, configuration, PID, server version, authenticated identity and data directory. Authentication remains enabled. Startup SQL is temporary and restricted to the operator.

Independent test copies used generated, restricted credentials. Successful authentication, rejection of empty and wrong passwords with 1045, clean shutdown, a complete restart and a second copy from a verified offline snapshot all passed. The test snapshot contained 990 entries, including the configuration. Account and grant inventories matched after the temporary accounts were retired on the successful test copies. Earlier experimental copies remain offline in private storage. Do not use them as recovery sources.

### Operator procedure

1. The following command performs a read-only preflight from the project root. It passed. The binary pipe test also passed with Unicode, punctuation and a trailing space.
   
   ```powershell
   .\backend\scripts\start-fresh-clone.ps1
   ```
2. **Completed.** The operator explicitly authorized the one-time reset exclusively for `root@localhost` on the fresh copy at 127.0.0.1:43324. Do not rerun the reset launcher.

   ```powershell
   Set-Location -LiteralPath 'D:\G K paints'
   .\backend\scripts\start-fresh-clone.ps1 -ApproveFreshLocalRootReset
   ```
3. The new password was entered privately twice. It is absent from chat, command arguments, environment files and reports. The launcher clears temporary buffers and a marker records the one-use reset.
4. **Passed.** The launcher verified the initial startup, a complete restart and an independent snapshot copy. All three stages passed correct, blank and incorrect authentication, account and grant comparison, 43 table checksums, graceful shutdown and port release. See `fresh-admin-result.json`.
5. All three stages passed. Preserve the final local evidence. Do not repeat the reset. The port is released.

**Administrator status** — Approved clone-only reset completed through private masked entry. Root login passed immediately, after complete restart and on a separately restored snapshot copy. Blank and incorrect passwords were rejected at each stage. All 43 table checksums matched in every stage. Accounts and grants matched, the startup SQL was removed and port 43324 was released. Evidence is in `screenshots/database-rehearsal/fresh-admin-result.json`. Live owner credentials remain unchanged.

## Rehearsal and regression results

- [Migration verification](MIGRATION_010_VERIFICATION_REPORT.md) passed on `probe-4f6cc86cfb`. All nine tables, 83 columns, nine primary keys, seven unique indexes, eight named secondary indexes, 13 foreign keys, seven CHECK constraints, singleton defaults and the media type change passed inspection. Invalid rows were rejected and repeat execution preserved data and history.
- [Physical rollback](DATABASE_ROLLBACK_VERIFICATION.md) passed in `probe-050b7a9f50`. All 43 pre-migration tables matched row counts and checksums, passed integrity checks and retained 009-only history.
- [Owner integration](OWNER_INTEGRATION_TEST_REPORT.md) passed on the isolated schema in `probe-8284d369cc`. The database suite first exposed missing validation of an import actor on a legacy schema without an audit actor foreign key. The import transaction now locks and validates the active user before auditing. A missing actor produces HTTP 403 and rollback. Both subsequent database suite runs passed.

| Check | Result |
|---|---|
| Unit | 197 passed |
| Playwright | 150 passed |
| Database integration | 29 passed, including 11 first-owner tests |
| Combined | **376 passed, 0 failed, 0 skipped** |
| ESLint and production build | Passed |
| Production smoke | Health 200, readiness 200, zero browser page errors |
| Dependency audit | Zero reported vulnerabilities |
| Local production configuration | One accepted configuration and four rejected unsafe variants passed |

The fresh 150-test browser run covered the banner guard change. A later targeted diagnostic across 18 local endpoints intercepted SQL failures and observed zero failed database calls. Optional banners correctly returned unavailable because live 010 remains absent. The browser run emitted one Three.js clock deprecation warning. No supervised live owner credentials were entered and no cloud testing occurred.

## Evidence and release boundaries

[Rendered summary](screenshots/database-rehearsal/fresh-rehearsal-summary.png) · [Authentication probe](screenshots/database-rehearsal/fresh-probe.json) · [Owner suite](screenshots/database-rehearsal/owner-integration-result.json) · [Migration](screenshots/database-rehearsal/migration010-result.json) · [Restore](screenshots/database-rehearsal/rollback-result.json)

The summary image renders sanitized results, including the administrator verification stages. It contains no credential or login session. The owner-login screenshot at `screenshots/owner-acceptance/supervised-owner-login-pending.png` shows the masked form only; no live login was submitted. Retain evidence locally. Public release remains blocked by supervised owner acceptance, approved product data, live Migration 010 authorization, domain and hosting configuration, isolated TiDB verification and a production smoke test. See [deployment preparation](DEPLOYMENT_PREPARATION_REPORT.md). No deployment, push or cloud database change occurred.
