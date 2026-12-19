# Database and application rollback plan

## Approval D permission rollback

The current original runtime inventory is nine accounts, seven schema grants and 55 table grants. A protected grant-only rollback file, `D:\MariaDB_Backup_2026_12_19\phase13i-runtime-20261219-084827\rollback.sql`, lists REVOKE statements for the 56 operations newly added to 27 tables under Approval D. It leaves the original 27 runtime table grants and all other accounts untouched. Before any use, obtain change approval, pause admin writes, verify the original instance and compare the live grants and 266 table checksums with `post-verification.json`. Review the SQL and execute only the verified revocations through authorized administrator access. Then check the expected nine accounts, seven schema grants, 46 table grants, API and readiness. The pre008 offline backup is a full disaster-recovery point and would also remove Migration 008 and later writes. It is not the grant rollback method. See [verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md).

## Phase 13J owner verification stop

No rollback is needed. Read-only inspection found no owner or super-admin user; no login was attempted and no session or record was written. Do not create/reset an account or change grants under the current approval. Obtain separate authorization to designate/provision the owner account before resuming. If a later approved login creates a session and audit event, logout should revoke the session; preserve the audit record and do not try to erase it as rollback.

Live Migration 008 was applied on 19 December under Approval C. The protected pre008 snapshot remains immutable and predates both the schema change and the temporary migration identity. Restoring it would reverse the migration and any later writes. The temporary account was removed after verification. Any future rollback of the live database needs a separate approval, a new write freeze and explicit reconciliation of later records. The [live execution report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) preserves the applied schema and checksum evidence.

> Phase 13H preserved the verified logical/configuration export at `D:\MariaDB_Backup_2026_12_18\phase13h-20261218-224329` and created a complete offline snapshot at `D:\MariaDB_Backup_2026_12_18\full-offline-20261218-20261218-225216`. The latter passed file-count, size and SHA-256 checks and an isolated MariaDB 10.4.32 restoration rehearsal, including administrator recovery access. Keep both immutable. This does not authorize restoration over the original instance or original authentication changes. See [Phase 13H](PHASE_13H_REPORT.md).

## Recovery snapshots

Preserve the immutable snapshot `D:\MariaDB_Backup_2026_12_18\verified-copy-20261218-211931` and verified pre-recovery snapshot `D:\MariaDB_Backup_2026_12_18\pre-recovery-20261218-214904`. The latter's manifest has 628 entries. These are file copies; the first preserves damaged state and neither claim alone proves a successful restore. The four pre-recovery system table files are retained in `pre-recovery-20261218-214904\replaced-original`.

## Phase 13H authentication rollback

The tested offline snapshot predates root hardening. A full restore would also reinstate the old passwordless administrator state. Obtain approval for any outage or live restore. Use a fresh disposable copy for rehearsal, with all InnoDB, Aria, log, temporary and PID paths confined to that copy. Keep a restored instance isolated until password protection, grant checks and application access have been verified. Use only the manifest-listed data tree and matching configuration as recovery inputs. The rehearsal directory and server log files alongside them are working files.

The original root authentication now uses the user-retained password stored in their password manager and the current-user DPAPI store. If access fails, first keep the existing application data intact, stop application writes, and use an authorized local administrator session or credential recovery helper to diagnose it. If a full restore is required, stop MariaDB gracefully and restore the complete verified offline snapshot with its matching `my.ini`; never copy individual privilege-table files into a running server. A full restore returns all schemas to backup time and can discard later writes. Inventory and reconcile those writes before restoring, then check all databases, grants, runtime authentication, API readiness and frontend availability before reopening services.

## phpMyAdmin configuration rollback

The pre-change file and its SHA-256 record are in `D:\MariaDB_Backup_2026_12_18\phpmyadmin-config-20261219-004334`. Only the current Windows account and SYSTEM have access. The 2,051-byte backup matched the active file before editing. The new private key and sessions are separate from that backup and from the public web directory.

1. Confirm the active path is `C:\xampp\phpMyAdmin\config.inc.php`. Preserve a protected copy of the current file, then verify the backup against `config.sha256`. Stop if either file has drifted from the intended version.
2. Validate the saved PHP file with the XAMPP PHP syntax checker. If a rollback is needed, restore just that file under an exclusive write handle, preserve its ACL and recheck the restored hash.
3. Check local access, administrator authentication with the authorized database client, API liveness and readiness. The former configuration attempted automatic login and may fail against the hardened root accounts. Keep the root passwords intact. Do not embed a working administrator password in the old file.
4. Request separate approval if restarting a service is necessary. The cookie conversion required no restart. A config rollback does not reverse phpMyAdmin's preference timestamps.

### Isolated recovery evidence

The earlier failed startup overrode `datadir` but inherited both InnoDB home directories from the original `my.ini`. Inspecting the effective options with `--print-defaults` confirmed both pointed at the running original. Never start a clone from those defaults with only `datadir` overridden.

On 19 December a new working copy at `D:\MariaDB_Backup_2026_12_18\phase13h-restore-20261219-004822` matched all 628 manifest entries before startup. MariaDB 10.4.32 used `--no-defaults`, explicit copy-only storage paths for InnoDB and Aria, dedicated logs, temporary directory, socket, PID and export directory, loopback port 43319, read-only mode and disabled event scheduling and replication startup. The PID, port and active storage paths were verified. Administrator recovery, 259/259 checksums, 649 rows and 289/289 extended checks passed. The clone exited cleanly and its port closed. The path conflict is established. The exact Windows lock or permission error from the earlier run was not independently captured.

## Historical pre-deployment Migration 008 planning

[Phase 13I](MIGRATION_008_REHEARSAL_REPORT.md) restored the 45,212-byte current client export to a new rollback schema after isolated 008. All 36 checksums, schema metadata and 64 original rows matched the 007 baseline in that copy. Its source is `D:\MariaDB_Backup_2026_12_19\phase13i-20261219-012000\baseline`. The logical export covers only the client schema. The later full offline backup and isolated restoration passed before live Migration 008 was applied. The following steps record the pre-deployment recovery decision path.

Stop for unexpected schema or record changes, lock timeouts, interrupted DDL, a missing or conflicting marker, lost access, failed integrity or broken application checks. Freeze all writers. Preserve the failed state and logs separately. Before the first SQL change, an aborted rollout can reopen on the verified unchanged original. After any change, compare completed statements to the frozen baseline and obtain a recovery decision. The accepted phpMyAdmin preference timestamp belongs to the current baseline. Leave it unchanged.

1. Stop writes and MariaDB using an approved maintenance procedure; preserve console/error logs.
2. Restore a complete, time-consistent pre-migration backup to an isolated MariaDB instance and validate all schemas and grants.
3. For live rollback, obtain explicit approval, keep the live instance offline, restore the complete snapshot (data, InnoDB/Aria logs and matching configuration together), and verify the recovered privilege tables, all databases, runtime account, API liveness/readiness and application tests before reopening.
4. If DDL partially applied, do not assume transaction rollback. Do not restore only selected tables or mix old Aria/InnoDB files with new files. Inspect state and choose full restore or a separately reviewed forward repair.
5. Any writes accepted after migration began may be lost on snapshot restore. Resolve this before execution and communicate the maintenance window.

## Application rollback

Retain the prior build artifact and matching configuration. Route traffic back only after health/readiness checks. Keep media storage backups coordinated with database metadata. Migration and code schema compatibility must be considered together.

The root hardening and the later cookie conversion were separately approved. Neither changed client records or deployed Migration 008. The [Phase 13H report](PHASE_13H_REPORT.md) records the preference timestamp difference.
## Approval A result, 19 December 2026

The protected full offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` was hash verified across 634 files. Its isolated restoration on port 43321 matched 259/259 table checksums, 289/289 integrity checks and all 649 records, then shut down cleanly. The original returned to HTTP 200 liveness and readiness with its 007 marker and original grants. See [Phase 13I](PHASE_13I_REPORT.md#approval-a-offline-backup-19-december-2026) for the maintenance timing, recovery evidence and remaining approvals.

## Approval B account lifecycle

The verified pre008 offline backup predates creation of `gk_mig_phase13i@127.0.0.1`. Restoring that snapshot removes the temporary identity and returns to nine accounts and seven schema grants. Before any resumed migration, inspect the restored account inventory and provision access only under the existing Approval B boundaries. The private DPAPI credential is user-bound and must not be mistaken for a portable backup. After a verified migration or cancellation, Approval B permits revocation and removal of only this temporary account.
# Username Migration 009 rollback note — 19 December 2026

The tested isolated rollback is clone recreation from its protected pre-rehearsal snapshot; Migration 009 was not applied to the original database. Do not rollback by dropping the username column or deleting usernames from a live database. A future approved live rollback must stop writes, take a verified offline backup, compare account/schema/data baselines, and restore the matching instance only after explicit operational approval. A full restore can remove writes made after its backup timestamp and must be followed by account/grant reconciliation. The original database has not been changed for username authentication.

## Migration 009 preparation update — 19 December 2026

The old Migration 009 rehearsal clone on port 43320 is retired and offline after a clone-only diagnostic disclosure. Do not restart/reuse it. Historical successful rehearsal and 18/18 database tests remain historical evidence only. A fresh rehearsal must use an isolated restoration of a verified current-008 backup. The available `pre008-20261219-081201` full backup is preserved and predates live 008, so it is not suitable alone for current-008 009 rehearsal. No new offline copy was made, because original MariaDB downtime and additional protected-copy operations require separate Approval A.

The live original was not altered. No rollback was needed. Before future application of 009, retain a verified current backup, freeze writes, and plan restoration plus reconciliation of writes accepted after the backup. Do not drop the username column or restore over the original without separate approval.
