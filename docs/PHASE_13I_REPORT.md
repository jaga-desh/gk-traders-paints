# Phase 13I preparation and verification

**19 December 2026 · Approvals A, B, C and D completed. Live Migration 008 and restricted runtime grants verified.**

**Current state after Approval D:** the original `gk_app@127.0.0.1` now has the reviewed 36 table-grant entries, with no schema or global privilege. The earlier sections below preserve the decision history at each approval. See [runtime permission verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md) for the current inventory, isolation results and rollback. Live owner login and admin writes remain unverified on the original.

## Approval D final verification, 19 December 2026

The approved table matrix was reconciled against the backend SQL, authentication, authorization and audit paths. A protected pre-change snapshot captured nine accounts, seven schema grants, 46 table grants, the exact 008 checksum, all 266 non-system table counts and checksums, and 296 table integrity checks. The existing full offline backup and its restoration proof were preserved. A protected rollback script contains only the proposed new privilege revocations.

On the disposable migrated clone, the test runtime identity was reduced to the original 27 table grants and then given exactly the approved additions. The final profile had 36 table grants, zero schema/global grants. Both verification scripts passed: 13/13 authentication checks and 13/13 management groups, with zero failed or skipped. Twelve prohibited database operations were denied. Fixture cleanup used a separate clone-only connection; it was not a runtime permission. After cleanup, 41/43 raw client table checksums matched the live client, and the other two differed only in the expected Migration 008 role creation and application timestamps. All 43 row projections matched after excluding those timestamp fields. The clone shut down cleanly and its listener closed.

Only after those results, Approval D added 56 exact table operations to the original `gk_app@127.0.0.1`: nine SELECT, 24 INSERT, 15 UPDATE and eight DELETE across 27 tables. Nine tables gained their first runtime grant entry. The current inventory is **nine accounts, seven schema-grant rows and 55 table-grant rows**, including **36** runtime entries. The original account has no schema-wide or global privilege or grant option. All seven prior schema rows, all 19 other-account table rows and all nine account identities/plugins matched the protected inventory. The runtime account read the 008 tracker and its approved checksum. Original metadata remained at 43 tables, 377 columns, 140 indexes, 45 foreign keys and nine check constraints.

The final read-only comparison after the full browser suite matched **266/266** original table counts and extended checksums, **296/296** integrity checks and the exact runtime permission matrix. There was no original client row or schema change under Approval D. Runtime cross-schema and system-table reads were denied. Passwordless root authentication remained rejected. API health, database readiness, categories, brands, products, offers, settings, frontend and the phpMyAdmin login form returned HTTP 200. An unauthenticated admin dashboard request returned HTTP 401. Three follow-up phpMyAdmin requests returned HTTP 200 in 1292, 649 and 505 ms, so the earlier isolated eight-second timeout was not reproduced. No Apache error appeared in the inspected log tail.

| Fresh Approval D check | Executed | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit tests | 123 | 123 | 0 | 0 |
| Playwright browser tests | 120 | 120 | 0 | 0 |
| Guarded database integration tests | 7 | 7 | 0 | 0 |
| **Automated total** | **250** | **250** | **0** | **0** |
| Isolated auth checks, separate from total | 13 | 13 | 0 | 0 |
| Isolated management groups, separate from total | 13 | 13 | 0 | 0 |
| Isolated prohibited-operation probes | 12 | 12 denied | 0 | 0 |

ESLint, production build and production smoke passed. The smoke run reported zero browser errors and produced two fresh production-preview screenshots in the protected Approval D evidence folder. `npm.cmd audit --omit=dev --audit-level=high` reported zero vulnerabilities. All original website services stayed available; no database outage was needed for these grants. The protected evidence path is `D:\MariaDB_Backup_2026_12_19\phase13i-runtime-20261219-084827`.

**Current acceptance:** Approval D's restricted runtime permissions and isolated management persistence are verified. Live owner login, session behavior and authorized live admin writes require a separate [Phase 13J approval](PHASE_13J_OWNER_AUTHENTICATION_PROPOSAL.md). No owner credential was used or changed. The optional blog feed remains on its established fallback because of the separate [legacy query compatibility issue](BLOG_COMPATIBILITY_PROPOSAL.md). Public deployment, infrastructure, HTTPS and Phase 14 were not started. A grant-only [rollback procedure](ROLLBACK_PLAN.md#approval-d-permission-rollback) is prepared; no rollback was executed.

## Historical Approvals A–C checkpoints

Fresh post-migration regression passed 123 unit, 120 browser and seven guarded database integration tests, for **250/250** automated tests. The migrated isolated clone separately passed 13 authentication checks and 13 management groups. ESLint, production build, production smoke and the production dependency audit passed. See the [live report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) for exact results and the [runtime permission matrix](RUNTIME_DATABASE_PERMISSION_MATRIX.md) for the remaining admin grant decision.

The owner accepted [Phase 13H](PHASE_13H_REPORT.md) and the single automatic phpMyAdmin preference timestamp update. The historical comparison remains **258/259 checksums**. The more recent pre-migration baseline matched **259/259 current checksums**, **649 records** and **289/289 integrity checks**. The approved [live Migration 008](MIGRATION_008_LIVE_EXECUTION_REPORT.md) has since added seven tables and preserved all original client row values. The stored phpMyAdmin preference and timestamp were left alone.

## Original instance and new baseline

MariaDB 10.4.32 remained on `127.0.0.1:3306`, PID 11956, with the original data directory `C:\xampp\mysql\data`. Authenticated administrator inspection succeeded. All three root host entries retained configured native password authentication. The active phpMyAdmin cookie configuration matched the secured copy, the private key and session access checks passed, and HTTP returned a login form. The earlier passwordless denial and authenticated cookie and logout tests are recorded in Phase 13H. This inspection avoided another authenticated phpMyAdmin browser session.

The restricted `gk_app@127.0.0.1` account authenticated and read eight categories. Its global mask is zero. It has 27 table grants, including INSERT on enquiries. The complete inventory contained nine accounts, seven database grants, 46 table grants and one proxy grant. No original permissions changed.

The new private directory is `D:\MariaDB_Backup_2026_12_19\phase13i-20261219-012000`. The Windows user and SYSTEM have access. Keep its protected files outside Git.

| Evidence | Verification |
|---|---|
| `baseline/inventory.json` | 12 schemas excluding information and performance schemas, table and column definitions, indexes, keys, constraints, non-system counts and extended checksums, integrity, account metadata without passwords, grant scopes and trackers |
| `baseline/client.sql` | 45,212 bytes from a single-transaction logical export of the 36 InnoDB tables. Three independent restores each matched all 36 table checksums, counts and metadata |
| `baseline/my.ini` and `baseline/phpMyAdmin-config.inc.php` | Matched active files by SHA-256 |
| `baseline/manifest.json` | Four verified inputs, 1,868,523 bytes, excluding the manifest itself |
| `rehearsal/manifest.json` | 13 verified evidence files, 982,426 bytes, including the reviewed command input, comparisons and clone test results |
| `smoke` | Two new production-preview screenshots in separate output folders |

The accepted timestamp at 00:46:33 local time is part of this baseline. The closing comparison found no drift in the captured schema, records, privileges or trackers. Relative to the earlier offline reference, only `phpmyadmin.pma__userconfig` differs. The original integrity check again passed on all 289 base tables. No original service was stopped or account, grant, migration, setting or client row changed.

## Migration decision

`database/migrations/008_admin_management.sql` still has SHA-256 `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. The original `gk_traders_paints` has 36 tables and 64 rows, the verified 007 marker, no 008 tracker and an empty `schema_migrations`. History for 001–006 remains unknown and unstamped.

The [isolated rehearsal](MIGRATION_008_REHEARSAL_REPORT.md) preserved all 64 original rows and verified 43 tables. The restricted runner and a second command-line rehearsal succeeded. A missing acknowledgement and an empty marker each stopped execution as intended. A clean logical restoration recovered the original 007 profile into another empty schema. The temporary server exited with code 0 and port 43320 closed.

The initial rehearsal used the previous offline snapshot, which predates administrator hardening. Approval A later added a current full offline backup of the original and verified its restoration. The new backup includes the complete system privilege schema and all other databases. The phpMyAdmin cookie key and application environment remain in their protected external locations and are outside the new manifest. Follow the [live plan](LIVE_MIGRATION_008_PLAN.md) and [execution checklist](MIGRATION_008_EXECUTION_CHECKLIST.md) only after the remaining approvals.

## Fresh regression

| Suite | Executed | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit, 17 files | 123 | 123 | 0 | 0 |
| Playwright, single worker, 13.1 minutes | 120 | 120 | 0 | 0 |
| MariaDB integration on port 43320 | 7 | 7 | 0 | 0 |
| **Automated suite** | **250** | **250** | **0** | **0** |
| Additional admin management groups | 13 | 13 | 0 | 0 |

The seven integration tests ran on the clone's `gk_test_phase12_20261217` via process-only host and port overrides. Their canonical migration checks are separate from the restored legacy 007 → 008 tests. The management suite used the new exact clone profile. The authentication and authorization script, migration checks, denials and restoration checks are reported separately from the 250 tests.

ESLint, production build and production smoke passed. `npm.cmd audit --omit=dev` reported zero vulnerabilities. Smoke observed zero browser errors. The original API liveness and readiness, frontend and unauthenticated phpMyAdmin form each returned HTTP 200 after the clone stopped.

Playwright's explicit screenshot paths refreshed regular website captures in earlier phase folders despite the separate test results directory. Phase 12 database evidence and the external backup sets were untouched. The smoke script now accepts `GK_SMOKE_OUTPUT_DIR` so this run stored its two captures separately. No website behavior or assertions changed.

## Approval gates completed

1. Approval A completed the drained maintenance window, full offline backup and isolated restore.
2. Approval B created and verified the exact-schema temporary migration account. Approval C removed it after the live migration passed.
3. Approval C approved the reviewed SQL and marker after the backup, restore and preflight passed. The [live report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) records the result. Runtime grant expansion remains a separate decision.

The current runtime can serve the public catalogue but lacks admin management permissions. The optional blog feed still returns `unavailable` because the legacy table uses `is_published` and the current query expects `status`. This matches the smoke assertion on the existing site. Migration 008 leaves the blog schema unchanged. Owner authentication, production deployment and Phase 14 remain outside this work.
## Approval A offline backup, 19 December 2026

The owner approved the original instance outage and full backup only. The maintenance window began with the fresh baseline at 08:12:01 local time. After an unexpected service stop between initial checks, the original was restarted under its existing configuration and the full pre-backup check passed. The deliberate SQL shutdown began at 08:14:11. The server logged a normal shutdown and completed it before copying. The unchanged original returned to ready state at 08:15:32, so the deliberate database outage was about 81 seconds. Frontend, API and Apache were restored by 08:15:55. No client sessions or active InnoDB transactions were present at the shutdown guard.

The protected backup is `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201`. Its offline data tree has **627 files in 14 folders** and **130,539,785 bytes**. Every source and copy size and SHA-256 matched. The complete frozen manifest covers **634 files and 130,628,540 bytes**, including the active MariaDB and phpMyAdmin configurations, the protected logical export, migration baseline and the full data tree. Only the Windows account and SYSTEM have directory access. The earlier Phase 13I and December 18 backups were preserved.

The new backup was restored into a private copy on `127.0.0.1:43321` with all storage and runtime paths inside the copy. All **259/259 non-system table checksums**, **289/289 table integrity checks**, **649 records**, **9 accounts**, **7 schema grants** and **46 table grants** matched. Root recovery access, restricted runtime access and restricted integration access succeeded. The clone retained 007, lacked 008 and had no canonical 001–006 stamps. The clone shut down cleanly and its port closed. The backup manifest was checked again after restoration and had zero mismatches.

The original service returned on port 3306 with protected administrator access. Frontend, API health, API readiness and the phpMyAdmin login form returned HTTP 200. Seven database integration tests passed with writes confined to the isolated test schema. The original records and account and grant counts still matched the new baseline at 259/259 checksums after the test.

The optional blog feed issue remains. The application queries `blog_posts.status`, while the live table has `blog_posts.is_published`. Migration 008 does not alter `blog_posts`. A separate proposal should change the read query to use the existing publication flag and preserve the published date condition, with isolated and browser regression. This proposal has not been implemented under Approval A.

At the end of Approval A, the reviewed Migration 008 file had SHA-256 `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. The original was still on 007 at that point. Approval B subsequently created the temporary account, and Approval C later executed 008 and removed the account. No original client record, administrator credential or phpMyAdmin setting changed.

## Approval B temporary migration identity, 19 December 2026

The owner approved creation of one temporary original-instance account and later revocation and removal after a successful approved migration or cancellation. The work was performed on the original `127.0.0.1:3306` instance with the expected data directory, secure administrator access and loopback binding. SQL general and slow logs and binary logging were off. The canonical Migration 008 hash matched `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. Before creation, 259/259 checksums, 289/289 integrity checks, 649 records, the verified 007 marker, absent 008 tracker and empty 001–006 history matched the fresh backup baseline. The proposed identity did not exist.

A 48-byte random credential was generated locally and protected with Windows DPAPI in the current user's private credential store. The credential file has access for only the current Windows user and SYSTEM. Its secret was not printed, added to the project environment or stored in Git. The new identity is `gk_mig_phase13i@127.0.0.1`, scoped only to the escaped `gk_traders_paints` schema. Its exact effective privileges are **SELECT, INSERT, CREATE and ALTER**, with no global privilege mask, grant option or unrelated schema grant. Four denied probes covered system-table access, an unrelated schema and prohibited UPDATE and DELETE operations. No schema-changing permission probe ran on the original.

| Inventory | Before | After |
|---|---:|---:|
| Accounts | 9 | 10 |
| Schema grants | 7 | 8 |
| Table grants | 46 | 46 |

Every pre-existing account and grant row matched the pre-change inventory byte for byte. Administrator, runtime and integration logins succeeded. After creation, all 259 table counts and checksums still matched the fresh baseline, including the 36 client tables and 649 total records. API health, database readiness, frontend and the local phpMyAdmin login form returned HTTP 200. Passwordless root login remained denied. Migration 008 is still unapplied.

The Windows System log contains an Explorer initiated power off event at 01:44:06 before Approval A. MariaDB's available log does not establish an independent database failure cause. The original service was successfully restarted and has remained available through Approval B. The 634-file offline backup predates this temporary identity. A full restore to that point would remove it. Reassess the account and grants after any restore.

The current full backup includes phpMyAdmin's active configuration and the database's system privilege tables. The separate cookie encryption key and application `.env` remain protected in their existing locations and outside the backup manifest. A complete host recovery package should include separately encrypted copies of both, an authorized recovery key held outside the host, file hashes and a restore rehearsal under the Apache and application identities. A user-bound DPAPI file alone is not a portable recovery secret. No secret export was performed during Approval B.

The blog feed still returns `unavailable`. Its current query uses `blog_posts.status`, but the table has `is_published`. The compatibility proposal is to read the existing publication flag and retain the `published_at` cutoff, then test the API and browser against isolated data. Migration 008 does not affect this table. No blog code or schema changed.

The [execution checklist](MIGRATION_008_EXECUTION_CHECKLIST.md) recorded Approval B account provisioning. Approval C subsequently executed and verified Migration 008. The four temporary grants were revoked and that account was removed. Runtime grant changes, owner authentication, historical stamping and deployment remain outside Approval C.
