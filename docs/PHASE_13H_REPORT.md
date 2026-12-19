# Phase 13H controlled database security hardening

**19 December 2026 · Phase 13H accepted by the owner**

The owner accepted the automatic phpMyAdmin metadata update during authenticated browser verification and directed that the preference row and timestamp stay unchanged. This is the only explained discrepancy. No unresolved local security or integrity issue remains within the approved scope.

| Final verification | Result |
|---|---:|
| Original database checksums against the earlier reference | **258/259** |
| Client database checksums | 36/36 |
| Row counts | 259/259 |
| Total records | 649 |
| Extended integrity checks | 289/289 |
| Offline manifest | 628/628 |
| Automated regression | 250/250 |

[Phase 13I](PHASE_13I_REPORT.md) includes the accepted timestamp in a fresh baseline. The earlier reference is preserved.

## Cookie authentication on 19 December

The owner approved local phpMyAdmin authentication changes only. Apache's PID file, include chain, alias, served asset and phpMyAdmin 5.2.1 vendor config identified `C:\xampp\phpMyAdmin\config.inc.php`. The protected backup at `D:\MariaDB_Backup_2026_12_18\phpmyadmin-config-20261219-004334` matched the 2,051-byte original by SHA-256. PHP syntax and staged server settings passed before installation. The active configuration then matched the candidate. Apache and the original MariaDB instance stayed running.

The local login now requires credentials. Automatic root selection and the embedded login fields were removed. Empty passwords and arbitrary database servers are disabled. The encryption key is 32 random bytes outside the web root and repository, with separate private session storage. The idle limit is 15 minutes. TCP loopback, Apache's `Require local` rule and all existing control-user settings were retained. The control user successfully read all 19 mapped storage tables.

The HTTP and HTTPS forms opened without automatic access. Empty and incorrect passwords failed. The authorized login rotated the session ID and opened the protected database list. HTTPS authentication and session cookies were HttpOnly, Strict SameSite, Secure, session-only and scoped to the phpMyAdmin path. The HTTP session cookie was usable over loopback. The first immediate logout check was inconclusive, although the protected page was blocked. On repeat the check waited for the redirect to finish, verified cookie removal and saw a login prompt when revisiting the database list. There were zero page errors. Certificate trust, a remote access attempt and a timed 15-minute idle test were outside this local verification. See [phpMyAdmin security](PHPMYADMIN_SECURITY_REPORT.md).

### Database preservation

The starting live baseline matched all 259 checksums. The first browser run automatically posted the console display mode to `/config/set`. phpMyAdmin rewrote the existing root console preference timestamp from 21 October 2019 19:07:09 to 19 December 2026 00:46:33 local time. Its 28-byte settings value matched the restored copy. This changed the checksum of `phpmyadmin.pma__userconfig`, leaving 258/259 matching tables and all 649 rows. The repeat check blocked background saves and confirmed the timestamp did not move again.

All 36 client tables matched. Across the login checks, the complete privilege inventory matched, including nine accounts, seven schema grants, 46 table grants and a proxy grant. All three root entries retained configured password authentication and full privileges with grant option. The restricted runtime and integration identities authenticated, read eight categories each and were denied access to their respective unauthorized targets. Extended integrity checks passed on 289/289 tables.

### Disposable restoration follow-up

The earlier failed launch used a copy of the original settings. Effective option inspection showed that changing the data directory left both InnoDB directory options pointing at the running original. The working and original files lacked the Windows read-only flag. The configuration collision is confirmed, while the earlier operating-system lock or permission cause cannot be distinguished conclusively from the recorded error.

An independent, private disposable copy matched all 628 entries before boot. With explicit isolated paths and no inherited defaults, MariaDB 10.4.32 started read-only on `127.0.0.1:43319`. The original listener stayed on 3306. The restored administrator login worked. All 259 checksums, 649 rows and 289 extended integrity checks matched. The clone exited cleanly and the port closed. See the [rollback plan](ROLLBACK_PLAN.md#isolated-recovery-evidence).

### Website regression after the cookie change

The command session interruption ended the first browser run and its development API process. The API was restarted after checking the port was free. The existing frontend was reused. Liveness, database readiness and the frontend returned HTTP 200. No restart of Apache or MariaDB was needed.

Unit tests passed 123/123. The seven database integration tests passed on the guarded test schema, including staff authentication and authorization. ESLint and the production build passed. The production dependency audit reported zero vulnerabilities. Production smoke passed with HTTP 200 for liveness and readiness and zero browser errors.

The first completed Playwright run passed 119/120. The first About page navigation exceeded the 30-second load timeout before any content assertion. That unchanged case passed individually in 2.5 seconds. The incomplete run and retry are excluded from the count of unique cases. No tests, assertions, timeouts or application code were changed.

The complete single-worker rerun passed **120/120 in 10.4 minutes**. The final suite results are **250 passed, 0 failed, 0 skipped** across 123 unit tests, 120 browser tests and seven isolated database tests. These are fresh runs after the cookie change. The earlier root-hardening results below are historical.

The final HTTP checks returned 200 for the frontend, login form, API liveness and database readiness. Readiness reported a connected database. The original listener remained on IPv4 loopback. The configuration backup still matched its SHA-256, and the offline backup passed all 628 manifest checks. The post-regression live comparison again matched 259 row counts and 258 checksums. No corrective SQL has been issued.

### Proposed Phase 13I approval boundary

The reviewed [Migration 008](../database/migrations/008_admin_management.sql) still matches its rehearsed checksum. The live tracker is absent. If separately approved, the [migration plan](LIVE_MIGRATION_008_PLAN.md) covers a maintenance window, draining writes, a new verified full backup and logical export, isolated restore and rehearsal, then a guarded application on `gk_traders_paints` only. This adds admin tables, roles, permissions, indexes and constraints and modifies existing tables. MariaDB DDL can commit implicitly. Stop on drift or failure and obtain a decision before a live restore that would rewind data.

The migration requires a dedicated local migration identity limited to SELECT, INSERT, CREATE, ALTER, INDEX and REFERENCES on that schema. No such live account, grant, schema change or history stamp was made during Phase 13H. Production runtime grant changes, live owner verification, public deployment and Phase 14 remain outside this scope.

## Earlier root hardening and backup evidence

### Baseline and preflight

Read Phase 13G and its security, migration, deployment and rollback documents. Before the approved outage, original MariaDB 10.4.32, API, frontend and Apache were running. MariaDB remains loopback-only on 3306. At the backup checkpoint, no original account, credential, grant or configuration had been changed; the later approved root authentication change is documented below. The project tree has extensive preexisting modifications; none were reset.

Fresh verification after the original root authentication change: unit **123/123**, Playwright **120/120**, database integration **7/7** (**250/250 total**), ESLint, production build, production smoke and `npm audit --omit=dev` passed. Production smoke reported API liveness/readiness HTTP 200 and zero browser errors. A separate integrity pass checked **289 tables** with zero errors. The 259-table backup baseline still matches, with **649 rows**. The browser suite uses isolated fixtures; live Migration 008 and live admin writes were not performed.

## Backup preparation

Created `D:\MariaDB_Backup_2026_12_18\phase13h-20261218-224329` outside the repository. It contains a `--single-transaction` logical export of `gk_traders_paints`, a system account/grant export, active `my.ini`, active phpMyAdmin config and a SHA-256 manifest. All **4/4** content/config entries matched their recorded hashes. The output directory inherited the protected ACL from the prior inventory folder. The full recovery snapshot and earlier pre-recovery copy were not overwritten.

The initial Phase 13H artifact is a verified logical/configuration backup only. Its system export contains authentication metadata and remains restricted; do not copy it into the project or share it. The subsequent approved offline backup and restore rehearsal are recorded below.

The owner subsequently approved a brief outage. The API received SIGTERM, closed its pool, and the eight `gk_app` sessions drained to zero. MariaDB shut down gracefully; original PID 4620 exited and port 3306 closed. A fresh offline copy was created at `D:\MariaDB_Backup_2026_12_18\full-offline-20261218-20261218-225216`: **627/627 data files**, **14/14 directories including the data root**, 130,536,670 data bytes and active `my.ini`; **628/628 manifest entries** passed size and SHA-256 checks with zero mismatches. Prior backups were preserved. The snapshot is a consistent offline copy, separate from the 4-file logical/config export.

## Restoration and administrator recovery rehearsal

A separate disposable restore rehearsal was copied from the new offline snapshot to `full-offline-20261218-20261218-225216\restore-rehearsal\data`. Its **627/627 files** matched the offline source. MariaDB 10.4.32 started on `127.0.0.1:43319`; passwordless local administrator recovery succeeded on the clone (the original account state was copied). `mysqlcheck --check --extended --all-databases --silent` exited 0. System privilege tables passed. The restricted `gk_app` account authenticated and read eight categories while access to an unrelated schema was denied. The integration account authenticated on its isolated test schema and was denied access to the client schema.

Logical counts and extended checksums after the original restart matched the pre-backup baseline on **259/259 tables, 10 schemas and 649 rows**. The restored clone independently matched that same baseline on 259/259 tables. The restored clone shut down gracefully and its listener closed. This verifies the current offline snapshot can restore and provide administrator recovery access in the disposable test; it does not guarantee every authentication client or phpMyAdmin path.

Original MariaDB restarted on its existing configuration and loopback port 3306 after the approved offline copy. The API was later restored and verified. The original root authentication was changed only in the approved operation below. Migration 008 remains absent and was not applied.

## Isolated authentication rehearsal

A byte-verified disposable copy of the already rehearsed MariaDB tree was started on loopback port **43318** at `phase13h-20261218-224329\auth-rehearsal\data`. It used MariaDB 10.4.32 and explicit clone-only paths. Original MariaDB remained on 3306.

On the clone only, strong random password authentication was configured for its three existing root host entries, preserving their host rows. Results:

- Root authenticated successfully on the clone with the new credential; passwordless root login was rejected.
- The existing restricted runtime account authenticated against the cloned client schema and read its expected category rows.
- Four privilege tables passed SQL extended checks; no grant edits were performed.
- The existing clone's schemas and client data remained available.

The generated clone password was kept outside the workspace in a Windows user-encrypted file protected by user/SYSTEM ACLs; the temporary plaintext file was removed after encryption round-trip verification. No credential value was displayed. This rehearsal does not prove phpMyAdmin cookie authentication, Windows named-pipe access, migration scripts that depend on root, a full restore, or the original administrator's recovery path. The disposable clone remains running on 43318 for review; stop it with its protected local credential when rehearsal evidence is no longer needed.

## Original root authentication hardening

The owner approved changing only the existing `root@localhost`, `root@127.0.0.1` and `root@::1` authentication. Before the change, the original MariaDB 10.4.32 instance was confirmed on `127.0.0.1:3306`; the full backup manifest was reverified **628/628** with zero mismatches; all **259/259** table counts and **649** rows matched the backup record. Logging, binary logging and active audit plugins were off. The API was restored before proceeding and liveness/readiness were HTTP 200.

A strong random credential was stored locally with Windows DPAPI under the current user profile and the user confirmed saving it in their password manager before the change. The clone-rehearsed `ALTER USER ... IDENTIFIED BY ?` operation was applied to the three existing root hosts. No host rows, privileges or unrelated accounts were added, removed or changed.

Verification passed: password-protected local administrator access authenticated as `root@localhost`; an empty-password login was rejected. All three root rows now have configured `mysql_native_password` authentication. `SHOW GRANTS` confirmed all three retain `ALL PRIVILEGES ON *.* WITH GRANT OPTION`. Original inventory remains **9 accounts, 7 schema grant rows and 46 table grant rows**. A row comparison against the isolated pre-change copy confirmed all original account identities, global privilege flags, schema grant rows and table grant rows are present; that clone also contained two extra clone-only accounts and schema grants. The server binds only to IPv4 loopback and reverse DNS maps the tested 127.0.0.1 connection to `root@localhost`, so `root@127.0.0.1` and `root@::1` were verified by stored authentication metadata and grant inspection rather than separate network logins.

The three root credentials use the same user-retained secret. The protected retrieval helper and DPAPI file are outside the repository; no credential was printed, logged, placed in `.env`, Git, screenshots or reports. Existing `gk_app` and integration credentials were not changed. The integration suite passed 7/7, API readiness remained HTTP 200, and the final database integrity pass reported zero errors. Client table counts remained unchanged.

## Post-regression verification on 19 December 2026

This section records the earlier root hardening checkpoint, before the separate phpMyAdmin conversion.

The fresh 250-test run had zero failures and zero skips. The production dependency audit reported zero vulnerabilities. The original listener remained on IPv4 loopback. The frontend, API liveness and database readiness each returned HTTP 200. Fresh runtime and integration connections each read eight categories from their respective schemas. MariaDB denied the runtime account access to the global privilege table and denied the integration account access to client categories.

The original data matched **259/259 extended table checksums and row counts**, including **36/36** tables in `gk_traders_paints`. The comparison covered 649 rows across ten schemas. The four files in the logical backup passed hash verification. The active phpMyAdmin configuration matched its saved copy.

The first inventory comparison flagged a real change in the stored root access mask. The original export had all 64 bits set. After the password change the low 30 bits were set. For each of the three root hosts, MariaDB 10.4.32 reports all 30 privilege flags enabled in `mysql.user`, 29 global privileges with grantability in `information_schema.USER_PRIVILEGES`, and full global privileges with grant option in `SHOW GRANTS`. The raw mask changed while effective permissions on this version were preserved. All three authentication settings matched one another.

The original export confirms all six other account records were byte-identical, all seven schema grants and 46 table grants matched, and the proxy grant matched after comparing timestamps in UTC. No extra accounts were added. This comparison is independent of the authentication clone on port 43318.

During the investigation the same approved credential was applied twice to the three root entries. A separate server-side prepared statement attempt returned a syntax error. A subsequent attempt to restart the old rehearsal on 43319 failed because InnoDB could not open `ibdata1` for writing. The original remained available and all 628 offline manifest entries passed re-verification. The disposable working directory and runtime logs are outside the manifest. The [new isolated restore](#disposable-restoration-follow-up) subsequently passed.

The original server log reviewed after regression had four expected empty-password denials and 12 aborted connection warnings, eight for the runtime account at the end of smoke testing. There were no error-level entries in that log. Fresh database connections and readiness checks succeeded.

## Original instance

MariaDB remains bound to `127.0.0.1:3306`. The application continues to use the restricted `gk_app` account; its credentials, grants and host restriction were not changed.

The administrator change left phpMyAdmin untouched. The separately approved cookie conversion and verification are recorded above.

## Live Migration 008

The file SHA-256 remains `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. Original schema has Migration 007 marker, no Migration 008 marker, and unknown 001–006 history. Migration 008 was not run. The live migration plan still requires a separate approval, isolated restored rehearsal evidence, a full consistent backup and maintenance window.

## Rollback and remaining gates

If the new credential becomes unavailable or administrator access fails, stop writes, preserve the current data directory and use the verified full snapshot only under the documented offline rollback procedure. Restoring the full snapshot rewinds all databases to backup time and can lose later writes; reconcile those writes before any restore. Do not repair individual privilege files while MariaDB is running.

Use the [configuration rollback procedure](ROLLBACK_PLAN.md#phpmyadmin-configuration-rollback) for phpMyAdmin issues. Live Migration 008, migration and runtime grants, owner authentication and public deployment remain separately controlled. Phase 14 has not started.
