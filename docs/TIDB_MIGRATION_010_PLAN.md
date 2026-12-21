# Isolated TiDB Migration 010 Plan

> **Current outcome:** The approved isolated setup, Migration 010 structural checks and 32/32 TiDB database integration tests passed. The original plan and earlier local results below remain as chronological preparation notes; statements saying that isolated setup has not run are superseded. Isolated cloud restore and production recovery-point verification remain pending. See [rehearsal report](TIDB_MIGRATION_010_REHEARSAL_REPORT.md) and [production approval dossier](TIDB_PRODUCTION_MIGRATION_APPROVAL.md).

**State:** The isolated TiDB schema and restricted accounts were created and verified. Migration 010 structural verification, repeated execution check, and 32 database integration tests passed. Production migration and isolated DDL rollback rehearsal remain pending.

## Proposed test-only target

- Schema: `gk_test_tidb_20261220`
- Migration account suffix: `.gk_mig_20261220`
- Test application account suffix: `.gk_test_20261220`
- Host: existing TiDB Cloud cluster endpoint, port 4000, verified TLS.
- The cluster-prefixed username is formed from the existing cluster username prefix. Credentials are generated locally and stored in user-scoped DPAPI files; passwords are never logged or reported.
- The existing protected setup profile is pointed at `gk_traders_paints`. Its attempted connection returned access denied and was not retried or used for writes. A new administrator password must be entered privately after approval.

The setup will create an empty schema from the 44-table `database/tidb-schema.sql` baseline and seed only role/permission definitions, eight approved categories, six approved brands, and verified 007/008/009 migration markers. It will not import products, inventory, customer records, owner accounts, administrator sessions, or backups from production.

## Privileges proposed

Migration identity, schema scope only: `SELECT`, `INSERT`, `CREATE`, `ALTER`, `DROP`, `INDEX`, `REFERENCES`. TiDB requires `ALTER` and `DROP` on a source table and `CREATE` and `INSERT` for its renamed destination, so `DROP` is required to archive the two legacy-name tables. The migration SQL itself contains no DROP, TRUNCATE, or DELETE statements.

Test application identity, schema scope only: `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE TEMPORARY TABLES`. These are needed by the guarded integration tests for persistence, rollback, session revocation, and cleanup. Neither identity receives global privileges or `GRANT OPTION`. The production `.gk_app` account is not modified.

TiDB's privilege requirements for table renames are documented by [TiDB Cloud privilege management](https://docs.pingcap.com/tidbcloud/privilege-management/).

## TiDB-compatible Migration 010 candidate

The TiDB variant is `database/tidb-migrations/010_booking_loyalty_banners.sql`, SHA-256 `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`. It keeps the nine feature tables, eight indexes, 13 foreign keys, seven CHECK constraints, and safe singleton defaults from canonical Migration 010.

Instead of modifying the existing `media_assets.media_type` ENUM, the TiDB variant uses `ADD COLUMN IF NOT EXISTS media_purpose VARCHAR(32) NULL`. Existing enum values and rows remain unchanged. TiDB banner uploads retain a valid existing enum value (`offer-artwork`) and record `homepage-banner` in `media_purpose`; application queries expose and validate that purpose. MariaDB continues to use its existing enum-based canonical migration. TiDB documents `ADD COLUMN IF NOT EXISTS` and online add-column behavior; the exact candidate still requires the isolated rehearsal. [TiDB ADD COLUMN](https://docs.pingcap.com/tidbcloud/sql-statement-add-column/).

The candidate runner is guarded to the exact test schema and migration-account suffix. It validates TLS, TiDB version, FK/CHECK enforcement, the 007/008/009 marker checksums, legacy table shapes, row counts, and account identity. It preserves existing legacy `bookings` and `loyalty_transactions` under `_legacy_pre010` names, checks all baseline row counts, applies each statement separately, verifies the nine feature tables, eight indexes, 13 FKs, seven CHECK constraints, additive media-purpose column, and 010 checksum marker. Repeated execution is designed to be safe after partial DDL because column/table creation uses `IF NOT EXISTS` and singleton inserts use `INSERT IGNORE`.

## Rehearsal sequence after approval

1. Privately authenticate to the exact existing TiDB cluster with a masked PowerShell prompt. Verify TLS, cluster version, endpoint, and `CURRENT_USER()` before any write.
2. Create only the approved empty test schema and the two schema-scoped test SQL users. Generate strong private test passwords locally; save encrypted profiles outside the workspace.
3. Use the migration identity to create and seed the 44-table empty test baseline. Verify no product/customer/owner/session records exist and check the 007/008/009 hashes.
4. Capture a pre-migration logical schema and aggregate row-count snapshot in the test schema.
5. Apply the candidate Migration 010 and verify all structural constraints plus record preservation.
6. Run isolated application and owner integration suites with cleanup privileges; verify booking, loyalty, banners, products, inventory, media, sessions, and RBAC.
7. Re-run the migration and verify the tracked checksum and schema are unchanged.
8. Rehearse restoration to the pre-migration test baseline. No production restore, DDL, or grants are included.
9. Preserve sanitized evidence and report actual pass/fail/skip results.

Migration 010 remains unapproved for production. DDL rollback is not transactional in TiDB. The production plan requires a supported pre-change backup/recovery method, a separately approved maintenance window, an independent account/grant review, and explicit owner approval.

## Local verification — 20 December 2026

- Candidate SQL static checks: 11/11 passed, including feature tables, constraints, indexes, no destructive SQL, exact schema/account guard, and application media-purpose routing.
- Unit suite: 202/202 passed.
- Playwright suite: 151/151 passed. These exercise local UI/API fixtures and are not database-backed TiDB migration proof.
- ESLint: passed.
- Production build: passed before the final test-only guard edits; those edits do not affect the frontend or production bundle.
- Production dependency audit: 0 vulnerabilities.
- TiDB Migration 010 has **not** been executed, and no isolated database integration tests have run against the proposed new schema. Migration behavior, persistence, rollback duration, and account grants therefore remain unverified.

The old protected setup profile points at production and previously returned one access-denied response. It was not retried or used to write. The existing 2026-12-19 test profile is intentionally not reused because earlier integration cleanup and first-owner preconditions were inadequate. The newly proposed profile will be accepted only for the exact schema, TLS port, TiDB host, and `.gk_test_20261220` suffix.

The operator approved the new empty test schema and schema-scoped migration/application identities. The current authentication blocker must be resolved before database or grant creation. This approval does not include production migration or hosting-service deployment.

## Independent root authentication diagnostic

The owner approved the isolated schema and account grants. The original setup launcher subsequently returned TiDB error 1045 after a root password change, so it is suspended. Its old runtime profile supplies a hostname and derives a `<cluster-prefix>.root` username; two older setup profiles could not be decoded. At the last environment inspection, no `DB_*`, `GK_TIDB*`, or MySQL/TiDB override variable was set in the current shell. The exact Connect-panel hostname and username still require owner confirmation.

`backend/scripts/diagnose-tidb-root-independent.ps1` is a separate read-only diagnostic. It asks the owner to copy the exact Connect hostname and root username, then reads the current password through a masked prompt. The Node child uses direct mysql2 host/user/password parameters, selects no default database, and requires certificate-verified TLS. It performs `SELECT 1` and identity checks, then queries only test-schema and test-account presence. No setup script is invoked by this diagnostic. The owner reported all identity/TLS checks passing and the test schema and accounts absent, with zero writes.

The diagnostic's cloud-free self-test passed under Windows PowerShell 5.1 with a dummy password containing URL delimiters, a backslash, and a non-ASCII character. This verifies the SecureString-to-child-process transfer and confirms no password URL encoding is involved. ESLint and syntax checks passed. The earlier 1045 occurred through the old profile-derived setup path; the independent path authenticated successfully. The precise mismatch within the old path is not proven.

The new `backend/scripts/setup-tidb-test-after-diagnostic.ps1` launcher used the successful direct mysql2 connection pattern and locally entered Connect-panel host and root username. It did not read the old setup profile for authentication. It checked for partial test state, created only the approved isolated schema and accounts, stored generated test credentials in user-scoped DPAPI profiles, initialized the empty 44-table baseline, and ran the guarded TiDB Migration 010 candidate. Its PowerShell 5.1 self-test, syntax check, and ESLint check passed without a cloud connection.

The owner subsequently completed private authentication and isolated setup. Migration 010 initially failed only at its TiDB CHECK metadata verification step. The corrected, repeated verification and the 32-test isolated integration suite passed. See [TiDB Migration 010 rehearsal report](TIDB_MIGRATION_010_REHEARSAL_REPORT.md) for the actual results and remaining rollback gate.
