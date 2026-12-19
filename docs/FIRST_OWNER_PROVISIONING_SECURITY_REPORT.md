# First-owner provisioning security report

## Current implementation

The local CLI uses the existing `owner` role and account schema. It requires an interactive terminal, refuses production mode, displays database/account identity, confirms display name and normalized username, accepts optional contact email, requires an explicit username-bound confirmation, and reads a strong password without echo. Passwords and hashes are not written to application output or audit details.

The service uses bcrypt cost 12, a MariaDB named lock, a transaction, owner/super-admin existence checks, username/email uniqueness checks, and the existing audit writer. Account creation rolls back when audit insertion fails. Repeated first-owner provisioning is rejected. There is no public owner-registration endpoint, new MariaDB account, broader grant or role authorization change.

## Isolated verification

The owner/username integration suite passed 11/11 tests on the restored disposable clone. The full isolated database suite passed 18/18. It verifies ownership role, username login, case-insensitive matching, duplicate and concurrent username rejection, optional email, password hashing, audit, preserved admin record, session revocation, rollback and role authorization. Migration 009 was rehearsed only on that clone.

## Original database controls

The original database was not migrated. No username was assigned to an original account; no password, hash, role, grant, session or client record was changed. No owner was created. A live migration, confirmed username assignment to the existing admin, first-owner provisioning and production deployment remain separate approval steps.

A local clone-only `SHOW GRANTS` diagnostic emitted the migration account's stored authentication hash in command output. The value is not repeated here or elsewhere in project documentation. The verifier was changed to parse grant scope in memory and emit only sanitized status. No original credential was affected.

See [username migration plan](USERNAME_AUTHENTICATION_MIGRATION_PLAN.md) and [test report](USERNAME_AUTHENTICATION_TEST_REPORT.md).

## Live-preparation update — 19 December 2026

The original runtime account authenticated for read-only inspection. Live schema is pre-009; no username assignment or owner exists in the observed role summary. Existing account credentials, roles and data remain unchanged. The 43320 clone is stopped/retired after a diagnostic exposure limited to that disposable identity; do not reuse it. No hash value is reproduced. Fresh unit and browser tests passed 123/123 and 120/120; database tests were not executed in this run. Historical isolated owner test results remain historical. Live provisioning remains separately gated by verified 009 rehearsal and Approval E.
