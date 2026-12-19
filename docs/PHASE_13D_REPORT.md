# Phase 13D database authentication and final acceptance

**Verification date:** 18 December 2026  
**Workspace:** original `D:\G K paints`  
**Status:** Phase 13B acceptance remains blocked on isolated database authorization and Migration 008 rehearsal. Phase 14 was not started.

## Environment and service checks

Normal PowerShell execution, Node.js v24.21.0, npm 11.19.0 and Git work in the existing workspace. The existing XAMPP MariaDB 10.4.32 process is listening on `127.0.0.1:3306`; the existing API listens on `127.0.0.1:4000` and Vite on `::1:5173`. No duplicate development server was started. MariaDB is configured loopback-only in the existing XAMPP `my.ini`; no Windows database service is registered, so startup after a reboot remains a local operational step.

The restricted application identity authenticated to `gk_traders_paints`. The current API returned HTTP 200 for both `GET /api/health` and `GET /api/health/ready`. The actual readiness query reached MariaDB. Production smoke also passed with readiness 200 and zero browser page errors.

## Sanitized database configuration audit

The backend loads the project-root `.env` through `backend/src/config/env.js`. `.env` is ignored by Git; `.env.example` contains placeholders. No secret values are reproduced here.

| Configuration keys | Finding |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Present and non-empty; runtime authentication succeeded. Target is loopback MariaDB and the client schema. |
| `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD` | Keys exist in local `.env`, but migration username is empty and the migration credential pair is not usable. The setup script falls back to the runtime account if `DB_MIGRATION_USER` is empty. |
| `DB_INTEGRATION_HOST`, `DB_INTEGRATION_PORT`, `DB_INTEGRATION_NAME`, `DB_INTEGRATION_USER`, `DB_INTEGRATION_PASSWORD`, `DB_INTEGRATION_ACK` | Present. The isolated schema is `gk_test_phase12_20261217`; connection attempt returned MariaDB `ER_ACCESS_DENIED_ERROR` for the configured integration identity. The evidence cannot safely distinguish a password mismatch from a host/schema grant mismatch. |
| `DB_ADMIN_TEST_SCHEMA`, `DB_ADMIN_TEST_ACK`, `DB_ADMIN_TEST_USER`, `DB_ADMIN_TEST_PASSWORD` (optional host/port) | Not supplied to the Migration 008 rehearsal process. The rehearsal script requires these process environment values. |
| `DB_PHASE13_TEST_SCHEMA`, `DB_PHASE13_TEST_ACK` | Not supplied. The verifier additionally requires `DB_NAME` to match the acknowledged isolated schema and `DB_USER` to begin `gk_test_app_`. |
| `DB_LEGACY_TEST_NAME`, `DB_LEGACY_RECONCILE_ACK`, `DB_LEGACY_TEST_USER`, `DB_LEGACY_TEST_PASSWORD` | Not supplied. These are required for the isolated legacy reconciliation runner. |

The failed integration attempt established no successful integration cases: **0 executed, 7 skipped at setup, command exit 1**. The failure occurred before database tests could run. It was not retried after the same unchanged credentials were confirmed. The test guard correctly rejects the client schema, root credentials and an absent acknowledgement.

### Manual local action needed

Using the local MariaDB administrator through the XAMPP console, confirm that `gk_test_phase12_20261217` is the intended restored disposable clone and inspect the exact host entry and grants for the configured test account. Correct only that isolated account/schema association. The existing seven integration tests need schema-scoped `SELECT`, `INSERT`, `UPDATE`, `DELETE`, and `CREATE TEMPORARY TABLES` for their fixtures and rollback probe. Do not grant global privileges. Keep the runtime account separate.

Set the dedicated migration username and password locally in the ignored project-root `.env` (or a protected process environment) before running a migration rehearsal. For Migration 008, provision a separate account scoped only to the isolated clone with the DDL and DML needed by that migration and verification (normally `SELECT`, `INSERT`, `CREATE`, `ALTER`, `INDEX`, and `REFERENCES`; add only a privilege justified by a specific reviewed statement). Never paste credentials into chat or commit them. The migration rehearsal runner specifically requires `DB_ADMIN_TEST_SCHEMA`, `DB_ADMIN_TEST_ACK=I_CONFIRM_PHASE13_ADMIN_TEST_SCHEMA`, `DB_ADMIN_TEST_USER`, and `DB_ADMIN_TEST_PASSWORD`; `DB_ADMIN_TEST_HOST` and `DB_ADMIN_TEST_PORT` default to loopback and 3306. The schema must contain the reviewed restored legacy profile and verified Migration 007 marker. Do not run it against `gk_traders_paints`.

## Migration and database findings

- `database/migrations/008_admin_management.sql` SHA-256 was verified as `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`.
- Live diagnosis verifies the Migration 007 reconciliation marker checksum. Migrations 001–006 have no recorded history and remain unknown; they were not stamped.
- Migration 008 is not visible to the runtime identity. It was **not rehearsed** because the isolated migration identity/schema configuration is unavailable. It was not applied to the live database.
- `gk_app` is scoped: global `USAGE` only, table-scoped read grants, and `SELECT`/`INSERT` on enquiries. No global DDL or account-management grants were observed. The integration identity could not be verified because its isolated-schema connection was denied. No grants or passwords were changed during this pass.
- No new live data persistence test was attempted. Public APIs and live readiness are database-backed, but this does not prove admin mutation persistence. No client records were inserted, updated, or deleted.
- The existing backup remains documented in earlier Phase 12 evidence. This pass did not restore it or claim a fresh restore verification.

## Final verification results

| Check | Result |
| --- | --- |
| Unit tests | **123/123 passed**, 17 files, exit 0 |
| Playwright | **120/120 passed**, one worker, exit 0; includes catalogue flows, skip-link keyboard flow, Phase 13 document form, and responsive captures |
| Database integration | **Blocked before execution:** 0 executed, 7 skipped, exit 1 due isolated account/schema access denial |
| ESLint | Passed, zero warnings, exit 0 |
| Production build | Passed, exit 0 |
| Production smoke | Passed, exit 0; liveness 200, readiness 200, zero page errors |
| `npm.cmd run db:diagnose` | Passed; runtime authentication and Migration 007 checksum verified; history 001–006 unknown; Migration 008 not visible to runtime account |
| Browser instability | Previously failing skip-link test passed in the complete suite; no assertions were weakened |
| Responsive evidence | Admin login/dashboard, product editor and document editor captures cover 320, 360, 390, 430, 768, 1024, 1440 and 1920 px (32 files verified). Sanitized evidence index: [phase13d-verification.json](screenshots/phase-13/phase13d-verification.json) |

The passing browser fixtures use deliberately isolated display fixtures. They establish page behavior and responsive layout, not SQL persistence for protected admin mutations. The suite includes admin guard, permission-denial, expired-session and save-error behavior; no separate named security test command is configured. Production screenshots contain real site output only where the API provided verified public data; no customer/private records were captured.

## Acceptance and remaining blockers

Phase 13 implementation has advanced, but final acceptance is incomplete until a local DBA confirms/fixes the isolated test account/schema mapping, the dedicated migration credentials are configured, Migration 008 passes a restored-clone rehearsal (including repeat and data-preservation checks), and the seven integration tests plus Phase 13 persistence/security checks execute successfully. Live owner authentication and any live Migration 008/grant changes remain separate approval-controlled tasks. Do not run a live migration as part of this report.

Phase 14 was not started.
