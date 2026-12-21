# Owner Integration Test Report

**20 December 2026 — All 11 first-owner tests passed.** The entire database suite passed twice after the import fix. Each final run executed 29 tests with zero failures and zero skips. Count each case once in regression totals.

## Verified environment

The runner started fresh copy `probe-8284d369cc` on loopback port 43324. It reproduced 43 source tables and 45 local foreign keys in a unique disposable test schema. The integration setup verified the exact server directory, host, port, account and schema before running. The test principal held SELECT, INSERT, UPDATE, DELETE and CREATE TEMPORARY TABLES only on that test schema. No global privileges were detected and cross-schema access was denied.

## Required coverage

The 11 guarded cases cover first-owner creation, duplicate email/username, existing owner and super-admin detection, concurrent creation, weak password validation, bcrypt hashing, owner role, authentication, existing admin preservation, unauthorized access, transaction rollback and audit logging.

## Confirmed defect and resolution

An initial run passed 28 of 29. The legacy schema lacked the foreign key from the audit actor to users, allowing an invalid import actor to reach commit. The product import service now verifies and locks the active actor inside the transaction. The regression requires the explicit 403 error `IMPORT_ACTOR_UNAVAILABLE` and rollback. The subsequent complete runs passed.

Original source checksums matched after the suite. Temporary accounts were removed from the successful test copies and the original grant inventory matched. The fresh clone administrator password is unrelated to these application owner tests.

## Live owner acceptance

An owner must still enter credentials privately in the local browser at `http://localhost:5173/admin/login` and record supervised results in the [owner checklist](OWNER_ACCEPTANCE_CHECKLIST.md). No live application account was created or changed by this suite.

[Database results](screenshots/database-rehearsal/owner-integration-result.json)

See the [fresh recovery report](FRESH_ISOLATED_RECOVERY_REPORT.md) for the operator procedure and [local evidence summary](screenshots/database-rehearsal/fresh-rehearsal-summary.png).
