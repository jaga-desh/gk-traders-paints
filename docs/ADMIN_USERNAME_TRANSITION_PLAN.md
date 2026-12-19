# Existing administrator username transition plan

**Preparation only · Original account assignment not approved · 19 December 2026**

## Current read-only baseline

The original `gk_traders_paints` schema is on the verified 008 state. The `users` table has no `username` column and `email` is `NOT NULL`. Runtime authentication is healthy. One active account with role `admin` was observed; the query did not expose the account's email, ID or hash in the report. No `owner` or `super_admin` role account was observed. Existing account credentials, roles, sessions and business records were not changed.

`gk_admin` is a proposed username only. The owner must confirm it and identify the intended account before assignment. Do not infer the username from an email or display name.

## Compatibility findings

- The username login code attempts username lookup and has a compatibility fallback to email for a pre-009 schema. That fallback can retain existing email login while 009 is absent, provided the running application build is the reviewed code and the account is still active.
- The new login screen requests a username. Therefore, an existing account with no assigned username cannot complete the intended username login merely by keeping its existing password. Do not claim live username authentication is operational until migration, assignment, deployed UI/API and sign-in have been verified together.
- User/profile reads and staff listing include pre-009 fallbacks. Staff creation and username-based updates are explicitly gated with `USERNAME_MIGRATION_REQUIRED` before 009. First-owner provisioning also requires the username column.
- Migration 009 adds a nullable unique username and permits null email. It does not populate usernames or modify password hashes, roles or sessions.
- Migration 009 is one `ALTER TABLE` statement using MariaDB DDL. MariaDB implicit commits mean transaction rollback cannot be relied on after partial DDL.

## Safe sequencing

1. Keep the current original app build and public services available until fresh backup and isolated rehearsal pass.
2. Obtain the separately approved backup/maintenance window; preserve 008 state and account baseline.
3. Restore/verify the backup in an isolated instance and rehearse 009, including rollback/forward recovery and current app compatibility.
4. Obtain separate approval for the exact live migration and any narrowly scoped temporary migration identity.
5. Apply only the checksum-approved 009 migration. Confirm marker, schema and business/account checks before deploying code that relies on the new field.
6. Obtain explicit confirmation that `gk_admin` is intended and identify the exact existing admin record. Under separate approval, assign only that username; leave email, password hash and role unchanged.
7. Deploy the reviewed username login UI/API in a coordinated maintenance step. Verify existing admin login with its unchanged password, then verify session, audit and role authorization.
8. If verification fails, stop admin writes and preserve logs/state. Restore the prior application artifact only if it remains schema compatible. Do not drop username or blindly restore data; a full database restore needs separate approval and post-backup writes must be reconciled.
9. Obtain separate first-owner approval for `GK` / proposed `gk_owner`, and run only the local masked-input first-owner CLI after admin access is verified.

## Session and email handling

Username assignment alone does not change an existing password hash or session. A coordinated code/role change may revoke sessions; test the exact behavior on the isolated clone and plan for one explicit fresh admin login. Preserve email as contact information where present. Do not reset the admin password or lock out the current account during cutover.

## Current status

No username was assigned. No original owner was created. No live migration, account/grant change, downtime or deployment occurred. Proposed usernames require confirmation before execution.
