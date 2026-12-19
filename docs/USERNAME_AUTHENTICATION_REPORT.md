# Username authentication report

**19 December 2026 · implementation and isolated Migration 009 rehearsal**

## Live transition update — 19 December 2026

The operator confirmed `gk_admin` and `gk_owner`. After Migration 009 was applied and verified, a target-guarded local CLI assigned `gk_admin` to the sole active admin account and recorded an audit event. It changed only the nullable username field; no password hash or role was written. Username login still needs supervised verification with the operator's private existing password. First-owner setup is approved for `GK` / `gk_owner` and awaits local masked password entry.

## Decision and scope

Administrative accounts now authenticate with a required username and password. The server trims and lowercases usernames, accepts 4–32 ASCII letters, digits, underscores and periods, and compares them using an ASCII case-insensitive unique index. Contact email remains optional. No public owner registration route was added.

Changes cover authentication validation and lookup, the login page, first-owner and admin setup CLIs, and staff account create/edit/list/profile flows. Password hashing, generic invalid-credential responses, request rate limiting, session revocation, audit events and server-derived role permissions remain in place. Existing users are not assigned usernames automatically.

## Database compatibility

The pre-009 `users` table did not have a username column. Migration `009_username_authentication.sql` adds a nullable username column and unique index, then permits a null email while retaining the existing email unique constraint. Null usernames allow existing account rows and hashes to remain unchanged until an authorized operator explicitly assigns names. New account creation requires Migration 009.

Migration 009 was rehearsed only in the restored disposable clone at `127.0.0.1:43320`, schema `gk_test_phase13i_20261219`, using its schema-scoped migration account. SHA-256: `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`. The run, repeat execution, checksum record, username uniqueness, optional email, preserved user rows and unchanged unrelated columns, indexes and foreign keys all passed. Clone migration history records only 009; it does not assert that historical migrations 001–008 were applied. See [Migration 009 rehearsal](USERNAME_AUTHENTICATION_MIGRATION_PLAN.md#isolated-rehearsal).

The original client database was not migrated. Existing live users have no assigned username until a separately approved live transition. Live sign-in using usernames therefore remains pending the live migration and explicit account assignment. The existing admin account and its password were not changed. No owner account was created.

## Fresh verification

- Unit tests: 123 passed.
- Playwright: 120 passed after the username UI updates, including login and staff-management captures at all eight requested widths.
- Isolated database integration: 18 passed, 0 failed, 0 skipped on the disposable clone.
- ESLint: passed after the implementation changes.
- Production build: passed.
- Production smoke: passed; liveness 200, readiness 200, zero browser errors. Production dependency audit: 0 vulnerabilities.
- Original API health and readiness: HTTP 200 / HTTP 200; no original records or grants were changed.

The isolated tests cover username lookup, case-insensitive login, wrong password, unknown username, duplicate username and email checks, concurrent first-owner provisioning, owner role, password hashing, existing admin preservation, audit, session logout and role authorization.

## Live transition steps

1. Obtain separate approval to apply Migration 009 to the original database. Do not run the clone rehearsal script against the original.
2. Review and verify an offline backup and the exact migration checksum immediately before the live change.
3. Apply the migration through the approved restricted migration identity, with writes monitored and a rollback window defined.
4. Keep all current account rows, hashes, roles and emails unchanged. An owner must confirm each username; do not derive usernames automatically from email or names.
5. Separately approve and assign the confirmed username to the existing admin account, verifying sign-in before retiring any prior access path.
6. Separately approve first-owner provisioning with the confirmed display name and username. Password entry stays local and masked.
7. Verify owner/admin/staff authorization, session revocation, audit events, health/readiness and backups.

There is no live username assignment, live migration, password reset, grant change or deployment in this report. Phase 14 has not started.

## Live-preparation verification update — 19 December 2026

Fresh read-only inspection confirmed original schema 008 and no Migration 009 marker or username column. Runtime authentication and API readiness succeeded. The sole observed active privileged role is `admin`; no owner/super-admin was observed. No original account or record was modified. Source review confirms the login service has pre-009 email fallback; username assignment, username-based admin login and first-owner provisioning are not verified against the live database. The new UI requests username, so do not claim the current original admin can use the username flow yet.

Fresh tests: unit 123/123 and full Playwright rerun 120/120. The first browser pass had one focus failure, which passed independently and on the full rerun. Lint, build, smoke and dependency audit passed. Database integration tests were not run because the old test clone is retired/closed after the clone-only diagnostic disclosure; historical 18/18 remains historical. Migration 009 live rehearsal is pending a fresh current-008 clone created from an approved protected backup. No live change occurred.
