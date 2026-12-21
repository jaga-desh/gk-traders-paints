# Production TiDB Migration 010: prepared operator runbook

**Status (21 December 2026): NO-GO for live execution.** This runbook prepares a guarded command; it does not grant approval. Production instance `10442833085657937003`, schema `gk_traders_paints`, and migration SHA-256 `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285` are pinned in code. The recovery rehearsal instance has a different account prefix and is rejected.

## Current evidence

- Protected backup: `D:\TiDB_Backups_2026_12_20\gk_traders_paints-readonly-admin-20261220-213044`. Manifest SHA-256 `0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d`; all 44 data-file hashes reverified; 126 records; captured 20 December at 10:30:45 UTC.
- Privileged production inventory at `screenshots/deployment-preparation/tidb-production-admin-inventory-20261220194704177.json`: certificate-verified TLS, 44/44 table definitions and records matched the protected backup, zero discrepancies, Migration 010 marker absent, 204 index entries, 46 foreign-key columns, 125 table constraints, and foreign-key/CHECK enforcement enabled. The inventory was read-only. Both legacy names `bookings` and `loyalty_transactions` exist in the protected baseline and have zero records.
- Independent recovery rehearsal verification at `screenshots/recovery-verification/migration010-master-20261220193852911.json`: 61/61 checks passed, including all original 126 records, nine new feature tables, the checksum marker and zero orphans across 59 foreign keys. This does not itself authorize a production migration.
- The protected logical backup was restored successfully into a separate recovery schema. This demonstrates a data-level recovery route. It does not prove an automated production cutover or account/grant recreation.

## Exact planned change

The source adds nullable `media_assets.media_purpose`, archives the two verified legacy-name tables to `bookings_legacy_pre010` and `loyalty_transactions_legacy_pre010`, creates nine feature tables, inserts two required singleton defaults and records the Migration 010 checksum. It preserves the existing media type and all original records. The two legacy archive operations are necessary because the old table definitions differ from the new feature-table definitions. TiDB DDL can commit independently, so a failed execution must be diagnosed statement by statement; never rerun automatically.

The prepared migration guard was tightened to the minimum privileges required by this SQL: schema-scoped `SELECT`, `INSERT`, `CREATE`, `ALTER`, `INDEX` and `REFERENCES`; `DROP` is limited to the two verified legacy tables `bookings` and `loyalty_transactions`, which are renamed to archive names. TiDB documents that table rename requires `ALTER` and `DROP` on the old table and `CREATE` and `INSERT` on the new table; the schema-level grants already provide the latter two. Global privileges and `GRANT OPTION` are rejected. A new production migration identity and exact grant application still need separate authorization. Runtime grants for new tables require their own reviewed, minimum-privilege change after migration. The runtime application account must remain separate from the migration account. [TiDB privilege requirements](https://docs.pingcap.com/tidbcloud/privilege-management/)

Source review suggests these **proposed** runtime permissions for the new tables; confirm them against an isolated post-migration account before changing production grants:

| Table | Proposed runtime operations |
|---|---|
| `booking_schedule_mutex` | SELECT |
| `bookings` | SELECT, INSERT, UPDATE |
| `booking_events` | SELECT, INSERT |
| `loyalty_members` | SELECT, INSERT, UPDATE |
| `loyalty_rewards` | SELECT, INSERT, UPDATE |
| `loyalty_redemptions` | SELECT, INSERT, UPDATE |
| `loyalty_transactions` | SELECT, INSERT |
| `loyalty_rules` | SELECT, UPDATE |
| `homepage_banners` | SELECT, INSERT, UPDATE |

No new runtime schema-wide DDL, global privileges or table DELETE grant is proposed. Existing `media_assets` permissions must be confirmed for the banner/media workflow. This is a plan, not an applied grant inventory.

## Prepared command sequence after prerequisites and separate approval

The launcher is `backend/scripts/apply-production-migration-010.ps1` and is compatible with Windows PowerShell 5.1. It prompts for the restricted migration password locally and never puts it on a command line. It uses direct mysql2 connection parameters, IPv4-first DNS, bounded retry only before authentication, certificate-verified TLS, no default schema until the authenticated account is checked, a pinned production account prefix, and a full comparison against the supplied checksum-verified backup. It refuses root and the recovery-cluster prefix. No cloud command below has been executed.

```powershell
cd 'D:\G K paints'
$backup = 'D:\TiDB_Backups_2026_12_20\gk_traders_paints-readonly-admin-20261220-213044'
$manifest = '0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
$migrationUser = '<approved restricted production migration username>'
.\backend\scripts\apply-production-migration-010.ps1 -PreflightOnly -MigrationUser $migrationUser -BackupDirectory $backup -BackupManifestSha256 $manifest
```

Immediately before any approved DDL, pause application writes, capture and verify a fresh protected production backup or confirmed provider recovery point, update `$backup` and `$manifest`, and rerun the read-only preflight. The backup must still match every current record and definition. Record the provider recovery point or restored logical-backup destination. After explicit owner approval naming the production instance, schema, checksum and maintenance window, the operator may use `-ExecuteApproved -RecoveryPoint '<verified recovery point identifier>'` with the same reviewed arguments. The launcher requires a typed local confirmation. There is no approval to run it now.

The execution command archives only the two verified legacy tables, runs the pinned 12 source statements once, records the checksum, and immediately compares the original records, nine feature tables, declared indexes/FKs/CHECKs, media column, marker and orphan count. Any error after a DDL attempt reports that writes may have occurred and stops without retry. A read-only `-VerifyOnly` mode uses the same identity and backup guards to recheck postconditions without executing the migration.

## Recovery and release order

On partial DDL or an integrity failure, keep writes paused, preserve the exact completed-statement inventory and service logs, and do not drop tables or mark the migration complete. Restore the verified backup to a **new** isolated TiDB destination; compare original records and schema, recreate approved least-privilege accounts separately, then plan an approved application cutover. Never overwrite the original production instance as a rehearsal. After successful migration and runtime-grant verification, check genuine API readiness, owner login, bookings, loyalty, banners, products, inventory and media persistence before public deployment.

Render and Vercel automatic Git deployment are disabled in `render.yaml` and `frontend/vercel.json`. The Render Blueprint now keeps the repository root available to the service, because its npm workspace depends on `shared/` and `database/migrations/`; it builds and starts the backend workspace from the repository root. Render needs the private restricted TiDB runtime values, exact approved `FRONTEND_URL`, a host-generated JWT secret, TLS and a real HTTPS backend origin. Vercel needs that backend origin as `VITE_API_ORIGIN` and the approved public site as `VITE_PUBLIC_SITE_URL`; its project must include source files outside the frontend root so Vite can read the shared workspace. The local one-time owner CLI is prepared for username `gk_owner` and display name `GK`; production has zero users in the protected backup. Owner creation requires separate approval and a privately entered new password. Do not import local sessions or credentials.

| Host | Required configuration before manual deployment |
|---|---|
| Render | `NODE_ENV=production`, Render-assigned `PORT`, exact HTTPS `FRONTEND_URL`, pinned production `DB_HOST`, `DB_PORT=4000`, `DB_NAME=gk_traders_paints`, restricted production `DB_USER` ending `.gk_app`, private `DB_PASSWORD`, `DB_TLS=true`, host-generated `JWT_SECRET` of at least 43 characters. Use `DB_TLS_CA` only for an independently verified custom chain. |
| Vercel | `VITE_API_ORIGIN` set to the actual HTTPS Render origin and `VITE_PUBLIC_SITE_URL` set to the approved public site origin. These build-time values are public; never put a database or JWT secret in a `VITE_` variable. |

The API already stores uploaded media in TiDB chunks rather than relying on Render's ephemeral filesystem. The local production-mode smoke returned health/readiness HTTP 200 through the restricted TiDB runtime identity; actual Render/Vercel availability, CORS, sessions, media and owner login remain unverified until approved deployment. Leave unused paid API keys unset.

## Hosting plan gate

The checked-in Render Blueprint still says `plan: free` to avoid creating a cost. Render's current docs explicitly say Free web services are not for production, sleep after 15 idle minutes (cold start about one minute), have ephemeral filesystems, and may be suspended when resource allowances are exceeded. This app's media is stored in TiDB, but the sleep/suspension and availability limits still make Free unsuitable for the public business site. Vercel's Hobby terms permit personal or non-commercial use only, so the business website cannot be released on Hobby. A commercially eligible Vercel plan and production-suitable Render compute plan (or alternate hosts) require owner selection and any resulting cost approval. No plan was changed and no service was created. [Render Free limits](https://render.com/docs/free), [Vercel terms](https://vercel.com/legal/terms).

## Remaining gates

The fresh full unit suite passed 250/250. The fresh complete Playwright suite passed 151/151 using fixtures; the local API logged database `ECONNREFUSED`, so these browser results do not establish database persistence. ESLint, production build, dependency audit (zero reported vulnerabilities), and the launcher PowerShell 5.1 self-test passed. The latest isolated TiDB integration run failed due to `ETIMEDOUT`/`ECONNRESET` (8 passed, 7 skipped, four failed suites). The protected test profile and TLS/account/schema guards are valid; DNS resolves but the TiDB gateway intermittently accepts TCP without completing MySQL/TLS greeting, and the failures include both connection timeout and reset. No authentication failure was observed in that run. The 7 skipped entries were not named in the saved summary; source has separate guarded owner/workflow profiles, so they remain unverified rather than passed. Earlier 32/32 is historical. A stable fresh integration run, temporary migration-account authorization/creation, fresh near-cutover recovery point, reviewed source commit, owner provisioning approval, commercially eligible hosting plans, hosting secrets/origins, and separate migration/deployment approvals remain outstanding. Production Migration 010 and public deployment are **NO-GO** until these are resolved.

## Production migration account plan â€” prepared only

Before live preflight, under separate explicit authorization, an administrator would check that `2suzMtMcdCXCuYG.gk_mig_release010` does not already exist, generate its password locally, and apply only this scoped grant plan. Do not paste the password in chat or save it in source. Do not run these statements under this phase's authorization:

```sql
CREATE USER '2suzMtMcdCXCuYG.gk_mig_release010'@'%' IDENTIFIED BY '<generate privately at execution time>';
GRANT SELECT, INSERT, CREATE, ALTER, INDEX, REFERENCES
  ON `gk_traders_paints`.* TO '2suzMtMcdCXCuYG.gk_mig_release010'@'%';
GRANT DROP ON `gk_traders_paints`.`bookings`
  TO '2suzMtMcdCXCuYG.gk_mig_release010'@'%';
GRANT DROP ON `gk_traders_paints`.`loyalty_transactions`
  TO '2suzMtMcdCXCuYG.gk_mig_release010'@'%';
```

The exact username must be checked for collision before use. The launcher accepts no global privileges, no `GRANT OPTION`, and table-scoped DROP on only the two approved legacy names. After migration verification, revoke/drop this temporary identity only under separate cleanup authorization. The application runtime principal remains distinct.

No production account, grant, schema or record has been changed. This is preparation, not an instruction to execute now.

## Near-cutover backup preparation — 21 December 2026

The production backup PowerShell launcher now supports `-SelfTest`; this checks the JavaScript exporter and path guard only, with no prompt, cloud access, or filesystem creation. It passed on Windows PowerShell 5.1. The prepared output root is `D:\TiDB_Backups_2026_12_21`, with a unique timestamped child directory per run. The actual near-cutover export must be performed during the approved cutover window using the private masked prompt. Verify the pinned production instance ID, manifest digest, all data-file digests, table inventory, counts, and recovery readability before migration. Never overwrite the protected December 20 backup.

Latest isolated integration result supplied by the owner: 32/32 passed, 5/5 files, 0 skipped, 132.72 seconds. Production Migration 010 remains unexecuted and requires separate approval.

## Prepared final operator commands — no commands below have been run against production

First, at the approved cutover window, make a fresh protected read-only backup. The script prompts for the existing production administrator password privately and writes to a new timestamped folder; it will not overwrite prior backups.

```powershell
Set-Location 'D:\G K paints'
.\backend\scripts\create-tidb-production-admin-backup.ps1
```

After that run, review the sanitized output and use the exact returned directory and manifest SHA-256. Verify recovery readability before proceeding. The prepared restricted migration account is `2suzMtMcdCXCuYG.gk_mig_release010` (check for collision first). Its grant SQL is above: schema-scoped `SELECT, INSERT, CREATE, ALTER, INDEX, REFERENCES`, plus table-scoped `DROP` on `bookings` and `loyalty_transactions` only. It has no global privilege or `GRANT OPTION`. Account creation and grants each require separate explicit approval; the password must be generated privately.

```powershell
$backup = '<new verified timestamped backup directory>'
$manifest = '<new verified manifest SHA-256>'
$migrationUser = '2suzMtMcdCXCuYG.gk_mig_release010'
.\backend\scripts\apply-production-migration-010.ps1 -PreflightOnly -MigrationUser $migrationUser -BackupDirectory $backup -BackupManifestSha256 $manifest
```

Only after a separate approval naming production instance `10442833085657937003`, schema `gk_traders_paints`, checksum `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`, backup/recovery point, and maintenance window:

```powershell
.\backend\scripts\apply-production-migration-010.ps1 -ExecuteApproved -MigrationUser $migrationUser -BackupDirectory $backup -BackupManifestSha256 $manifest -RecoveryPoint '<verified provider recovery point ID>'
```

Before removing temporary migration privileges, verify using the same restricted account and backup evidence:

```powershell
.\backend\scripts\apply-production-migration-010.ps1 -VerifyOnly -MigrationUser $migrationUser -BackupDirectory $backup -BackupManifestSha256 $manifest
```

The verifier checks preserved source records, all nine feature tables, marker/checksum, indexes, foreign keys, CHECK enforcement, media purpose, and orphan count. Temporary migration account cleanup is a separate approved step. Do not retry after a DDL error; stop and use the verified recovery point.

For first-owner provisioning after the backend has been deployed and the production database is ready, use the protected local runtime-profile launcher:

```powershell
.\backend\scripts\cloud-owner.ps1
```

The operator enters display name `GK`, username `gk_owner`, confirms `TIDB CREATE FIRST OWNER gk_owner`, then enters and confirms the password at hidden prompts. It rejects an existing owner/super-admin and preserves other admin accounts. This command has not been run and requires separate owner approval.
