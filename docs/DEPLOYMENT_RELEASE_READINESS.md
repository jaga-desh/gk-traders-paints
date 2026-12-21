# Public deployment release readiness â€” 20 December 2026

**Status: NO-GO.** The isolated TiDB rehearsal and database-backed workflows passed. Production schema recovery, reviewed source release, owner provisioning and hosting are still pending. This report distinguishes local checks from public deployment.

## Verified this continuation

| Check | Actual result | Scope |
|---|---|---|
| TiDB Migration 010 structure | 9/9 feature tables, 8/8 named indexes, 13/13 FKs, 7/7 CHECK definitions; invalid row rejected | `gk_test_tidb_20261220` only |
| Migration repeat verification | Passed twice with no new writes | Isolated TiDB only |
| Database integration | 32 passed, 0 failed, 0 skipped | Isolated TiDB; 11 owner cases included |
| Unit tests | 202 passed | Local |
| Playwright | 151 passed before the latest backend-only and isolated-test changes; not rerun in this continuation | Local browser fixtures |
| ESLint and frontend build | Passed | Local |
| Dependency audit | 0 vulnerabilities | Local production dependency set |
| Production-mode local smoke | API health 200, database readiness 200, browser errors 0 | Local API connected by certificate-verified TLS to restricted TiDB runtime account; no hosting deployment |

The full isolated suite exercised booking conflicts/history, loyalty points/redemption, banner publishing, media chunk retrieval, owner concurrency, sessions, product/inventory and role restrictions. Post-run read-only inventory found no test users, sessions or user audit fixtures. Workflow tables were empty except the two required singleton defaults. The isolated rollback/restore rehearsal was **not** run.

The isolated migration account still has its approved temporary DDL grants. A guarded private-prompt revocation launcher has passed local syntax, PowerShell 5.1 self-test and ESLint, but cloud revocation remains pending operator password entry and grant verification.

The recovery instance reflects a 19 December snapshot. The latest checksum-verified production logical backup is from 20 December 11:34 UTC and differs from the restored schema in 11 of 36 table counts. The conditional Migration 010 rehearsal is blocked pending an isolated comparison/owner decision; do not treat this recovery schema as a current production copy.

## Source and secret review

Local `main` has no `HEAD` commit, but the private remote `origin/main` has a 19 December deployment-preparation commit. A read-only fetch and temporary review index compared the working files with that remote tree: 262 changed paths (160 additions, 102 modifications, no deletions), across 532 candidate source paths. The temporary index was removed; the actual Git index and working files were not replaced. A content scan of eligible text files found no private-key blocks, password-bearing database URLs, populated common secret assignments or common API-token patterns. The only candidate `.env` paths are the two examples with blank secret fields. Existing `.gitignore` excludes real environment files, DPAPI profiles, certificate/private-key formats, SQL dumps, backups, ZIPs, uploads and screenshot evidence; `test-results-*/` was added for custom Playwright output. This is an automated pattern scan, **not** a complete manual source or GitHub release review. No files were staged, committed or pushed in this continuation.

## Hosting configuration prepared

The temporary remote comparison found Markdown lines with intentional two-space hard breaks and one whitespace-only line; source-file syntax and ESLint passed. A release commit still requires deliberate review of the 262-path delta and a clean staging selection. Do not use a blind `git add -A` on the actual index.

The detailed remote comparison and release hygiene evidence are in [the GitHub release review](GITHUB_RELEASE_REVIEW.md).

- `render.yaml` defines a Node 24 backend, root workspace install, disabled auto deployment, a health endpoint, TiDB TLS and private runtime variables. The actual Render service and production secrets are not configured or verified.
- `frontend/vercel.json` defines Vite output, SPA rewrites, security headers and disabled Git deployment. The actual Vercel project and production origin are not configured or verified.
- `FRONTEND_URL` and `VITE_API_ORIGIN` require real HTTPS origins. `VITE_PUBLIC_SITE_URL` and SEO canonicals require the approved public site URL. Do not invent these values.
- TiDB runtime media uses database chunks; the isolated banner upload/retrieval round trip passed. Production media, sessions and owner login remain acceptance checks.

## Required release order

1. Verify a production TiDB Cloud recovery point and restore route, privileged schema/grant inventory, and the exact [production Migration 010 plan](TIDB_PRODUCTION_MIGRATION_APPROVAL.md).
2. Obtain separate owner approval for production Migration 010 and any runtime grant changes. Execute and verify under maintenance control.
3. Obtain separate owner approval for first-owner provisioning; accept the password only in a private masked local prompt. Verify owner login and role access without importing local sessions.
4. Complete full initial-source review, create a focused release commit, show its contents, then obtain approval before pushing the private GitHub repository.
5. Configure Render privately, approve and deploy the backend. Obtain the actual backend URL and verify HTTPS, TLS-backed readiness, authentication, storage and CORS.
6. Configure Vercel with that backend origin and approved site origin; approve and deploy the frontend. Verify public pages, mobile layout, WebGL fallback, AI room visualizer, WhatsApp, bookings, loyalty, banners and admin workflows.

No actual public website, backend or admin URL exists yet. Product data and prices remain owner-provided; deployment must keep honest empty states until approved records are entered. Local MariaDB recovery is a separate pending maintenance task and was not attempted.

## Superseding final validation â€” 21 December 2026

Latest local checks are 234/234 unit, 151/151 Playwright and 32/32 isolated TiDB integration tests. ESLint, production build and dependency audit passed (0 vulnerabilities). TiDB-backed local smoke returned liveness 200/readiness 200 with zero page errors. No production DDL, account/grant change, GitHub push or hosting deployment occurred.

Release remains **NO-GO** because the isolated recovery post-migration verifier still needs private masked authentication, production data checksums differ from the protected 20 December backup in six runtime-visible tables, seven tables are not visible to the runtime account, and production owner/privileged schema verification plus recovery-point approval are pending. Render/Vercel config templates exist, but actual service origins, private secrets and final deployment authorization are not present. See `TIDB_PRODUCTION_MIGRATION_APPROVAL.md` for exact stop gates.

## Latest release gate â€” 21 December 2026

The recovery master verification passed 61/61. Local regression passed 245 unit and 151 Playwright cases; lint, build and dependency audit passed, and local TiDB-backed smoke returned health/readiness 200 with zero browser errors. The latest isolated database integration run failed two suites on TiDB timeouts (21 passed, 3 skipped); this remains a current release blocker. Production privileged read-only inventory, a current pre-DDL recovery point, owner provisioning, reviewed Git release and actual Render/Vercel configuration remain pending. No public deployment or production migration occurred.

## Consolidated release decision - 21 December 2026

**NO-GO for production migration or public deployment.** The privileged production read-only inventory now matched all 44 protected tables and their records, with zero discrepancies and zero cloud writes. The recovery rehearsal master passed 61/61 checks and preserved all 126 original records. The backup manifest and all 44 data-file hashes were reverified. The prepared guarded production launcher passed local syntax, PowerShell 5.1 and backup/source checks but was not connected to production for DDL. See [the migration runbook](PRODUCTION_MIGRATION_010_RUNBOOK.md) and [the approval dossier](TIDB_PRODUCTION_MIGRATION_APPROVAL.md).

Fresh local unit tests passed 250/250; the full Playwright suite passed 151/151 after the backend-only migration-tool changes; ESLint, frontend production build and production dependency audit passed (zero reported vulnerabilities). Playwright used local UI fixtures and logged database `ECONNREFUSED`; it is not evidence of persistence. The earlier TiDB-backed local smoke returned health/readiness HTTP 200 and zero browser errors. The latest isolated TiDB integration run **failed**: 8 passed, 7 skipped, four suites failed on `ETIMEDOUT` or `ECONNRESET`. It must pass stably before migration approval. Product and owner records remain unpopulated in production; do not fabricate them.

Read-only DNS diagnostics returned two IPv4 addresses and two NAT64 IPv6 addresses for the TiDB gateway. The test code requests IPv4-first resolution, yet transient connection failures still occurred. The precise provider/network cause is unconfirmed; application write queries are not retried automatically because that could duplicate operations. No additional integration attempt was made after the failed run.

Source/secret review found 586 candidate repository paths, 575 present files at the final scan, no credential artifact among candidates, and three credential-assignment pattern matches that were confirmed to be variable references, not literal secrets. The broad worktree currently has 335 changed paths (40 staged, 295 untracked); it has not been selectively staged into a reviewed release commit. Render and Vercel templates retain disabled automatic deployment; actual HTTPS origins, private host settings, the temporary production migration principal, owner provisioning and separate migration/push/deployment approvals remain outstanding. No GitHub push, Render service creation, Vercel deployment or production account/database write occurred.

## Superseding release-preparation checkpoint â€” 21 December 2026

- Production and recovery evidence remains as reported above; no recovery, inventory, migration, restore, account or grant workflow was repeated.
- The most recent TiDB integration run is unresolved: 8 passed, 7 skipped, four suites failed from `ETIMEDOUT`/`ECONNRESET`. Raw DNS/TCP diagnostics were intermittently successful, while MySQL/TLS handshake completion was not reliable. The saved summary does not name the seven skipped test IDs; they are not passes. Previous 32/32 is historical. No new remote test write was made in this continuation.
- A confirmed Render deployment flaw was fixed locally: the previous `rootDir: backend` hid `shared/` and `database/migrations/` from the build environment. The service now uses repository root and npm workspace build/start commands. Regression coverage verifies those settings.
- The production migration guard now rejects database-wide `DROP` and permits it only on the two legacy source tables, matching TiDB's documented table-rename permissions. No account or grants were changed.
- Git status inventory is 590 paths (40 staged, 550 untracked including this report set), not 335. Eleven staged additions are absent from the worktree. The CSV release review records every path and hold/exclusion recommendation. No index mutation, commit or push occurred.
- Current provider terms block a no-cost business launch: Render Free is documented as non-production and has idle sleep and ephemeral filesystem limits; Vercel Hobby is personal/non-commercial only. No paid plan was selected or enabled.

**Decision remains NO-GO** for production migration, GitHub push and public deployment. No production DDL, account/grant changes, costs or public services were made.

## Superseding integration and release status — 21 December 2026

The owner reports the latest complete isolated TiDB integration execution as 5/5 files and 32/32 tests passed, with zero failures, zero skips, and 132.72 seconds duration. This supersedes prior connectivity-failure summaries. It was not rerun during this release-preparation pass.

The 11 previously staged-only files were restored from the index and un-staged without deletion. They remain in the workspace as untracked, preserved files, and are excluded from the 321-path release candidate. Current Git inventory: 590 paths (29 staged, 561 untracked); local `submission-release` points to `origin/main` at `0f65f133df4a8c24b83c231be53c5812b9595384`. No commit or push occurred.

A local custom regex scan covered the 321 proposed release paths and all reachable Git history. It reported nine heuristic matches across runtime-generated secret code and test fixtures; sanitized source review found no literal production credentials. `gitleaks` and `trufflehog` are unavailable, so this does not replace an approved third-party scanner or human diff review. No secret values were printed.

The near-cutover protected logical backup workflow is prepared at `backend/scripts/create-tidb-production-admin-backup.ps1`. Its Windows PowerShell 5.1 `-SelfTest` passed without a password prompt, directory creation, database connection, or cloud write. A near-cutover backup has not been created; create one only in the approved maintenance window, to a new timestamped directory, verify its manifest and every table-file hash, and preserve the December 20 backup unchanged.

Production Migration 010, account/grant creation, owner provisioning, GitHub push and hosting deployment remain unexecuted and separately approval-controlled.

The owner also reports isolated recovery Migration 010 completed and its independent verifier passed 61/61 checks with 126 original records preserved. This does not apply to production. Production schema DDL, account/grant changes, and first-owner provisioning remain unperformed.

Six raster assets remain flagged for provenance/rights confirmation in the CSV before they are included in the public release; three are dedicated Visualizer examples and remain off the homepage. `backend/uploads/.gitkeep` is excluded. No dump, credential profile, runtime upload, log, or screenshot evidence path is in the 321-file candidate delta; the two `.env.example` files are templates.

Latest disposable-index candidate comparison supersedes the prior count: 322 paths (218 additions, 104 modifications, zero deletions). The release delta CSV marks 316 for human diff review and six raster assets as pending provenance/rights confirmation. The 11 restored legacy files remain preserved locally and excluded.

## Final owner approval checkpoint

The six asset sources and licenses are documented in `docs/GITHUB_RELEASE_FILE_REVIEW.md`; all six still await owner visual approval. Gitleaks 8.30.1 was checksum-verified and scanned the exact 322-path candidate plus all reachable Git history. It reported five tree and three history generic-api-key false positives, with zero confirmed secrets. The release manifest contains 316 candidate paths and six asset-approval paths; no commit, push, production account/grant change, migration, owner creation or deployment has occurred.

The free-plan comparison remains: Netlify Free is suitable for commercial static frontend hosting within its credit limit, but not a drop-in for this Express API. Render Free is not production-suitable; Vercel Hobby is non-commercial. No additional costs are approved.

## 21 December release checkpoint

The owner approved the six reviewed assets for release. The candidate now has 322 files: 316 non-image paths plus six approved images. The 11 preserved legacy files remain excluded. Final content/path review and Gitleaks rescanning follow the approval-status update. Production Migration 010, production account creation, owner provisioning, GitHub push, and public deployment remain approval-gated. Under the current no-cost requirement, Render Free is not production suitable and Vercel Hobby is non-commercial; no zero-cost drop-in backend alternative has been verified.
