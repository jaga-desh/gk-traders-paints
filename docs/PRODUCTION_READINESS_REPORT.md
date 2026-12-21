# Production readiness report

> **Superseding status, 20 December 2026:** Local MariaDB remains a separate maintenance issue and was not started or repaired. The TiDB Cloud isolated Migration 010 rehearsal passed, with 32/32 database integration tests. Unit tests passed 202/202; the last Playwright run passed 151/151 before the backend-only changes. Fresh local production-mode smoke against TiDB returned API health/readiness HTTP 200 and zero browser page errors. Public deployment remains **NO-GO** pending a verified production recovery point, production migration/owner approvals, initial-source review and hosting deployment. See [release readiness](DEPLOYMENT_RELEASE_READINESS.md). Sections below preserve earlier local verification history.

**Review date:** 20 December 2026  
**Workspace:** D:\G K paints  
**Scope:** local code review, local MariaDB connectivity and regression testing only

## Current release status

**Public deployment remains blocked.** The local database rehearsal passed on 20 December 2026.

The final suites passed 197 unit tests, 150 Playwright tests and 29 database integration tests including 11 owner cases. **376 passed, 0 failed, 0 skipped.** ESLint, production build and local smoke passed. Liveness and readiness returned HTTP 200 with zero smoke browser errors. The dependency audit reported zero vulnerabilities.

The [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) records successful Migration 010 execution, repeatability, enforcement checks and physical restore on separate loopback copies. In this acceptance continuation, the latest owner session was revoked on sign-out, all five unauthenticated admin API checks returned 401, and the isolated MariaDB suite passed 29/29 tests including all 11 owner cases and direct expired/future session checks. The current live MariaDB baseline is documented in [the execution plan](MIGRATION_010_LIVE_EXECUTION_PLAN.md). No live migration, live credential reset, deployment or push occurred.

A guarded run of public endpoints produced zero database permission errors. The browser suite still emits a Three.js clock deprecation warning. Public API routes returned zero database permission errors after the guard fix.

## Readiness findings

| Area | Verified scope | Remaining requirement |
|---|---|---|
| Authentication | Latest live owner session revoked; five unauthenticated routes returned 401; isolated expired/future session checks passed | Full owner idle-time browser wait and hands-on admin/staff acceptance |
| Booking, loyalty and banners | Isolated Migration 010 and physical clone rollback evidence passed; live backup and schema preflight are recorded | Restore the fresh logical dump in isolation, then obtain separate approval before live account/grant setup or Migration 010 |
| Product inventory | Previously documented empty catalogue with six brands and eight categories | Owner-approved products, prices, stock and shades |
| SEO | Route metadata and domain-neutral robots generation implemented | Confirm domain, canonical URLs, structured data and sitemap |
| Hosting | Local production configuration validation passed | Verify TiDB, TLS, HTTPS, host secrets, CORS, proxy, uploads, backups and deployed smoke after approval |

## Prior browser and performance evidence

Earlier homepage checks at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px found no horizontal overflow or page errors. See [final QA](screenshots/final-qa/), [owner acceptance](screenshots/owner-acceptance/) and the [performance report](PERFORMANCE_OPTIMIZATION_REPORT.md). The database rehearsal did not repeat the performance benchmark.

See the [release gates](RELEASE_BLOCKER_REPORT.md), [owner checklist](OWNER_ACCEPTANCE_CHECKLIST.md) and [deployment configuration](DEPLOYMENT_PREPARATION_REPORT.md).

The fresh pre-migration dump is at `D:\MariaDB_Backup_2026_12_20\pre-migration010-live-20261220-113411442\gk_traders_paints.sql` (64,068 bytes; SHA-256 `b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`). It covers the 36-table InnoDB application schema only; its restore has not been rehearsed. The backup metadata records table row counts and all grants visible to runtime `gk_app`; a full system account/grant inventory is unavailable to that restricted identity. Temporary credentials and backup directories were ACL restricted to the current operator, SYSTEM and local Administrators. The original pre-owner baseline is preserved as `docs/screenshots/database-rehearsal/live-baseline-pre-owner-acceptance-20261220.json`; the current baseline accounts for sign-in/out session and audit rows.

## Superseding readiness update — 20 December 2026

The latest exact logical backup restore, disposable Migration 010 API workflows, restart persistence and rollback passed. Actual current regressions are 197/197 unit, 149/150 Playwright, and DB integration 17 passed / 11 skipped / 1 failed. ESLint/build passed; dependency audit returned 0 vulnerabilities. Production smoke failed because database readiness is HTTP 503; liveness is HTTP 200. The Playwright miss occurred because a blog empty-state expectation ran while the API was unavailable. The DB failure is the absent `admin_sessions` table in the configured older integration schema; owner cases stayed skipped. A masked read-only inventory launcher is prepared, but port 3306 failed to start with Aria recovery and missing `mysql.plugin` errors. No repair or live DDL/account/grant/record changes were made. **Release readiness: NO-GO.**

## Superseding final validation — 20 December 2026

- Isolated Migration 010: operator reports successful execution on recovery instance `10099920756668646761`, schema `gk_restore_rehearsal_20261220`. This continuation did not rerun DDL. Independent post-commit privileged verification remains pending a private masked recovery login; do not treat the report as proof of all 126 post-migration record hashes or zero orphans until that verifier completes.
- Fresh tests: 32/32 isolated TiDB integration, 234/234 unit, 151/151 Playwright. ESLint and production build passed; `npm audit --omit=dev` found 0 vulnerabilities.
- TiDB-backed local production smoke: API liveness HTTP 200, readiness HTTP 200, target authenticated with certificate-verified TLS, 0 browser page errors.
- Production remains unmodified. A protected backup comparison verified all 44 file checksums. Restricted runtime access exposed 37 tables: six had record-checksum differences from backup-time data with matching row counts and normalized definitions; seven tables were not visible. This makes the backup stale for exact current-data assertions until a privileged, read-only inventory establishes a current baseline.
- Release remains **NO-GO** pending the isolated post-migration verifier, production data/grant inventory, authorized production recovery-point gate, separate production Migration 010 approval, owner provisioning approval, reviewed Git release, hosting configuration and deployment approvals.

Evidence: `screenshots/deployment-preparation/tidb-runtime-readonly-preflight-20261220174754422.json` and `screenshots/deployment-preparation/tidb-production-backup-drift-20261220174952736.json`.
