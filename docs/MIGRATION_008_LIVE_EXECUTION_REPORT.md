# Live Migration 008 execution

**Later Approval D update:** The original runtime account received the 27 reviewed table-level permission additions after this migration report's execution checkpoint. Its current inventory is nine accounts, seven schema grants and 55 table grants. The new exact permission and data verification is in [runtime permission verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md). Historical counts below describe the completion of Approval C before the runtime grant change.

**19 December 2026 · Original MariaDB, gk_traders_paints, 127.0.0.1:3306**

Approval C authorized the controlled original migration. The canonical `database/migrations/008_admin_management.sql` SHA-256 was `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. The reviewed MariaDB client input hash was `b2e2f1cfaedd5817abe48a0081f6449b880a513095f3b795cfd07f4a269777f8`. The source migration file was unchanged.

## Safety gate

The 634-file full offline backup under `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` passed another complete SHA-256 and size check. Its isolated restoration had matched 259/259 original table checksums and 289/289 integrity checks, with administrator and restricted account recovery access. A separate protected configuration recovery copy includes the application environment, phpMyAdmin cookie key and active MariaDB and phpMyAdmin configurations. It has four hash-verified files with only the current Windows user and SYSTEM able to read them. A user-bound DPAPI file is not a portable off-host secret.

The original was MariaDB 10.4.32 bound to loopback. General, slow and binary logs were off. Root, runtime and integration account authentication succeeded. Migration 007 had its approved checksum, Migration 008 had no tracker or objects, and canonical 001–006 history was empty. The temporary migration account had only SELECT, INSERT, CREATE and ALTER on the escaped client schema. No active client session or InnoDB transaction remained after the API write entry point was paused. The pre-migration comparison matched all 259 existing table checksums and 289 table integrity checks. All 64 original client rows were recorded as ordered row projections across the original columns.

Windows logged an Explorer initiated power off event at 01:44:06 before the earlier Approval A work. The available MariaDB log does not establish a separate database failure. The original service passed current checks and was not shut down for Approval C.

## SQL and verification

The 33-statement migration body ran through the restricted account in **0.667 seconds**. The only output notices were the four reviewed duplicate-column 1060 notes for the two existing product text fields and category and brand sort fields. The approved input preserved the exact migration body apart from the rehearsed two FK syntax substitutions and two lock limits. No automatic retry occurred.

Before recording the marker, every schema definition matched the isolated rehearsal. The live target had **43 tables, 377 columns, 140 indexes, 131 constraints, 45 foreign keys and nine check constraints**. All 64 preexisting client rows retained their original values. Six roles and 95 permission mappings were added. All 43 migrated tables passed integrity checks. The pre-marker total was 165 client rows. Only after these checks passed did the restricted account insert one `008_admin_management.sql` marker with the approved source checksum and `restored-legacy-profile-007`. Canonical 001–006 history remained empty. The marker brings the client schema to 166 rows.

The original 248 tables outside the 11 intentionally modified existing client tables retained their baseline row counts and checksums. The 11 reviewed tables were compared by original-column values and the full schema definition. Across all non-system schemas, the original 649 rows became 751 after the expected six roles, 95 permission mappings and one marker. The new seven tables account for the additional metadata. The report evidence is kept privately under `D:\MariaDB_Backup_2026_12_19\phase13i-live-20261219-082638`. The restricted replay decision was verified on an isolated migrated clone and returned “already applied; no SQL rerun.”

## Temporary identity and service

After migration verification, the four privileges were revoked and only `gk_mig_phase13i@127.0.0.1` was removed under Approval B. Authentication with that identity was rejected. The remaining inventory is **nine accounts, seven schema grants and 46 table grants**. The current-user DPAPI credential file and its copied recovery-bundle credential were removed. No original runtime grant or other account changed.

The original API write entry point was paused at 08:26:53 and restarted at 08:30:13, an interruption of about three minutes and 20 seconds. The original MariaDB process stayed online. Frontend, API liveness, API database readiness, categories, brands and products returned HTTP 200. The local phpMyAdmin page still required an interactive login. The optional blog feed returned its known `unavailable` state. Unauthenticated requests to three admin routes returned HTTP 401. A final full integrity pass succeeded for all **296/296** base tables across the instance. The current runtime account retains public and enquiry permissions. A direct read of the new admin tracker was denied by MariaDB. It lacks the tracker, session and management permissions described in the [table-level proposal](RUNTIME_DATABASE_PERMISSION_MATRIX.md). Live admin functionality and owner authentication remain unverified pending separate approval.

## Fresh verification

The fresh regression passed **123/123 unit tests**, **120/120 Playwright tests** in 12.5 minutes, and **7/7** database integration tests on the guarded isolated test schema. That is **250/250 automated tests**, with zero failed or skipped. The isolated migrated clone separately passed 13 authentication checks, 13 management groups and repeat-execution protection with zero failures or skips. ESLint, production build and production smoke passed. `npm.cmd audit --omit=dev` reported zero vulnerabilities. Smoke reported zero browser errors and the expected optional blog fallback. The production preview returned HTTP 200 for liveness and database readiness. A final phpMyAdmin HTTP request timed out at eight seconds while Apache remained healthy. Immediate retries over both loopback hostnames returned the credential form with HTTP 200 in 458 and 559 milliseconds. No service restart was needed.

## Recovery and remaining gates

MariaDB DDL can commit before an entire migration completes. If a future change fails, pause writers, capture exact metadata and use a reviewed forward repair or separately approved full restore. Restoring the verified offline snapshot would also remove the temporary account, Migration 008 and any later writes. Never copy individual InnoDB or Aria files into the running original.

Approval C did not authorize runtime grants, owner credential changes, the blog compatibility fix, public deployment or Phase 14. A later Phase 13J owner verification would require approved table-level runtime grants, confirmation that the intended owner account and role are present, a private owner credential handoff, authenticated login and session revocation checks, role denial checks, audit persistence and a final readiness and regression pass. Do not share owner credentials in chat or treat the isolated test users as the live owner.
