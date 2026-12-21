# Disposable Clone Administrator Authentication Recovery

## Current decision on 20 December 2026

The old snapshot retry workflow is retired. Preserve both protected backups. The stale 43323 listener PID 1484 was verified and shut down through its own Windows MariaDB event with exit code 0. Existing instances on 3306 and 43322 remained in place.

The fresh 43324 copy is offline after the approved clone-only administrator reset. Authentication passed immediately, after restart and on a separate restored copy. Blank and incorrect passwords were rejected at every stage, with all 43 table checksums and original user and grant inventory preserved. Use the [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) for evidence. No live account was changed.

Separate restricted accounts passed immediate, post-restart and independently copied snapshot authentication tests with both negative login controls. Migration 010, physical rollback and all owner tests passed on independent disposable copies.

## Historical diagnosis of the previous workflow

### Initial failure on 43322

The masked launcher was configured for `root` at `127.0.0.1:43322`, schema `gk_traders_paints`. MariaDB returned `Access denied for user 'root'@'localhost' (using password: YES)`. The server therefore received the login on the intended clone and resolved it to `root@localhost`; authentication failed before the launcher created any account or changed any schema. The password text was not logged or added to a file. The one failed attempt was not retried.

The PowerShell prompt uses `Read-Host -AsSecureString`. The launcher passes the transient value through the child process environment to the Node connection, clears that environment value on exit, zeroes the temporary BSTR, and disposes the secure string. `verify-isolated-clone-admin.js` specifies host `127.0.0.1`, port `43322`, username `root`, and expects `CURRENT_USER()` to resolve to `root@localhost`.

## Authentication metadata inspected

To avoid changing the running clone, a new diagnostic working copy was copied from the pre-Migration-010 offline snapshot. All 903 data files matched that snapshot's manifest entries by size and SHA-256 before the diagnostic server started. The copy alone ran on `127.0.0.1:43323` with `--skip-grant-tables`; the live server and rehearsal clone were not started with authentication bypassed. The query selected only `User`, `Host`, and `plugin` from `mysql.user`, never `Password`, `authentication_string`, or another hash field. The diagnostic copy was then shut down.

The source snapshot has three root host rows (`localhost`, `127.0.0.1`, `::1`), all with `mysql_native_password`. The snapshot was made after the root-hardening date documented in `DATABASE_AUTHENTICATION_HARDENING.md`; the prior recovery report records successful protected administrator access on the source restore. This supports that the clone snapshot contains password-based administrator entries, but it cannot establish whether the password entered in the failed prompt matches. Password hashes are one-way and were not inspected. No evidence establishes an older plaintext credential.

## Backup and isolation checks

The immutable pre-Migration-010 snapshot at `D:\MariaDB_Backup_2026_12_19\pre-migration010-rehearsal-20261220-123858` passed a fresh 904/904 manifest check with zero missing files, size mismatches, or SHA-256 mismatches. The live instance remains `127.0.0.1:3306` with the original datadir/config. The rehearsal clone remains `127.0.0.1:43322` with the distinct clone datadir and `isolated.ini`. The scratch diagnostic copy is separate on port 43323 and is stopped. The live baseline has not been modified.

Sanitized evidence: [clone admin auth diagnostic](screenshots/database-rehearsal/clone-admin-auth-diagnostic.json).

## Snapshot 903/904 file-count diagnosis — 20 December 2026

The original frozen pre-010 snapshot contains 904 manifest rows and 904 physical files excluding its manifest. A full pass found zero missing files, size mismatches, hash mismatches, unlisted files or absent inventory paths.

The password-bearing recovered snapshot at `D:\MariaDB_Backup_2026_12_20\pre-migration010-auth-recovered-20261220-143214` contains 903 manifest rows and 903 physical files excluding its manifest. Every row matches its SHA-256 and byte length; there are no missing, unlisted, duplicate or absent paths. It has 902 data files plus `isolated.ini`.

The sole data-path difference from the original snapshot is `data\ibtmp1`. MariaDB deletes/recreates this temporary InnoDB tablespace during server startup/shutdown. The recovery copy was cleanly shut down before the password-bearing snapshot was made, so this transient file was absent. No user table or system-table file is missing. The verifier previously hard-coded the original 904 entries for both snapshots, so it rejected the correct 903-entry dynamic snapshot despite zero file/hash errors. It now pins the immutable original snapshot to 904 entries and verifies any newly generated snapshot against its own manifest and exact physical inventory (no missing or unlisted paths). Data-copy verification likewise uses the source snapshot's entries and requires exact inventory and hashes. This retains integrity checks without adding back a stale temporary tablespace or weakening hash validation.

The 18 December protected copy's 630 manifest entries all match; it also has one unlisted `robocopy.log` generated outside the manifest. The pre-009 directory's 643 original manifest entries all match; its separately restored clone directory was added after that manifest and is not part of those 643 entries. Neither extra item was treated as a checksum-covered file. The original frozen pre-010 snapshot and the new recovered snapshot are exact-manifest inventories as noted above.

## Migration 010 legacy-name conflict

Inspection of the snapshot-derived copy found two zero-row legacy tables whose names collide with canonical Migration 010 names. `bookings` has 16 columns, five indexes and one outgoing foreign key to `customers`; `loyalty_transactions` has seven columns, four indexes and three outgoing foreign keys to existing legacy reward/admin tables. Neither table has inbound foreign keys, triggers, or referencing views. Migration 009 is present and Migration 010 is absent.

The original migration uses `CREATE TABLE IF NOT EXISTS`; running it directly would silently retain the incompatible legacy definitions. The rehearsal runner now checks the exact reviewed columns/types/indexes/foreign keys and zero rows, refuses unexpected objects or nonempty tables, then renames only those two clone tables to `bookings_legacy_pre010` and `loyalty_transactions_legacy_pre010`. The original tables and contents remain preserved. It then creates and validates the nine canonical tables. The original pre-Migration-010 snapshot remains the rollback source and is never altered. See [legacy table audit evidence](screenshots/database-rehearsal/legacy-table-audit.json).

## Historical launcher audit — 2026-12-20

### Authentication result and cause boundary

The latest failure occurred during `mysql.createConnection` before the recovery helper could query the instance. MariaDB returned `ER_ACCESS_DENIED_ERROR` / 1045 for the hard-coded `root` connection to 127.0.0.1:43323. The launcher and helper contain no password formatting, shell quoting, or username/port interpolation: PowerShell obtains a masked `SecureString`, converts it to a BSTR in process memory, and supplies the resulting string through a process-scoped environment variable inherited by Node; mysql2 receives it directly as `password`. The recovered snapshot manifest has 903 entries and every file size/SHA-256 and inventory entry matched. The diagnostic server was confirmed to use its generated recovery.ini and a separate datadir.

The evidence establishes that MariaDB rejected the credential received for that snapshot copy. It does not safely distinguish a prompt-entry mismatch from a changed credential state within the copy; the supplied password is unavailable by design and no password hashes were read. No password reset was performed to investigate this. A fresh isolated automated run verified the same PowerShell process-environment transfer and MariaDB 10.4.32 plugin/account path with locally generated disposable credentials. Correct input succeeded and incorrect input returned 1045. The owner subsequently approved one fresh-copy administrator reset and its complete three-stage verification passed.

### Shutdown failure

After 1045, the launcher `finally` block retried authenticated shutdown with the same rejected credential. That cleanup could not authenticate, leaving its temporary port 43323 server running and producing the “shutdown needs operator review” warning. That stale process was PID 17896, `mysqld.exe`, with config `D:\MariaDB_Backup_2026_12_20\clone-auth-recovery-20261220-150203\recovery.ini` and its matching generated `data` directory. It was ended only after checking its exact executable, config, datadir, PID and 127.0.0.1 listener. No other MariaDB process was stopped.

### Implemented safeguards and automated E2E

- Port 43323 occupancy is rejected before starting another MariaDB process.
- Startup failure cleanup is limited to the exact process started by the launcher and matching executable/config.
- Authentication shutdown reports sanitized status; no password is printed.
- Shutdown polling verifies PID/executable/config and port owner for up to 120 seconds.
- If authentication failed, the failure cleanup may end only the exact disposable working-copy process after verifying its generated recovery config and datadir under the newly created recovery folder. It cannot target port 3306 or 43322.
- Added `backend/scripts/test-isolated-clone-recovery-e2e.ps1`. It verifies the immutable snapshot first, uses a fresh data copy and generated temporary credential, tests correct and incorrect passwords, repeated execution, graceful shutdown, loopback port conflict rejection, and cleanup after failed authentication.

Actual E2E result: snapshot 903/903 verified; temporary credential setup passed; wrong password rejected at `target-guard`; correct password passed twice; graceful shutdown released 43323; conflict rejected before server startup; failed-auth cleanup ended only the verified temporary process; live port 3306 untouched.
