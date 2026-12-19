# Database backup guide

## Verified Phase 12 backup — 17 December 2026

The current logical export is stored outside the repository and all web roots at:

`%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-170251.sql`

- Schema: `gk_traders_paints`
- MariaDB: 10.4.32
- Size: 31,792 bytes
- SHA-256: `70B122EC123A462D370B24BA8A2B7E9DA0A00795A38EC3438B9D4FC28822FB7B`
- Verification: successful `mysqldump` exit, non-empty file, MariaDB dump header, `CREATE TABLE`, `INSERT INTO`, and completion marker found. No export contents or private rows were printed.
- Restore rehearsal passed on 17 December 2026 in the separate `gk_test_restore_20261217` schema: 23 tables, six brands, eight categories, zero products, and no migration tracker were verified. The client database was not used as the restore target. The test clone is not configured for the runtime account.
- Corrected Migration 007 was rehearsed on the fresh clone `gk_test_liveverify_20261217_191935`, then separately applied to the client database after checksum-specific approval. The export remains the pre-migration recovery point and was not altered by the isolated runs or live application. See [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md) for the live verification and timestamp preservation audit.
- Preserve this export unchanged; it is the pre-migration recovery point and contains the approved Berger/Indigo display-name corrections.

### Fresh pre-migration backup

Before the corrected Migration 007 rehearsal, a fresh export of the live database was created outside the workspace:

- `%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-191935.sql`
- 31,792 bytes; SHA-256 `B95C27ABC4CAA80C811A6CABA81819E87B46DD69D0D6C55BF164EE3F7A40C1B3`.
- Target database, MariaDB 10.4.32, table/data statements and dump completion marker were verified.
- Restored with exit code 0 into the separate `gk_test_liveverify_20261217_191935` schema. Before applying corrected 007 there, live and clone schema metadata matched and all 23 original table counts matched.
- This is the verified pre-migration recovery point. Migration 007 has since been applied to `gk_traders_paints`; the backup remains separate and unchanged. It is suitable for isolated restore rehearsal, not as a post-migration snapshot.

A pre-correction snapshot is also retained at `%USERPROFILE%\Documents\G K Traders Paints Backups\gk_traders_paints-20261217-163457.sql` (31,778 bytes; SHA-256 `DA6A21F392E189A17BF163DF27D16A5705B666E69C951595E314A7AFC5E0FE99`). XAMPP configuration backup: `%USERPROFILE%\Documents\G K Traders Paints Backups\my.ini-phase12-20261217.bak` (SHA-256 `E83D7BA587D35E5E2D1CA2342D7B625C2B7CBAB09649244B7246BEFAE0C9602E`).

## Before a migration

1. Confirm the exact schema with an authorized database administrator.
2. Choose a protected location outside this repository, the frontend public tree and any web root. Restrict access and confirm free disk space.
3. Use the installed MariaDB `mysqldump.exe` and a dedicated backup account with only the rights needed to read the schema and routines/triggers/events that are being backed up. Type the password at the tool's prompt; do not append it to `--password`, save it in shell history, or place it in a script.
4. Include transactions, triggers, routines and events as applicable. Save stderr separately and treat a nonzero exit as failure.
5. Verify a nonempty dump and record its SHA-256 hash. A successful dump command alone is not proof of recoverability.
6. Restore to a separate isolated test schema with an authorized account and verify schema objects and migration history. Never restore over the client schema as a test.
7. Record the protected backup path, timestamp, schema name, MariaDB version, file size, hash and restore-check result in the release record. Do not include credentials or customer rows.

Example PowerShell pattern (replace the external destination only after confirming it is protected):

```powershell
$dump = 'C:\xampp\mysql\bin\mysqldump.exe'
$backupDir = 'D:\ProtectedBackups\gk-traders-paints'
$backupFile = Join-Path $backupDir ('gk_traders_paints-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.sql')
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
& $dump --host=127.0.0.1 --port=3306 --user=BACKUP_ACCOUNT --password --single-transaction --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --result-file=$backupFile gk_traders_paints
if ($LASTEXITCODE -ne 0) { throw 'Database dump failed; do not proceed with migration.' }
if (!(Test-Path -LiteralPath $backupFile) -or (Get-Item -LiteralPath $backupFile).Length -eq 0) { throw 'Dump file is missing or empty.' }
Get-FileHash -Algorithm SHA256 -LiteralPath $backupFile
```

The `--password` option prompts interactively. Use this only in a trusted local terminal. Protect the resulting directory with operating-system permissions and an encrypted backup location. Do not put backups under `frontend/public`, `frontend/dist`, `backend/uploads`, or Git. If the installed MariaDB client does not support an option, consult its local help and document the equivalent before proceeding.

Do not delete or move XAMPP data files, copy live InnoDB files as a substitute for a logical backup, drop/truncate tables, or run repair/recovery commands without a separately reviewed recovery plan.
