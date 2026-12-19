# Live Migration 008 procedure and record

**19 December 2026 · Live execution completed under Approval C.**

[Phase 13H](PHASE_13H_REPORT.md) is accepted. Original administrator authentication and cookie protection remain active. [Phase 13I](PHASE_13I_REPORT.md) captured the fresh baseline, full offline backup and rehearsals. The [execution checklist](MIGRATION_008_EXECUTION_CHECKLIST.md) was followed on the original. The [live report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) records the resulting schema, data and account verification. Runtime permissions remain a separate approval.

## Gate and target

Target was MariaDB 10.4.32 `gk_traders_paints` on loopback port 3306. The 007 reconciliation marker remains verified. Canonical 001–006 history remains unstamped. The live Migration 008 tracker now contains one row with SHA-256 `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`, matching the source file.

Phase 13F rehearsed the checksum on a restored clone. Phase 13I repeated that rehearsal against the current compatible profile. Approvals A and C separately covered the full offline backup and live execution. The [live report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) records the verified result.

## Changes and access

Seven new tables: `admin_role_permissions`, `inventory_adjustments`, `media_assets`, `admin_sessions`, `enquiry_internal_notes`, `media_asset_links`, `phase13_admin_migrations`. Existing table modifications affect roles, products, product_variants, product_documents, categories, brands, colours, colour_palettes, offers, enquiries and users. Detailed fields, indexes, constraints and clone results are recorded in [Phase 13F](PHASE_13F_REPORT.md).

## Temporary migration identity used and retired

`gk_mig_phase13i@127.0.0.1` was created only for the verified window and removed after successful checks. Both new rehearsals and the live run succeeded with **SELECT, INSERT, CREATE and ALTER** at the application schema level. SELECT read roles and tracking data. INSERT added roles, permissions and the marker. CREATE defined seven tables. ALTER changed existing definitions, created indexes and added constraints. The standalone INDEX and REFERENCES grants used in Phase 13F were unnecessary for this SQL on MariaDB 10.4.32. This was the smallest tested set of privilege types for the complete run.

Approval B authorized account creation, grant and later cleanup. The authorized administrator generated a unique secret privately, used the local credential vault and created the loopback-only account. At the execution window, verify it remains the exact same identity. Do not create it again or reset an existing account. Keep this identity out of the API configuration and Git. Verify zero global permissions, no roles, no grant option, no unrelated schema access and exact [database-level scope](https://mariadb.com/docs/server/reference/sql-statements/account-management-sql-statements/grant). Escape each underscore to prevent a pattern grant. The reviewed scope is shown below.

```sql
GRANT SELECT, INSERT, CREATE, ALTER ON `gk\_traders\_paints`.*
TO 'gk_mig_phase13i'@'127.0.0.1';
```

Once the migration connection is closed and the operator has confirmed ownership, use the separately approved cleanup. Check for residual sessions and compare the pre-window grant inventory afterwards.

```sql
REVOKE SELECT, INSERT, CREATE, ALTER ON `gk\_traders\_paints`.*
FROM 'gk_mig_phase13i'@'127.0.0.1';
DROP USER 'gk_mig_phase13i'@'127.0.0.1';
```

The existing runtime account has 27 table grants. Public reads passed on an exact clone of those grants. Admin tracking, session, audit and management writes require a separate table-by-table runtime review. Do not grant the application the migration privileges or copy the clone's broad test DML permissions.

## Maintenance and backup

1. Obtain approval for an instance-wide outage affecting every schema. Reserve at least 30 minutes plus time for a complete recovery. The SQL alone took 0.979 seconds in the client rehearsal and the full runner took 1.886 seconds. These are measurements on 64 original rows. ALTER can wait for metadata locks or rebuild tables, especially around the status changes, unique SKU and foreign keys. No fixed outage duration is guaranteed.
2. Record active process IDs, startup methods and listeners. Put the website in maintenance, stop incoming submissions and uploads, suspend scheduled jobs, close phpMyAdmin sessions, and stop the API and other database writers gracefully. Coordinate Apache and the owners of other schemas. Inspect session counts and `information_schema.innodb_trx` privately. Resolve long transactions with their owners. Do not force-kill sessions or proceed with writers active.
3. Create a new, empty `D:\MariaDB_Backup_2026_12_19\pre008-YYYYMMDD-HHMMSS` using the actual timestamp and ACLs restricted to the operator and SYSTEM. Keep every previous backup intact. Save the drained logical client export, both trackers or documented absences, definitions, counts, extended checksums and grant metadata. Capture the active `C:\xampp\mysql\bin\my.ini`, `C:\xampp\phpMyAdmin\config.inc.php` and matching application configuration and build. Confirm private cookie-key and administrator credential recovery without putting secrets in reports. Coordinate a protected media copy.
4. Shut down the verified original via an authenticated, graceful MariaDB shutdown. Require a normal shutdown log, original process exit and closed port 3306. Copy the entire `C:\xampp\mysql\data` offline, including all databases, the complete `mysql` privilege schema, InnoDB files and Aria state. Preserve the source. Never copy only selected system files.
5. Verify directory and file counts, every relative path, size, total bytes and SHA-256 against the frozen source. Include logical and configuration files in the protected manifest. Check ACLs on copies and a second manifest read. On mismatch, stop the migration and restore normal service from the unchanged original when safe.
6. Restore a working copy of that exact new set on a free loopback port. Use an independent configuration with all data, InnoDB, Aria, temporary, PID, export and log paths inside the working copy. Check paths before startup and again via SQL. Verify all database checksums, integrity, hardened administrator recovery, accounts and grants, runtime reads and the restored 007 baseline. Restore the drained logical export independently. Repeat the migration in isolation if the input changed. Shut down the disposable server cleanly.
7. Restart the unchanged original with its active configuration and normal startup method. Keep writes paused. Confirm identity, loopback, authentication, preflight baseline, resource headroom and absence of blocking transactions. Provision temporary access only under its own approval. If live execution approval is missing, restore the original website services without migrating.

## Execution supervision

Use the [supervised client commands](MIGRATION_008_EXECUTION_CHECKLIST.md#3-verify-the-target-inside-the-migration-session) once after approval. The protected input has a separate hash, retains the canonical source and handles the two conditional FK clauses with an explicit absence check. Stop on error or unexpected warnings. Validate the full schema and data before the separate marker INSERT. Keep evidence of each completed step. A transaction cannot reverse committed DDL.

## Rollback

Preferred rollback after a partial or failed live change is a full, consistent restore of the pre-migration database snapshot while offline, followed by restoring the matching configuration and reopening service only after integrity and API checks. Keep a transactionally consistent redo/Aria/InnoDB set. Do not copy isolated table files into a live data directory. If any post-migration writes are accepted, a restore loses those writes; obtain explicit approval for that consequence. Forward repair requires a new reviewed migration and approval.

See [rollback conditions and service recovery](ROLLBACK_PLAN.md#future-live-migration-008). Phase 13I preparation involved zero original downtime.
## Approval A result, 19 December 2026

The protected full offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` was hash verified across 634 files. Its isolated restoration on port 43321 matched 259/259 table checksums, 289/289 integrity checks and all 649 records, then shut down cleanly. The original returned to HTTP 200 liveness and readiness with its 007 marker and original grants. See [Phase 13I](PHASE_13I_REPORT.md#approval-a-offline-backup-19-december-2026) for the maintenance timing, recovery evidence and remaining approvals.

## Approval B account state

The restricted original-instance identity was created and verified on 19 December. It had exactly the four rehearsed schema privileges, no global privileges and no unrelated schema access. Approval C used it, verified the schema and removed it. Existing table grants stayed at 46. The private temporary credential was retired. The protected full offline snapshot predates this identity and the migration. See [Phase 13I](PHASE_13I_REPORT.md#approval-b-temporary-migration-identity-19-december-2026).
