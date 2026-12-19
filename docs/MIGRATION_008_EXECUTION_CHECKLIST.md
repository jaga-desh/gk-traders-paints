# Migration 008 live execution checklist

**Executed and verified on 19 December 2026 under Approval C.** This checklist records the supervised procedure for the exact restored legacy profile. See the [actual execution report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) for results. Never point the project's `gk_test_*` runner at the original or remove its guards.

## 1. Freeze and recovery gate

- [ ] Record separate authorizations for downtime, temporary privileges with cleanup, and live 008 execution. Record the operator, maintenance start, recovery deadline and rollback authority. Allow at least 30 minutes plus recovery time. Stop if there is insufficient time for a full restore.
- [ ] Follow the [maintenance and backup plan](LIVE_MIGRATION_008_PLAN.md#maintenance-and-backup). Drain writers across the instance, stop the original gracefully, verify a fresh full copy and rehearse it in isolation. Keep writers paused after restart. No old backup substitutes for the current offline set.
- [ ] Require the live inventory and data to match the approved preflight. If data changed since the rehearsal, refresh the logical export and repeat the rehearsal before proceeding. Ensure the optional blog state is understood. Keep production owner login disabled during checks.
- [ ] Use an authorized administrator session to provision only the [temporary identity](LIVE_MIGRATION_008_PLAN.md#temporary-migration-identity) after the restore gate. Check exact grants without printing authentication details. Confirm migration sessions have no other database or global access.

## 2. Verify both inputs

Run from `D:\G K paints`. These PowerShell checks read local files only.

```powershell
$ErrorActionPreference = 'Stop'
$canonical = 'database\migrations\008_admin_management.sql'
$body = 'D:\MariaDB_Backup_2026_12_19\phase13i-20261219-012000\rehearsal\008-prechecked.sql'
$expected = '343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857'
$reviewed = 'b2e2f1cfaedd5817abe48a0081f6449b880a513095f3b795cfd07f4a269777f8'
if ((Get-FileHash -LiteralPath $canonical -Algorithm SHA256).Hash -ne $expected) { throw 'Migration source mismatch' }
if ((Get-FileHash -LiteralPath $body -Algorithm SHA256).Hash -ne $reviewed) { throw 'Execution input mismatch' }
$sql = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $canonical).Path)
$prefix = "SET SESSION lock_wait_timeout=15;`nSET SESSION innodb_lock_wait_timeout=15;`n"
$review = $prefix + $sql.Replace('ADD CONSTRAINT IF NOT EXISTS','ADD CONSTRAINT')
if ([IO.File]::ReadAllText($body) -cne $review) { throw 'Unreviewed SQL' }
```

The protected working file contains no target selection or tracker INSERT. It adds session lock limits and uses the same two constraint substitutions as the test runner after metadata checks. The source hash is the migration identity. Never record the working file hash as the migration checksum.

## 3. Verify the target inside the migration session

Only after approval, open the [MariaDB client](https://mariadb.com/docs/server/clients-and-utilities/mariadb-client/mariadb-command-line-client) interactively. Enter the temporary password only at its private prompt. Keep this session open through verification.

```powershell
& 'C:\xampp\mysql\bin\mysql.exe' --no-defaults --protocol=TCP --host=127.0.0.1 --port=3306 --user=gk_mig_phase13i --password --database=gk_traders_paints --skip-reconnect --abort-source-on-error --show-warnings
```

```sql
SELECT DATABASE(), CURRENT_USER(), @@port, @@bind_address, @@datadir, @@version,
       @@sql_mode, @@foreign_key_checks, @@autocommit;
SELECT version_name, checksum FROM phase12_schema_reconciliations;
SELECT COUNT(*) AS canonical_history FROM schema_migrations;
SELECT COUNT(*) AS base_tables FROM information_schema.tables
 WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
SELECT table_name FROM information_schema.tables
 WHERE table_schema=DATABASE() AND table_name IN
 ('admin_role_permissions','inventory_adjustments','media_assets','admin_sessions',
  'enquiry_internal_notes','media_asset_links','phase13_admin_migrations');
SELECT table_name, constraint_name FROM information_schema.table_constraints
 WHERE constraint_schema=DATABASE()
 AND constraint_name IN ('fk_enquiry_assigned_user','fk_user_created_by');
```

- [ ] Require `gk_traders_paints`, `gk_mig_phase13i@127.0.0.1`, 3306, loopback, `C:\xampp\mysql\data\`, MariaDB 10.4.32, matching SQL mode, FK checks and autocommit on. Require one `007_legacy_schema_reconciliation.sql` row with `fcbbeab97f73232cd42304b2c17636768f1e08334b1aa707fd3384c338a012a0`, zero canonical stamps and 36 base tables. Both object searches must be empty.
- [ ] Compare every table, field definition, key, relationship, check and index to `baseline/inventory.json`. Verify all counts and checksums against the freshly frozen source. Require no active writers or pending metadata locks. A partial object set, existing marker, new conflict or target mismatch stops the run.

## 4. Execute once, then pause

After confirming live execution approval and both empty FK checks, issue this single command in that verified interactive session. Do not use `--force`. Never paste the marker with the body.

```text
source D:/MariaDB_Backup_2026_12_19/phase13i-20261219-012000/rehearsal/008-prechecked.sql
```

- [ ] Expect 33 migration statements plus two lock settings. Allow only the four rehearsed 1060 notes on `products.short_description`, `products.drying_time` and the two `sort_order` fields. On any error, unexpected warning, timeout, disconnect or unexpected result, stop. Preserve evidence and follow section 6.
- [ ] Before the marker, compare against `rehearsal/migration.json`. Verify 43 tables, 377 columns, 140 indexes, 131 constraints including 45 FKs and nine checks. Inspect column types, defaults, index column order, FK targets and actions, the SKU unique key and both inventory checks. Run extended integrity checks on all 43 tables with the authorized verification identity. Compare the original-column values as multisets against the frozen restore. Require all 64 original rows unchanged. The six new roles may have new timestamps.
- [ ] Require 165 rows before the marker, including nine roles and 95 mappings. Verify the precise role/permission pairs against the reviewed SQL. Require unchanged 007 and empty 001–006 history. Confirm the tracker is empty and the session identity is unchanged.

```sql
SELECT DATABASE(), CURRENT_USER(), @@port;
SELECT r.code, COUNT(p.permission_code) AS permission_count
FROM roles r LEFT JOIN admin_role_permissions p ON p.role_id=r.id
GROUP BY r.code ORDER BY r.code;
SELECT COUNT(*) AS markers FROM phase13_admin_migrations;
```

Only after every check passes in the uninterrupted, authorized migration, record the approved source identity once.

```sql
INSERT INTO phase13_admin_migrations (version_name,checksum,source_profile)
VALUES ('008_admin_management.sql',
        '343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857',
        'restored-legacy-profile-007');
SELECT version_name,checksum,source_profile,applied_at FROM phase13_admin_migrations;
```

## 5. Verify, retire access and reopen

- [ ] Require exactly one correct marker, 166 total rows, clean integrity, unchanged old projections and unaffected database checksums. Never repeat DDL just because the client disconnected. Verify the original account inventory allowing only the approved temporary difference.
- [ ] Exit the migration client. Confirm no sessions for the temporary identity remain. Under separate approved cleanup authority, verify it is the newly provisioned account, revoke the four schema grants and remove that account. Recheck original account and grant inventories. Retire the temporary secret.
- [ ] Restart the previously running API and website processes once. Keep maintenance in place while checking `/api/health`, `/api/health/ready`, frontend, catalogue, offers, contact, expected blog fallback, security controls and all other database consumers. Require HTTP 200 on both health routes and verify response content. Use an isolated restore for any write-based regression or admin login. Retain original runtime grants until separately approved.
- [ ] Reopen traffic only after the required checks pass. Monitor application errors and lock waits. Record exact completion time, evidence location and any residual limitations.

## 6. On failure

MariaDB [DDL can commit implicitly](https://mariadb.com/docs/server/reference/sql-statements/transactions/sql-statements-that-cause-an-implicit-commit). Keep writers paused. Preserve logs, the last statement, current metadata, data checks and tracker state. An empty tracker or a matching marker alone cannot establish completion. Do not replay the file, edit history, stamp missing work or attempt a transaction-only reversal. Obtain a reviewed recovery decision. Use the [offline rollback procedure](ROLLBACK_PLAN.md#future-live-migration-008) or rehearse a separately approved forward fix. Never silently discard writes made after the snapshot.
## Approval A result, 19 December 2026

The protected full offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` was hash verified across 634 files. Its isolated restoration on port 43321 matched 259/259 table checksums, 289/289 integrity checks and all 649 records, then shut down cleanly. The original returned to HTTP 200 liveness and readiness with its 007 marker and original grants. See [Phase 13I](PHASE_13I_REPORT.md#approval-a-offline-backup-19-december-2026) for the maintenance timing, recovery evidence and remaining approvals.

## Approval B account state

Approval B temporarily created `gk_mig_phase13i@127.0.0.1` with only SELECT, INSERT, CREATE and ALTER on the escaped client schema. Approval C used it for the reviewed body and marker, then revoked the grants and removed the account. The final live inventory returned to nine accounts, seven schema grants and 46 table grants. The full offline snapshot predates the migration, so restoring it would remove 008 and any later writes.
