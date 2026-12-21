# Phase 13J — username and password authentication

## Final update — 19 December 2026

The original MariaDB database now has Migration 009 recorded with the approved checksum. The one-time live operation used a temporary table-scoped migration account, then removed it. Independent read-only verification confirmed the nullable unique username column, nullable email, preserved user row data and schema metadata against the restored migrated clone; 42 non-tracker table checksums match and all 43 live tables pass integrity checks. Original account/grant inventories match the clone after excluding the clone-only integration schema. API liveness and readiness are HTTP 200.

The operator confirmed `gk_admin` and `gk_owner`. The guarded, audited local transition assigned `gk_admin` to the sole active original admin account; its password hash and role remain unchanged. `GK` is the confirmed owner display name and `gk_owner` is confirmed, but owner provisioning awaits the operator's private masked password entry. Supervised admin login remains pending. The initial composite post-migration verifier stopped at a strict comparison; subsequent independent checks confirmed the migration state. See [final test evidence](FINAL_TEST_REPORT.md) and [final project status](FINAL_PROJECT_REPORT.md).

The notes below describe the earlier preparation state and are retained as history.

**19 December 2026 · Username implementation and isolated migration rehearsal**

## Current status

Administrative authentication now uses username + password for owner, admin and staff accounts. Contact email is optional. Usernames are normalized to lowercase, allow 4–32 ASCII letters, digits, underscores and periods, and are unique case-insensitively. The existing bcrypt, session, rate-limit, audit and server-side role authorization architecture remains in place.

The original MariaDB database was inspected read-only and was not migrated. No original user, password hash, role, session, grant or business record was changed. Existing original accounts have not been automatically assigned usernames. No original owner was created. Phase 14 has not started.

## Database migration

Migration 009 was rehearsed and rerun only on the restored disposable clone at loopback port 43320, schema `gk_test_phase13i_20261219`, using its restricted migration account. SHA-256: `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`.

The rehearsal preserved all 2 existing clone user rows and verified the new nullable username column, case-insensitive unique index, nullable contact email, unchanged unrelated columns/indexes/foreign keys and exact checksum tracking. Repeat execution passed. Clone migration history records only Migration 009; it does not claim migrations 001–008 were historically applied. The original database remains unchanged.

## Implementation

The login form now requests a username and password. The existing first-owner CLI and admin setup CLI use usernames, accept optional contact email and keep password entry masked. Staff management creates and edits usernames and displays them in the admin interface. User/profile reads handle both pre-009 and post-009 schemas without auto-assigning names. Username-based account creation is gated until 009 exists.

First-owner provisioning still requires a local interactive terminal, explicit confirmation, a unique strong password, no existing owner/super-admin, a transaction, the existing `owner` role and audit success. There is no public registration endpoint. The live CLI has not been run.

## Verification

- Unit tests: 123/123 passed.
- Isolated database tests: 18/18 passed; 0 failed and 0 skipped. Includes the existing seven database integration tests and eleven owner/username/admin setup persistence tests.
- Playwright: 120/120 passed after the updated admin responsive test captured login/dashboard/staff list/staff editor at eight widths.
- ESLint: passed.
- Production build: passed.
- Production smoke: passed; liveness 200, readiness 200, browser errors 0.
- Production dependency audit: 0 vulnerabilities.

Current screenshot evidence is under `docs/screenshots/phase-13/fixture-admin-*`; the 320, 360, 390, 430, 768, 1024, 1440 and 1920 pixel login and staff-management captures were generated.

## Separate approvals still required

1. Apply Migration 009 to the original database.
2. Assign a confirmed username to the existing original admin account and verify sign-in.
3. Provision the first owner with confirmed display name and username.
4. Approve public production deployment.

Do not derive an existing username from email or display name. Preserve original accounts and hashes. See [username implementation report](USERNAME_AUTHENTICATION_REPORT.md), [migration plan](USERNAME_AUTHENTICATION_MIGRATION_PLAN.md), [test report](USERNAME_AUTHENTICATION_TEST_REPORT.md), and [first-owner operator guide](FIRST_OWNER_PROVISIONING_GUIDE.md).

## Historical Phase 13J checkpoint

Earlier in this phase the owner approved a first-owner CLI using an email-based identity. The subsequent approved username requirement superseded that login identifier. The original read-only finding of one admin-role account and no owner/super-admin remains a historical baseline; it does not authorize a live username assignment or owner creation.

## Migration 009 live-preparation update — 19 December 2026

A fresh read-only connection verified `gk_traders_paints` on MariaDB 10.4.32 at `127.0.0.1:3306`, with loopback bind. The restricted runtime identity authenticated. Migration 007 and 008 marker checksums match; no 009 marker exists. The original `users` table has no `username` column, email is `NOT NULL`, and a role-only summary found one active `admin`, with no owner/super-admin. Account identifiers, password hashes and customer data were not printed. No live schema/account/data/grant changes occurred.

Current code uses a pre-009 email lookup fallback, but the new UI requests username; username sign-in is not verified for the live admin. Staff username creation and first-owner creation remain gated until 009. `gk_admin` and `gk_owner` remain proposed, unconfirmed identifiers.

Fresh regression: unit 123/123; Playwright full rerun 120/120; ESLint, production build, production smoke and `npm audit --omit=dev` passed (zero vulnerabilities). The first Playwright run had one keyboard focus failure; the independent test and full rerun passed. Production smoke verified health/readiness 200 and zero browser errors. Isolated DB tests were not run: the prior 43320 clone is retired and closed after a clone-only diagnostic exposure. Its historical 18/18 result is not a fresh result. The old complete pre-008 snapshot is not a source for current-008 rehearsal; a new protected backup/restoration is pending separate Approval A. See the three new Migration 009 preparation documents.

## Live owner status correction — 19 December 2026

The earlier summary in this report said first-owner provisioning was still pending. A subsequent operator-approved provisioning operation has since completed. Read-only verification in the current admin-dashboard audit found one active `owner` and one active `admin` role account and a `first_owner_provisioned` audit event. No password or hash was inspected. Live owner and admin password login still require supervised local verification and are not claimed as successful here. See [live owner authentication report](LIVE_OWNER_AUTHENTICATION_REPORT.md) and [admin dashboard completion report](ADMIN_DASHBOARD_COMPLETION_REPORT.md).
