# TiDB Cloud Production Preparation

> **Superseding status, 20 December 2026:** The owner-approved `gk_test_tidb_20261220` schema and restricted accounts were created. TiDB-compatible Migration 010 verification passed for nine feature tables, eight named indexes, 13 foreign keys and seven CHECK definitions; the full isolated integration suite passed 32/32. Local production-mode smoke against the restricted TiDB runtime account again returned health 200 and readiness 200. Earlier sections below document the pre-setup state and should not be read as current blockers. Isolated cloud restore and production backup/restore are still unverified. See [the rehearsal result](TIDB_MIGRATION_010_REHEARSAL_REPORT.md), [production migration approval dossier](TIDB_PRODUCTION_MIGRATION_APPROVAL.md) and [release readiness](DEPLOYMENT_RELEASE_READINESS.md).

**Prepared:** 20 December 2026  
**Scope:** read-only cloud preflight, compatibility review, and deployment preparation. No production DDL or data writes were performed.

## Cloud connection verification

Two local DPAPI-protected connection profiles were checked without printing credentials: the application profile for `gk_traders_paints` and the isolated-test profile for `gk_test_tidb_20261219`. Both established certificate-verified TLS connections to TiDB Cloud on port 4000. The observed server reported `8.0.11-TiDB-v8.5.3-serverless`; negotiated cipher was `TLS_AES_128_GCM_SHA256`. The profile files remain local and are not part of this report or evidence JSON.

The cluster reported foreign-key enforcement enabled, `foreign_key_checks=1`, CHECK enforcement enabled, and pessimistic transactions. `SHOW GRANTS` returned 38 rows per profile: global USAGE only, plus schema/table scoped grants; neither profile had `GRANT OPTION` or non-USAGE global privileges. The application account's aggregate owner/super-admin count was zero. The isolated test account's count was one, so it is not a clean first-owner test target.

The account could see 37 base tables and 177 index entries in its schema. These are **visibility-limited counts**: the account has table-level grants, so this is not a complete schema inventory and cannot prove that any ungranted table is absent. `admin_sessions` is visible in the isolated test schema. The aggregate query returned zero owner/super-admin accounts through the runtime principal and one through the test principal. No product, inventory, customer, or session rows were selected for the evidence. Evidence files are `docs/screenshots/deployment-preparation/tidb-runtime-readonly-preflight-v3.json` and `tidb-test-readonly-preflight-v3.json`.

No Migration 010 marker was visible to the runtime account. No feature table was visible among the nine names checked, but the restricted visibility means this alone is not proof that those names are absent. The test profile also had no visible Migration 010 marker or feature tables. No migration was applied.

## Migration 010 compatibility review

Migration 010 adds booking, loyalty, and homepage-banner functionality. The SQL uses nine `CREATE TABLE IF NOT EXISTS` statements, an `ALTER TABLE media_assets MODIFY media_type ENUM(...)`, two singleton inserts, 13 foreign keys, eight secondary indexes, and seven CHECK constraints. It has no `DROP`, `DELETE`, or destructive table replacement. MariaDB DDL may implicitly commit, so the live operation cannot be treated as one transaction.

The observed v8.5.3 cluster reports FK and CHECK enforcement enabled. This is useful preflight evidence, not an execution rehearsal. TiDB documentation states CHECK enforcement is controlled by a cluster-level variable and documents foreign-key support for current TiDB. TiDB also documents restrictions for some ENUM type alterations. Therefore the exact `media_assets.media_type` expansion and complete SQL still require rehearsal in a separately authorized disposable TiDB schema before any production approval. [CHECK constraints](https://docs.pingcap.com/tidbcloud/constraints/), [TiDB Cloud system variables](https://docs.pingcap.com/tidbcloud/system-variables/?plan=starter), [ALTER TABLE limitations](https://docs.pingcap.com/tidbcloud/sql-statement-alter-table/).

The project uses `mysql2/promise`, verified TLS, TLS 1.2 minimum, hostname/certificate validation, and multi-statements disabled. TiDB Cloud's Node.js mysql2 guide requires TLS on public Starter/Essential endpoints. [TiDB Cloud mysql2 guide](https://docs.pingcap.com/tidbcloud/dev-guide-sample-application-nodejs-mysql2/).

The backend has a TiDB-specific durable media path: it stores image/PDF bytes in 1 MiB `media_chunks` rows in the same database transaction as `media_assets`, then verifies byte count and SHA-256 when serving. This avoids reliance on Render's ephemeral local disk. The existing database schema includes `media_chunks`, but a real authorized upload/retrieval persistence test was not run: the runtime account has no owner/admin session and Migration 010 is not applied. Keep media persistence as a production acceptance check.

The existing MariaDB migration rehearsal does not demonstrate TiDB migration compatibility. Do not run Migration 010 against the production schema until a TiDB-specific isolated rehearsal verifies table definitions, constraints, indexes, migration tracking, data preservation, restart persistence, and restoration.

## Integration test findings

The existing test schema is not suitable for the full integration suite:

- It already contains one owner/super-admin record, so the first-owner tests correctly remain disabled by the local-clone guard and cannot satisfy their zero-owner precondition.
- The restricted `.gk_test` identity lacks DELETE on `enquiries` and `admin_sessions`; tests that insert records and then clean them up fail. The identity also cannot run tests that require disposable local tables.
- The current integration runner was added to prevent accidental use of the live schema, but does not change privileges or create a fresh schema.
- The locally protected setup profile is configured for the production schema, not a disposable test schema. A test-only guard rejected it before opening a connection; it was not used to inspect grants or run DDL.

No grants were changed. No additional owner tests were run against this non-empty schema. A new empty isolated TiDB test schema and table-scoped test grants are required to execute the owner suite without modifying the current schema or silently accumulating fixtures. This is a test-environment requirement, separate from production schema authorization.

Three browser failures were environment-sensitive assumptions: a navigation test treated API errors as browser defects, while catalogue and Blog tests treated the unavailable database as an empty database. Navigation routes now use deterministic empty fixtures, the actual local catalogue test reports either ready/empty or unavailable from the observed API state, and the dedicated Blog test checks empty and database-outage states separately. The targeted tests and the full Playwright suite subsequently passed.

## Deployment readiness

Render and Vercel configuration files exist, automatic deployments are disabled, and the local production build succeeded. No public Render/Vercel origin, approved domain, GitHub push, production environment configuration, or deployed service is verified. `FRONTEND_URL`, `VITE_API_ORIGIN`, and domain-dependent SEO values remain pending actual service/domain approval. Do not infer or fabricate public URLs.

Before release, the owner must approve the production schema plan, complete a TiDB-specific Migration 010 rehearsal, provide/import only approved product content, verify production backup and media persistence, finish owner acceptance, and approve a deployment commit and each hosting deployment. Local MariaDB recovery is separate pending maintenance and was not attempted in this preparation.

## Current action boundary

Only read-only TiDB checks, API health/readiness checks, public GET requests, and local source/test/configuration work were performed. No cloud schema, cloud grants, owner accounts, or production data were changed. No GitHub push or deployment was performed.

## Fresh regression and smoke results

- Unit tests: 197 passed.
- Playwright: 151 passed.
- ESLint: passed.
- Production build: passed; domain-neutral SEO output was generated because the actual domain is pending.
- Full dependency audit: 0 vulnerabilities.
- Local production smoke through the TiDB runtime profile: liveness 200, readiness 200, public smoke passed, browser page errors 0.
- TiDB-backed media storage: implementation supports durable database chunks; a real owner-authorized upload round trip remains unverified.
- Database integration: not rerun in this final cycle because the existing test identity cannot clean the fixtures it creates and the schema already fails the owner-suite empty-schema precondition. The earlier run remains 5 passed, 2 failed, 22 skipped; see the integration findings above.

Sanitized local smoke screenshots and JSON status are in `docs/screenshots/deployment-preparation/`. These files are ignored by Git.
