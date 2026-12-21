# Deployment Preparation Report

> **Superseding status, 20 December 2026:** The isolated TiDB schema, accounts and Migration 010 are now verified. The isolated database suite passed 32/32; unit tests passed 202/202; the previously completed Playwright run passed 151/151. A fresh local production-mode smoke against the restricted TiDB runtime account returned health/readiness HTTP 200 and zero browser page errors. The historical findings below describe earlier gates; use [release readiness](DEPLOYMENT_RELEASE_READINESS.md) and [the production migration approval dossier](TIDB_PRODUCTION_MIGRATION_APPROVAL.md) for current blockers. No Render/Vercel deployment or GitHub push has occurred.

**Date:** 20 December 2026
**Status:** local configuration reviewed; no cloud settings changed and no deployment performed. Render and Vercel automatic deployments are explicitly disabled in their project configuration.

## Configuration review

- Render template declares Node 24, API health checking, TiDB port 4000, TLS, restricted runtime identity variables and a generated JWT secret.
- Vercel config declares the Vite build, dist output, SPA rewrite and security headers.
- Frontend environment example contains only VITE_API_ORIGIN and optional VITE_PUBLIC_SITE_URL. Database credentials do not belong in frontend variables.
- Production backend guards require an exact HTTPS frontend origin, JWT secret of at least 43 characters, TiDB Cloud host, cluster-qualified runtime account ending .gk_app, nonempty password and verified TLS.
- Database client verifies certificate and hostname, requires TLS 1.2 or higher, limits pool use and disables multi-statements.
- Exact Render/Vercel origins and TiDB credentials are not available locally and were not read.

## Required production variables

| Service | Variable | Value/source | Status |
|---|---|---|---|
| Render | NODE_ENV | production | Declared |
| Render | PORT | Host provided | Automatic |
| Render | FRONTEND_URL | Exact approved HTTPS frontend origin | Pending real Vercel origin |
| Render | DB_HOST | Approved TiDB Cloud hostname | Private, not inspected |
| Render | DB_PORT | 4000 | Declared |
| Render | DB_NAME | gk_traders_paints | Declared |
| Render | DB_USER | Cluster-qualified restricted identity ending .gk_app | Cloud identity unverified |
| Render | DB_PASSWORD | Enter in Render secret settings only | Not read |
| Render | DB_TLS | true | Declared |
| Render | DB_TLS_CA | Verified custom CA only if required | Conditional |
| Render | JWT_SECRET | Host-generated, 43 characters minimum | Generation declared |
| Vercel | VITE_API_ORIGIN | HTTPS Render API origin | Pending real service origin |
| Vercel | VITE_PUBLIC_SITE_URL | Approved HTTPS site origin | Pending domain approval |

Never put database credentials, JWT secret or admin passwords in frontend variables, source code, screenshots or browser bundles.

## TiDB Cloud migration compatibility gates

Migration 010 modifies an ENUM column and creates 13 foreign keys and seven CHECK constraints. Rehearse the exact migration against an authorized disposable TiDB Cloud schema before production.

TiDB Cloud documents CHECK enforcement as controlled by the global tidb_enable_check_constraint variable, which defaults OFF. Confirm the target cluster has checks enabled; no cloud setting was changed. See [TiDB Cloud constraints](https://docs.pingcap.com/tidbcloud/constraints/) and [system variables](https://docs.pingcap.com/tidbcloud/system-variables/?plan=starter).

TiDB Cloud documents foreign-key support as generally available from v8.5.0. Verify the actual cluster version and enforcement. See [TiDB Cloud foreign keys](https://docs.pingcap.com/tidbcloud/foreign-key/).

TiDB supports MODIFY COLUMN with type-change restrictions that include some ENUM changes. Rehearse this exact media-type expansion against the chosen cluster/version. See [TiDB Cloud MODIFY COLUMN](https://docs.pingcap.com/tidbcloud/sql-statement-modify-column/).

Passing the local MariaDB clone rehearsal does not establish TiDB Cloud compatibility.

## Remaining deployment gates

- Public domain, actual service origins, account access and production CORS remain unverified. Canonical URLs and sitemap generation stay pending domain approval.
- TiDB connectivity, runtime grants, migration, persistence, owner login and production smoke remain unverified against cloud services.
- Verify production media durability and restore behavior for both database chunks and uploaded files.
- Owner-approved products, prices and stock must be supplied before catalogue content is populated.
- Verify production backup/restore, monitoring, logs, trusted-proxy rate limits and rollback.

## Public feed and admin verification

The real local backend previously logged `ER_TABLEACCESS_DENIED_ERROR` when `/api/homepage/banners` queried optional `homepage_banners` before Migration 010 existed. `store.homebanners()` now validates the checksum-matched 010 marker first. The route returns an honest unavailable state without issuing the unauthorized query. A diagnostic call checked the live database identity and ran 18 public API paths with SQL error interception. It observed zero failed database calls. Liveness, readiness, settings, categories, brands, catalogue, colours, palettes, offers, blog and the three existing homepage feeds returned HTTP 200. Banners and loyalty returned clear unavailable states. Booking availability returned feature unavailable because Migration 010 remains unapplied live. No grant or live record was changed.

## Local results

**376 passed, 0 failed, 0 skipped** across 197 unit, 150 Playwright and 29 MariaDB integration tests. All 11 first-owner cases are included in the database total. ESLint and the production build passed. Local production smoke returned liveness and readiness HTTP 200 with zero browser page errors. The dependency audit reported zero vulnerabilities.

The [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) records successful one-time fresh-copy administrator reset, login checks, Migration 010, repeatability, enforcement checks and physical restore. The live restricted baseline matched. No live migration or live credential reset was performed. No deployment or push occurred.

A fresh browser login page capture was prepared with no live login request. The full browser run still emits a Three.js deprecation warning.

The Render template tracks edits in `shared/**`. The [deployment guide](DEPLOYMENT_GUIDE.md) covers Vercel access to shared workspace files. Local environment checks accepted the restricted TLS configuration and rejected TLS disabled, a non-HTTPS frontend origin, an administrator database identity and a short JWT secret. These five configuration checks used synthetic settings. Cloud compatibility and remote access remain unverified.

Public release is blocked. See [Render monorepo support](https://render.com/docs/monorepo-support), [Vercel monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq) and [TiDB constraints](https://docs.pingcap.com/tidbcloud/constraints/).

## Superseding deployment-preparation verification — 20 December 2026

The later DPAPI-backed, read-only TiDB preflight verified TLS connectivity for the restricted runtime account and isolated test account. Both reached TiDB Cloud v8.5.3 on port 4000 with certificate validation. The accounts have schema/table-scoped privileges, no non-USAGE global grants and no `GRANT OPTION`. The runtime schema's table count is visibility-limited. No Migration 010 DDL, grant changes, product writes or customer-data reads were performed. See [TiDB Cloud production preparation](TIDB_CLOUD_PRODUCTION_PREPARATION.md) and its sanitized v3 evidence files.

Fresh local verification against the configured TiDB runtime account passed the production smoke: API liveness HTTP 200, database readiness HTTP 200, requested public feeds and pages, `/dev/3d` 404, and zero browser page errors. This was a local smoke process making health/read-only public GET requests; it was not a Render deployment.

Fresh regression results after the Blog/catalogue test correction: 197/197 unit tests and 151/151 Playwright tests passed. ESLint passed, production build passed, and the runtime dependency audit reported zero vulnerabilities. The build generated a domain-neutral `robots.txt` and omitted `sitemap.xml` because no approved public origin is configured.

The previously attempted TiDB integration run remains blocked: 5 passed, 2 failed, 22 skipped. The `.gk_test` account lacks DELETE on `enquiries` and `admin_sessions`, so test cleanup failed; the product-catalogue and temporary-table tests require a disposable local schema; the 11 first-owner tests are guarded to an isolated local clone, and the current TiDB test schema already contains one owner/super-admin. That earlier invocation may have left generated test fixtures in `gk_test_tidb_20261219`; it did not target `gk_traders_paints`. The current turn performed no integration writes. Do not treat skipped or failed cases as passes.

The worktree currently has 273 changed paths (233 untracked) and the existing `origin` remote is configured. No changes were staged, committed, pushed, or deployed. This breadth of unreviewed changes is a release blocker: prepare and review a focused deployment commit before requesting push authorization. Filename checks found `.env` ignored, protected credential suffixes ignored, and no tracked environment files or backup artifacts; these checks are not a full secret-content scan, which is still required before push. Actual Render/Vercel service URLs and an approved domain remain absent. Local MariaDB recovery remains a separate maintenance task and was not attempted.

**NO-GO for public release or Migration 010.** TiDB connectivity and readiness work, but a TiDB-specific isolated Migration 010 rehearsal, a clean owner-test schema, full integration regression, focused reviewed Git commit, hosting account/service configuration, approved public domain, and final deployment authorization are still required.

## Latest local production preparation — 20 December 2026

Local smoke was run with the DPAPI-protected restricted runtime profile and verified TiDB TLS. It returned health 200, readiness 200, database-backed public feeds/pages and zero browser errors. It is not a Render deployment. The final Playwright suite passed 151/151; unit 234/234; isolated TiDB integration 32/32. The read-only production backup comparison verified 44 backup files and compared 37 runtime-visible tables; six record checksums differed with unchanged row counts/normalized DDL, and seven tables were not visible. Resolve this against a current privileged baseline before production migration. No Render/Vercel service was created or deployed, no GitHub push occurred, and no public URL is available.
