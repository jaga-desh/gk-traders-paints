# Release Blocker Report

**Review date:** 20 December 2026  
**Workspace:** `D:\G K paints`  
**Status — Local rehearsal passed. Public release remains blocked.**

**376 passed, 0 failed, 0 skipped** across 197 unit, 150 Playwright and 29 MariaDB integration tests. All 11 first-owner cases are included in the database total. ESLint and the production build passed. Local production smoke returned liveness and readiness HTTP 200 with zero browser page errors. The dependency audit reported zero vulnerabilities.

The [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) records successful Migration 010 execution, repeatability, enforcement checks and physical restore on separate loopback copies. The current live preflight and fresh schema-only dump are recorded in [the live execution plan](MIGRATION_010_LIVE_EXECUTION_PLAN.md). The dump is checksum verified but has not itself been restored in isolation. The approved password reset occurred only on a disposable copy. No live migration, deployment or push was performed.

A guarded run of the public endpoints produced zero database permission errors. The browser suite still emits a Three.js clock deprecation warning. A guarded public API run returned zero table access errors. Live migration and TiDB compatibility remain pending.

## Blocker inventory

| Blocker | Evidence | Safe next action |
|---|---|---|
| Owner session management | Latest owner session revoked; five protected API requests without credentials returned 401. Isolated MariaDB expiry checks passed; one older session expired naturally. | Complete a supervised live idle-time browser wait and hands-on admin/staff acceptance. |
| Fresh administrator | Approved clone-only reset and three verification stages passed; copy is offline. | Preserve private local access. No live password changed. |
| Migration 010 | No live 010 marker; none of its nine tables exists. Fresh 36-table InnoDB logical dump and table counts are verified. The dump restore and migrated booking/loyalty/banner API persistence are not yet tested; full server grants are unavailable to the restricted runtime identity. | Complete isolated restore and migrated API workflow checks, capture a privileged read-only grants inventory, then request explicit live approval. See the execution plan. |
| Product data | Existing database audit reports zero products, variants, product images, pack sizes and shade links; six active brands, eight active categories and twelve draft shades. | Owner supplies and approves real descriptions, images, prices, pack sizes, stock and specifications; keep products as drafts until explicitly approved. |
| SEO domain | No approved public domain is configured. | Set `VITE_PUBLIC_SITE_URL` to the approved HTTPS origin at build time. Until then, no canonical, domain-bound structured data or sitemap is emitted. |
| Hosting/deployment controls | HTTPS, durable uploads, host secrets, production CORS/proxy, monitoring, restore rehearsal and host smoke have not been verified. | Complete deployment checklist after hosting and domain approval. No deployment was performed here. |
| TiDB compatibility | No authorized TiDB Cloud test endpoint was available. | Verify against an authorized isolated TiDB environment before making a compatibility claim. |

## Work completed in this continuation

- Read `PRODUCTION_READINESS_REPORT.md`, `FINAL_QA_CHECKLIST.md`, `SECURITY_AUDIT_REPORT.md` and `PERFORMANCE_OPTIMIZATION_REPORT.md` before implementation.
- Added route-aware titles, descriptions, Open Graph fields and `noindex,nofollow` for `/admin`, `/api`, `/private` and development showcase routes.
- Added optional canonical and Organization/Store JSON-LD metadata only when a valid HTTPS origin is configured.
- Added build-time `robots.txt` generation. It disallows administrative/API/private paths. A sitemap is emitted only for the explicitly configured approved origin and contains public static routes only.
- Preserved the pre-existing staged/worktree deletion state of the old robots/sitemap files; the new generator is separately named and does not restore or overwrite those source files.
- Prepared the owner checklist, migration rehearsal plan, product approval checklist and SEO setup guide.

## Historical browser and performance evidence

Final entry JS 270.60 kB raw / 84.91 kB gzip; prior report 268.55 kB / 83.29 kB. SEO metadata adds about 0.8% raw and 1.9% gzip. No large-chunk warning. Final 3D samples: 24.3 FPS at 390 px and 49.8 FPS at 1440 px; prior samples were 24.4 and 49.7 FPS. No new LCP benchmark was taken.

One additional read-only count query was denied access to the shade table for the restricted runtime account. No permission was changed. This is consistent with least-privilege boundaries; shade inventory remains at the prior report’s value (12 draft rows) until an appropriately authorized read-only role is available.

Fresh screenshots and machine-readable layout results are in [`docs/screenshots/owner-acceptance/`](screenshots/owner-acceptance/). They cover home, product listing, catalogue, visualizer and admin login on mobile/desktop. The login shots show only the unauthenticated form; they do not establish successful owner authentication.

## Acceptance and release gates

Use the [owner acceptance checklist](OWNER_ACCEPTANCE_CHECKLIST.md) and [deployment preparation report](DEPLOYMENT_PREPARATION_REPORT.md). Owner integration tests use isolated identities and provide no evidence of live login.

## Superseding blocker update — 20 December 2026

Exact logical dump restore plus migrated booking, loyalty, banner and dashboard persistence, restart and rollback passed on the disposable 43324 clone. Latest regression is 197/197 unit; 149/150 Playwright; DB suite 17 passed, 11 skipped, 1 failed; lint/build passed; audit found 0 vulnerabilities. Production smoke fails because readiness is HTTP 503. An approved read-only inventory startup attempt for live MariaDB failed with an Aria checkpoint error and `mysql.plugin` initialization failure. No repair or account/grant/database changes were attempted. The all-green 376/376 report above is historical; the current recommendation remains **NO-GO** until MariaDB is recovered, the complete owner test suite runs cleanly, and the live read-only account/grant inventory is captured.

## Superseding release gate — 20 December 2026

Latest fresh results: 32/32 isolated TiDB integration tests, 234/234 unit tests, 151/151 Playwright tests, ESLint and production build passed; production dependency audit reported zero vulnerabilities. Local production smoke against the restricted TiDB runtime account returned API liveness and readiness HTTP 200 and reported zero browser errors.

The Migration 010 execution is operator-reported on the isolated recovery schema; independent read-only post-migration verification remains pending. The production backup comparison verified 44 backup files and 37 runtime-visible tables. Six visible tables had record-checksum differences from backup-time records with unchanged row counts and normalized definitions; seven tables were not visible to the restricted runtime principal. Production content and migration status must be reconciled under privileged read-only access before a production change. No cloud writes occurred in these checks.

No GitHub push, Render deployment, Vercel deployment or production DDL occurred. Release status remains **NO-GO**. Existing Git state is broad and contains staged/untracked content; the release must be reviewed and staged selectively. Render variables require actual private service credentials and the approved HTTPS frontend origin. Vercel requires the actual backend and approved public origin; auto deployment remains disabled in the checked-in configuration.
