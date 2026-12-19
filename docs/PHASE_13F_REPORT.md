# Phase 13F controlled database recovery

**18 December 2026 · Original instance recovered · Phase 13 implementation accepted**

The owner approved replacing only four rehearsed MariaDB system-table files. This report records the original-instance result. The earlier [Phase 13E investigation](PHASE_13E_REPORT.md) describes the corruption and isolated reconstruction. No live application migration, account change, password reset, or client-record edit was performed.

## Backup and change control

- The prior `D:\MariaDB_Backup_2026_12_18\verified-copy-20261218-211931` snapshot remains untouched. It contains the damaged state and was not a tested restore or a proven clean-shutdown copy.
- A new offline pre-change copy is `D:\MariaDB_Backup_2026_12_18\pre-recovery-20261218-214904`. The current source and destination each had **627 data files, 14 folders, and 130,546,447 bytes**. All 627 paths, sizes and SHA-256 hashes matched. The separate active `my.ini` matched, yielding **628 manifest entries** in `manifest-sha256.csv`. Drive D had 310,490,050,560 free bytes before copying and 310,358,151,168 afterward. This is a verified file copy, not a tested restoration. Access to the new copy is limited to the current Windows user and SYSTEM.
- The stopped original matched all 627 post-failure rehearsal input files byte for byte. MariaDB 10.4.32 and the active configuration matched the isolated rehearsal. Port 3306 was closed, no original MariaDB process was running, and the API/frontend were stopped before installation.
- The stalled disposable clone was confirmed as PID 26300, `C:\xampp\mysql\bin\mysqld.exe`, with the isolated `inventory-20261218-213051\isolated\data` directory and no listener. It was stopped under the owner's specific Phase 13F authorization. No original or unrelated process was terminated.

The exact installed set is below. The four old files were copied to `pre-recovery-20261218-214904\replaced-original` and hash checked before installation. A separate `four-file-change.csv` records the same values. Staged copies passed read-only extended Aria checks: `mysql.db` 7 rows, `mysql.procs_priv` 0 rows and `mysql.proxies_priv` 1 row. After installation, a comparison with the new offline backup found **exactly these four differences** before startup; every other file, including the client data files and transaction logs, remained byte identical.

| File under `mysql` | Before SHA-256 | Installed SHA-256 |
|---|---|---|
| `db.MAD` | `b4a5b89df204b902b899721472416a8e832d0478ed09ac4d1e7dba94351556aa` | `c8d9f505dbc1143efd43ad853fdaeb3c68ed2afbdfa0558a56c9eae0f48f89d8` |
| `db.MAI` | `9db964f77baf6ce33d1c5230b1899ad046d0240ceb2c28c2997598f27f2f7d3e` | `7313e79396243f3236c93754464d9ef74c7ae81572027aa0d2bb48c47b8c3900` |
| `procs_priv.MAD` | `093d60d81dc41de78f9aa94979fe4176084821698d973f52a949bc6cb24adc14` | `f0e986a67b2e1c6c0b27f3f64f9be322954290b9c0129fb6504b94beecabb287` |
| `proxies_priv.MAD` | `3140755c5224fac6bc3c995277d007dd51a9f0689d5468be9ea7c1921edf0830` | `76865a46b3a48735a5b94fde8231b70779463359042517a474b8f72a093da4dd` |

## Original instance verification

- MariaDB started on its existing configuration and remained listening only at `127.0.0.1:3306`. Its startup log recorded readiness and no new error, corruption, lost-row or checksum messages. Apache remained available on ports 80 and 443.
- Extended SQL checks returned OK for `mysql.db`, `mysql.procs_priv`, `mysql.proxies_priv`, `mysql.global_priv`, `mysql.tables_priv`, `mysql.columns_priv`, and `mysql.roles_mapping`. `mysqlcheck --check --extended --all-databases --silent` exited 0.
- Live privilege counts are 7 schema rows, 46 table rows, 9 global account rows, 0 routine rows and 1 proxy row. Each of the **7 schema grants and 46 table grants** matched the offline recovered inventory by identity and privileges, with zero differences. All six non-root named accounts have global access mask zero. No grant was added or broadened.
- The existing `gk_app@127.0.0.1` and `gk_test_runner_20261217@127.0.0.1` credentials authenticated. Each could read its designated categories and was denied the other's schema. The guarded integration suite used the existing isolated test schema on port 3306: **7 executed, 7 passed, 0 failed, 0 skipped**.
- All previously present database names remained available, including `gk_traders_paints`, the G.K. test schemas, `jmart`, `portfolio`, `mysql`, `phpmyadmin` and `test`. A clean, separate copy of the successful second rehearsal was started on loopback port 43317 for comparison. Exact row counts and `CHECKSUM TABLE ... EXTENDED` values matched for **259/259 non-system tables across 10 schemas, totaling 649 rows**. The comparison was repeated after regression tests with the same result. This verifies the tested logical table contents; it does not establish application-owner sign-off for `jmart` or `portfolio`.
- The recovered API and frontend listen on their original ports 4000 and 5173. `GET /api/health` and `GET /api/health/ready` returned HTTP 200. Categories, brands, products, home, catalogue and admin-login routes loaded. An unauthenticated admin API request returned HTTP 401. One live user row exists, but no owner credentials were supplied, so a successful live owner login was not tested.

## Final post-rehearsal verification

| Check | Actual result |
|---|---|
| Unit | 123/123 passed, 17 files |
| Playwright | 120/120 passed; responsive and browser checks included |
| Database integration | 7/7 passed on the authorized isolated test schema; 0 failed or skipped |
| Total automated suites | **250/250 passed; 0 failed, 0 skipped** |
| ESLint | Passed, zero warnings |
| Production build | Passed |
| Production smoke | Passed; liveness 200, readiness 200, browser errors 0 |
| Database integrity | All seven named system privilege tables OK; all-database extended check exit 0 |
| Security | Loopback database binding; six named non-root global masks zero; cross-schema reads denied; anonymous admin API denied |

The 13 database-backed management checks below are additional to the 250 suite tests. Final production smoke used the newly built site, returned HTTP 200 for liveness and readiness and recorded zero browser errors. The browser run refreshed the responsive [Phase 13 captures](screenshots/phase-13/) (48 image files across login, dashboard, module and viewport cases). `git diff --check` returned 0; existing line-ending notices did not indicate whitespace errors.

## Migration 008 rehearsal and admin persistence

The local `008_admin_management.sql` SHA-256 matches the approved rehearsal candidate: `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. The live client schema has no `phase13_admin_migrations` table; Migration 008 was **not** applied there. Migrations 001–006 remain unstamped because their legacy history is unknown. The project-root `.env` still has no configured live migration-account credential. The older Phase 13 test schema contains a different historical Migration 008 checksum and was not used.

A disposable MariaDB clone on port 43317 contains a separately restored `gk_test_phase13f_20261218` schema from the copied client profile. Its Migration 007 marker matches the current reviewed checksum. The dump was written only in the restricted recovery folder. Before migration, all **36/36 restored table counts and extended checksums** matched its source. The clone and dump are rehearsal material; they do not change the original client schema.

The owner separately approved two new accounts **only** on the disposable clone. `gk_mig_phase13f@127.0.0.1` received SELECT, INSERT, CREATE, ALTER, INDEX and REFERENCES; `gk_test_app_phase13f@127.0.0.1` received SELECT, INSERT, UPDATE and DELETE. Their database patterns escape every underscore to restrict the grant to the exact test schema. Both have global access mask zero and no GRANT OPTION. Private 36-byte random credentials were generated locally and kept out of Git, logs and this report. The temporary plaintext credential file was removed after testing; its Windows user-encrypted replacement is in the restricted recovery folder and was verified decryptable under the current account. The original instance contains neither account nor the new test schema.

The guarded runner applied Migration 008 using `gk_mig_phase13f` on the clone. A second run saw the matching tracker and made no SQL changes. A deliberate invalid acknowledgement failed before DDL, leaving its marker and table count unchanged. The migrated clone has **43 tables**, including the seven expected additions; metadata comparison found 26 added columns on existing tables, three reviewed enum expansions, 24 new indexes, 11 new foreign keys and two new check constraints, with **zero missing baseline tables, columns, indexes or constraints**. The expected marker and checksum are recorded in `phase13_admin_migrations`; canonical `schema_migrations` remains empty. All **64 preexisting source rows** matched the migrated copy across every original column. Whole-table checksums for `colour_palettes`, `roles` and `users` differ because of new columns or the six added administrative role rows; the old-column comparison found no lost or altered source row.

The existing guarded admin database verifier passed: readiness 200, stored login, all admin read modules, role denials, disabled-account recheck and fixture cleanup. Its grant parser was corrected to recognize MariaDB's escaped underscore display while still requiring the exact schema scope. Its cleanup now removes dependent test sessions and audit rows before deleting fixture users.

A new guarded [management persistence verifier](../backend/scripts/verify-phase13-management-test.js) ran through the restricted test application account and passed **13/13 checks, zero failures and zero skips**. It verified product creation/editing/publication, packaging and variants, stale-edit conflicts, stock adjustment/history/negative-stock rollback, image upload/association/public visibility/removal, manufacturer PDF upload/publication, customer enquiry assignment and internal notes, staff creation, role denials, disabled-account session revocation, audit rows, malformed-input rejection and logout token revocation. Every asserted change was checked against MariaDB, and all test rows and uploaded files were removed afterward.

Security tests confirmed both clone accounts authenticate only as their named loopback identities, have no global privileges, cannot read the copied client schema, and are denied operations outside their approved grants. The test application account was denied CREATE TABLE; the migration account was denied UPDATE. The original instance still has **7 schema grants, 46 table grants, 9 account rows, zero clone accounts, zero clone test schemas and no live Migration 008 marker**. Its 259-table logical baseline, liveness and readiness still match.

**Phase 13 implementation acceptance: complete locally.** The isolated migration, persistence, security and final regression gates passed. The disposable clone shut down cleanly with no error or corruption lines and its loopback listener closed. The original MariaDB, API, frontend and Apache remain available. Live Migration 008 deployment, original-instance grant changes, successful live owner login and production deployment remain separately approval-controlled. Phase 14 has not started.

## Rollback and monitoring

Keep both timestamped full copies and the four original files. If another issue appears, stop application writes, capture the current full database state, and review it against the pre-change manifest before any rollback. A rollback of the four files after startup could mix time states and reintroduce the known corruption; it must be rehearsed on a disposable clone and separately authorized. Review the original MariaDB error log for recurrent Aria corruption. The cause of log text appearing in the three damaged data files remains unknown.

The clone's pre-migration logical dump is `D:\MariaDB_Backup_2026_12_18\inventory-20261218-213051\phase13f-client-clone.sql` (52,414 bytes; SHA-256 `8e04a0bed2a144eeb45ff2bf63146e3b4893e92b4402125e8e0827f8010019af`). If a further rehearsal fails, discard that **disposable** clone and restore into a fresh isolated schema from the protected dump. MariaDB DDL commits implicitly, so SQL transaction rollback does not undo Migration 008. A live migration needs a new coordinated backup, schema and grant review, maintenance window, owner approval and its own rollback rehearsal. It has not been attempted here.

The local administrative database identity accepted a passwordless loopback connection during privileged verification. This preexisting XAMPP configuration was left unchanged under the owner's no-password-change instruction. Review and harden administrative access before production use. The recovered instance is loopback-bound, but owner login, production TLS/proxy settings, backup restoration drills and deployment approval remain outstanding. No original account credential or grant was changed during Phase 13F.
