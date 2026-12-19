# Migration 009 live execution checklist

**Preparation record: 19 December 2026. Live execution is not approved.**

## Verified preconditions

- Original instance: `127.0.0.1:3306`, MariaDB 10.4.32, schema `gk_traders_paints`, loopback bind.
- Runtime authentication through the restricted `gk_app` configuration succeeded. API health and database readiness returned HTTP 200.
- Migration 007 reconciliation and Migration 008 admin-management markers were readable and their checksums matched the files.
- Migration 009 is not recorded and `users.username` is absent. Existing `users.email` is `NOT NULL`.
- One active account with role key `admin` was observed. No owner or super-admin role account was present in the read-only role summary. No account identifiers, hashes, sessions, records or grants were changed.
- Migration 009 SHA-256: `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`.

## Required approvals, in execution order

1. **Approval A:** authorize an exact maintenance window for draining writes, gracefully stopping original MariaDB, and creating/verifying a new full offline backup. Confirm the protected logical/configuration export scope and backup destination. The existing pre-008 backup stays immutable and is not a replacement for a fresh pre-009 backup.
2. Restore the approved backup into a disposable isolated instance. Verify every manifest hash, startup, schema, records, grants and app-account authentication. Keep the clone isolated and private.
3. Rehearse 008-to-009 on that restored copy. Verify the exact checksum, nullable username, case-insensitive unique index, nullable email, account/hash/role preservation, indexes, foreign keys, tracker state, repeat execution and failure recovery. Do not stamp 001–006 as applied.
4. **Approval B, only if required:** authorize a temporary migration identity on the original instance. Proposed minimum is `ALTER` on `users`, plus `SELECT` and `INSERT` on `schema_migrations` for the reviewed runner. No global privilege, grant option, unrelated schema access or runtime use. Confirm exact host and cleanup before creation. If existing approved access demonstrably suffices, do not create an account.
5. **Approval C:** approve the specific live Migration 009 checksum, execution method, write freeze, monitoring window and stop conditions. The migration performs `ALTER TABLE` DDL; MariaDB may implicitly commit. A partial DDL failure requires inspection and forward repair or approved full restoration, never an assumed transaction rollback.
6. Confirm the existing admin username with the owner. `gk_admin` is only a proposal. **Approval D:** authorize assignment to the specific existing account ID after a post-backup review. Do not derive the username from email/display name or reset the password.
7. Deploy backend and frontend code coordinated with the schema. Verify existing admin login using the unchanged password, role authorization, session revocation, audit and restricted runtime permissions before restoring normal operation.
8. **Approval E:** separately authorize first-owner provisioning for display name `GK`, username `gk_owner` (proposal only), via the local masked-input CLI. No public registration route is used.
9. Verify liveness/readiness, public routes, admin workflows, audit and regression. Record all live changes and account/grant cleanup.

## Stop conditions

Stop before SQL changes if the instance/schema identity, 007/008 marker, 009 checksum, restored backup, grant scope, account baseline or write freeze differs from the approved evidence. After DDL starts, stop writes and preserve exact errors and partial schema state. Do not retry blindly, reverse DDL by dropping the new column, or restore over the live instance without separate approval and write reconciliation.

## Current execution status

Preparation only. No live downtime, new offline backup, live migration, original grant/account change, username assignment, owner provisioning or deployment occurred in this preparation. The fresh isolated 009 rehearsal remains pending because the prior rehearsal clone was retired after a clone-only grant diagnostic exposure; its old data/credential directory is not to be reused. No hash or password is included in this checklist.
