# TiDB Cloud recovery instance verification

**State:** corrected verifier prepared and locally tested; no connection or cloud query has been run by this report's author. No recovery password was available in this workspace.

## Recovery target and safeguards

The separate launcher at `backend/scripts/verify-tidb-recovery.ps1` is pinned to instance `gk-restore-test-20261220`, instance ID `10099920756668646761`, endpoint `gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000`, and account `2ruqCp8ub6sfqC2.root`. It explicitly rejects the production account `2suzMtMcdCXCuYG.root`. Windows PowerShell 5.1 prompts for the recovery password as a `SecureString` and transfers it to a child Node process through a short-lived process environment. The Node code uses mysql2 host/user/password fields directly, does not set a database, requires TLS 1.2+, verifies the server certificate and hostname, checks `CURRENT_USER()` and TiDB version, and records the production schema name as ordinary restored content. The supplied instance-ID mapping is pinned to the verified Connect endpoint and cluster-prefixed authenticated root identity; TiDB SQL identity results do not independently expose the Cloud instance ID. The diagnostic only issues SELECT and SHOW statements. It creates a new sanitized inventory evidence file and stops if that evidence file already exists.

The launcher self-test passed under Windows PowerShell 5.1 and did not connect to TiDB. Four identity tests passed, covering the restored production schema name, rejection of the production username, host mismatch, and missing authentication/TLS evidence. ESLint passed. The private recovery password has not been requested or logged in this session.

## What the verifier reports

### Superseding operator inventory and candidate fix — 20 December 2026

The operator supplied a successful sanitized inventory. It verified recovery instance `gk-restore-test-20261220` / ID `10099920756668646761`, certificate-checked TLS, production identity rejection, account inventory availability and zero writes. The restored schemas are `gk_traders_paints` and `gk_test_tidb_20261219` (plus system schemas). Both G.K. schemas have the same 44 table names, 204 index entries and 46 foreign keys.

The first candidate selector expected 36 tables because that count described the earlier logical backup, while the restored TiDB schema includes eight additional application tables. It returned no candidates. The selector now requires the exact 44-name post-009 baseline and the core product, brand, category, user, migration and settings tables. It identifies `gk_traders_paints` and does not classify the historical test schema as the production-schema candidate. Regression tests cover this case, wrong schema sets, wrong recovery host, production root identity, and missing TLS/authentication evidence.

### Authoritative backup-time row-count comparison and stop decision

The protected `verification.json` beside the approved logical backup was read locally. Its SHA-256 metadata matches the documented dump (`b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`), file size is 64,068 bytes, and it contains per-table row counts for 36 tables. Compared with restored `gk_traders_paints`, all 36 table names are present, but **11 counts differ**:

| Table | Backup-time rows | Restored snapshot rows |
|---|---:|---:|
| `admin_role_permissions` | 95 | 100 |
| `admin_sessions` | 11 | 0 |
| `audit_logs` | 16 | 0 |
| `blog_categories` | 6 | 0 |
| `business_settings` | 20 | 0 |
| `colour_collections` | 1 | 0 |
| `colour_collection_items` | 12 | 0 |
| `colour_palettes` | 1 | 0 |
| `colours` | 12 | 0 |
| `palette_colours` | 12 | 0 |
| `users` | 2 | 0 |

The named cloud snapshot is dated 19 December 2026 at 18:00:30 UTC, while the logical backup was captured on 20 December 2026. These sources are not the same point in time. The snapshot restoration can therefore predate those later records; however, row-count differences do not prove that timing is the sole cause. No per-row checksum or point-in-time manifest for the cloud snapshot is available. The 13 count differences reported between the two recovered schemas also remain individually attributable only to their inventory values; they do not explain the 11 backup-time mismatches.

**Migration 010 is blocked on the recovery schema.** Applying DDL now would alter a restored schema while material differences from the later authoritative backup remain unexplained. No migration or other cloud write was performed. Obtain the correct 20 December snapshot/backup for this recovery instance or establish an owner-approved reconciliation of the 11 tables before rehearsal. Preserve the present recovery instance as evidence until that comparison is complete.

### Reconciliation investigation — 20 December 2026

The local protected logical backup manifest reports capture time `2026-12-20T11:34:12.215Z`, 36 tables, `rowCountsMatchedAcrossCapture: true`, and the same file size/SHA-256 recorded above. The provider snapshot restored into the recovery instance is dated `2026-12-19T18:00:30Z`, 17 hours 33 minutes 42 seconds earlier. This proves the two evidence points differ in time. It does not prove that every row-count difference was caused by post-snapshot writes.

The comparison against the 36 backup tables found all names present but 11 row counts differ. In addition to the earlier table, exact mismatches are: `admin_role_permissions` 95→100, `admin_sessions` 11→0, `audit_logs` 16→0, `blog_categories` 6→0, `business_settings` 20→0, `colour_collections` 1→0, `colour_collection_items` 12→0, `colour_palettes` 1→0, `colours` 12→0, `palette_colours` 12→0, and `users` 2→0. These include probable configuration and account records as well as sessions and audit history. Preserve them as material differences until the owner determines the intended recovery point. No row values were queried for this comparison.

The protected logical dump is still locally available and checksum-verifies to `b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`; its verification manifest says the row counts matched before/after its single-transaction export. It is the latest reliable production data point currently evidenced in the workspace (20 December 11:34 UTC), while the active recovery instance reflects the older 19 December snapshot. Migration marker tables in the recovered production-named schema contain 007, 008 and 009 entries. No later backup-time activity log or per-record checksum evidence is available locally. The manifest captures row counts and CREATE metadata but is not a database activity log.

The 11 definition hash differences were measured against `gk_test_tidb_20261219`, not against the production logical dump. Therefore they cannot be called schema loss. That historical test schema also has 44 tables and identical table-name, index-entry and foreign-key totals, with 33 identical definition hashes and 31 identical counts. To resolve structural differences, compare TiDB `SHOW CREATE TABLE` for the recovery schema with the corresponding `CREATE TABLE` statements in the protected logical dump, accounting for known MariaDB→TiDB canonicalization. The protected dump remains outside Git; do not paste its statements or data into chat.

The account/grant inventory is available in the sanitized recovery evidence and shows several cluster accounts, including highly privileged cloud/root identities. This confirms inventory access but does not prove password validity or that permissions are safe for application runtime. No account or grant was changed. The root identity matched the recovery-specific username and endpoint; the production account identity was explicitly rejected. The recovery provider snapshot is the only provider-level restore point confirmed at this time. Its monthly spend limit remains the owner-reported $0; no billing setting was changed.

**Fresh-backup finding:** the later logical backup is newer and checksum-verified, but the 19 December recovery instance was not restored from it. No current post-snapshot production export was created during this read-only investigation. The next safe comparison is an isolated restore of this already verified SQL dump into a *separate* empty schema/instance, followed by schema and row-count comparison. Do not import it over `gk_traders_paints` or overwrite the existing recovery instance. This report does not claim that the older snapshot preserves the 20 December backup's data.

**Decision:** NO-GO for Migration 010 on the recovered production-named schema until the owner chooses which recovery point is authoritative and the 11 discrepancies are reconciled. The conditional migration approval remains conditional and has not been exercised. No production, recovery or local MariaDB writes occurred during this investigation.

### Fresh read-only backup attempt — 20 December 2026

The existing DPAPI-protected restricted production `.gk_app` profile successfully connected to the production instance with certificate-verified TLS and read a consistent snapshot. That principal could see only 37 base tables. A private backup was created outside Git at `D:\TiDB_Backups_2026_12_20\gk_traders_paints-readonly-20261220-212615`, with 37 table data files, definitions, per-table row counts/data SHA-256, and a manifest SHA-256 `e269148271c3eee65e852e07b1a58ecb43b54ee806846f1f2140a91a6f76129f`. All 37 file hashes and byte counts verified; the directory ACL contains only the current Windows operator and SYSTEM. No database writes occurred. This is explicitly **partial** and cannot replace a complete production backup because 7 application tables are not visible to the runtime account. Preserve it; do not delete or present it as complete.

A separate PowerShell 5.1 launcher, `backend/scripts/create-tidb-production-admin-backup.ps1`, is prepared to request the existing production root password in a masked prompt. It pins the production cluster-prefixed root identity and instance ID, uses direct mysql2 TLS parameters, exports a consistent snapshot including definitions/data/row hashes and grants, writes under a new ACL-restricted external folder, and verifies every file against its manifest. It has passed Node syntax, PowerShell parser and ESLint checks but has not been run. It will stop unless at least 44 base tables are visible. No password was reset or exposed.

### Complete protected export and rehearsal package — 20 December 2026

The follow-up production administrator export completed over certificate-verified TLS on production instance ID `10442833085657937003`. It contains 44 table definitions and 44 row-data files, 126 rows total, consistent-snapshot flag true, row SHA-256 values, CREATE TABLE SHA-256 values, a sanitized grant inventory, and the 8.5.3 TiDB server version. The 44 data files total 10,844 bytes. The manifest is separately hashed as `0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d`. A fresh local verification matched that manifest and all 44 file size/hash entries. The folder is outside the repository and ACL-limited to the operator and SYSTEM. The earlier 37-table export remains preserved as explicitly partial.

The 44-table export is a complete application-schema logical snapshot based on the production administrator's visible schema. It includes `SHOW CREATE TABLE` text, so indexes, constraints and definitions are retained; the row files retain serialized column values and data checksums; the manifest retains row counts and visible migration tracking records. It is a project-specific JSONL restore bundle, not a native TiDB backup image. Validate restoration using the companion guarded importer and per-table post-restore checks. The bundle includes sensitive user/customer/business records and must remain private.

The new restore launcher has passed manifest/hash verification and a no-write dry run. It targets only recovery instance ID `10099920756668646761` and the new schema `gk_restore_rehearsal_20261220`; it refuses existing schema names and runs in dry-run mode unless `--execute-approved` is supplied. **Import has not run.** Explicit owner approval for creating that schema and importing 126 records is pending. The approved $0 spending cap is not changed. Existing recovery schemas are untouched.

### Partial restore failure investigation — 20 December 2026

The operator reports that the approved import returned `ER_NO_REFERENCED_ROW_2`, with `cloudWrites:1` and `partialSchemaMayExist:true`. Therefore `gk_restore_rehearsal_20261220` must be treated as existing and partial. It must not be rerun, dropped, cleared or overwritten until a read-only inventory is reviewed. The original runner reported only the error code and did not include its table/phase, so the exact failed statement and constraint cannot be recovered from that output alone.

Code inspection identifies a confirmed ordering defect: table DDL is created in topological foreign-key dependency order, but records were inserted in alphabetical manifest order. For example, `admin_role_permissions` rows can be inserted before referenced `roles` rows even though the table graph correctly puts `roles` first. This is an import-order defect, distinct from missing parent data. The backup contains both tables, but this alone does not prove every referenced parent key exists. The revised importer uses the same dependency order for table data and emits sanitized phase/table/SQLSTATE/errno fields on failure. A read-only recovery-schema inspection launcher reports per-table row counts/index entries and evaluates every imported FK for orphaned child rows without selecting customer values.

Self-referencing `users` is present in the graph. Cross-table ordering alone does not handle a child user that references a later user in the same table. The importer must verify the backup's self-reference graph and insert parent rows before children; it must stop if a cycle exists. No `foreign_key_checks` session/global override is introduced. The partial recovery schema inspection and backup FK-parent coverage remain pending private password entry. No cleanup or resume import was performed after the reported failure.

Read-only comparison of the two recovered schemas finds identical table-name sets, 33/44 equal `SHOW CREATE TABLE` hashes, 31/44 equal row counts, and equal aggregate index/FK counts. The 11 definition-hash differences are in `audit_logs`, `blog_posts`, `enquiries`, `inventory_adjustments`, `media_asset_links`, `media_assets`, `product_documents`, `product_images`, `product_variants`, `products`, and `users`. This comparison does not establish which side is correct. It may reflect later application changes or different test history; inspect the protected backup-time per-table manifest and DDL evidence before claiming preservation. The new recovery inventory records the restored production schema's aggregate row counts but does not contain source backup-time counts. Exact backup-time row-count comparison is therefore still pending.

Both schema summaries show migration markers for 007, 008 and 009. Those markers should be validated against the local migration files and the intended post-009 snapshot baseline. No 010 marker is reported. Index and foreign-key totals match between the two schemas, but exact per-table constraint/index parity with the approved baseline remains a required comparison, especially for the 11 differing definitions.

Accounts and grants were visible to the privileged recovery identity and are recorded only in sanitized evidence. Before using any recovered account operationally, review host restrictions and schema scope from that evidence. Account inventory availability does not prove the original production grants are appropriate on the restore instance.

After successful authentication, it lists user schemas and summarizes each schema's base tables, per-table row counts, column metadata, index entries, foreign keys, constraint types, table-definition SHA-256 values and visible 007/008/009/010 migration markers. It attempts a read-only `mysql.user` and `SHOW GRANTS` inventory; if TiDB denies access, it records that inventory as unavailable rather than broadening permissions. Account hashes are never queried or emitted.

The probable application schema must be identified from the facts together: approximately 36 original application tables, expected `products`, `brands`, `categories`, `users` and settings tables, the known 007/008/009 marker checksums if present, and row counts compatible with the saved pre-migration evidence. The Connect panel's default `gk_test_tidb_20261219` is treated as just another schema and is not presumed to be production. Instance identity is checked before schema enumeration using the pinned host, port, authenticated cluster-prefixed account, TiDB version, and verified TLS; the same production schema name is expected after snapshot restoration.

## Backup-time evidence and its limit

The documented logical backup is `gk_traders_paints.sql`, 64,068 bytes, SHA-256 `b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a`, containing 36 InnoDB application tables. Its original verification metadata has per-table counts and grants visible to the restricted runtime account. The cloud snapshot named by the owner is `2026-12-19 18:00:30 UTC`.

No cloud-snapshot manifest or schema-specific backup-time row-count evidence for the new recovery instance is available in the workspace. The launcher therefore records current aggregate metadata but deliberately does not claim exact snapshot equality. Compare the discovered candidate's table names/counts with the protected logical backup's `verification.json` (kept outside the repository). Account for writes made after the snapshot timestamp. For exact recovery assurance, restore to this new instance from the named snapshot and a matching backup-time inventory must be established; a current schema alone cannot prove the cloud snapshot's contents.

## Isolated Migration 010 rehearsal checkpoint

Do not run migration SQL during recovery verification. First confirm the candidate schema is the restored application schema and the existing test schema remains distinct. Then create a separate empty schema on this recovery instance only after separate authorization; use a migration account scoped to that schema and preserve the restored schema unchanged. Build its baseline from `database/tidb-schema.sql`, confirm 007/008/009 markers, capture table definitions and aggregate counts, and run the existing guarded TiDB variant `database/tidb-migrations/010_booking_loyalty_banners.sql`. Verify 9 tables, 8 indexes, 13 foreign keys, 7 CHECK definitions and enforcement, media-purpose compatibility, checksum tracking and repeat execution. Run API-backed booking, loyalty, banner and media tests there. The prior `gk_test_tidb_20261220` rehearsal passed 32/32; that does not substitute for a rehearsal on the recovery instance if it is a separate TiDB instance.

The `$0` monthly limit is recorded from the operator-provided control-panel status. This verifier never changes billing settings. Before any schema or account creation, confirm TiDB permits the requested operation at the current spending cap and stop if the console requires a paid-plan or limit change.

## Operator command

```powershell
Set-Location 'D:\G K paints'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\backend\scripts\verify-tidb-recovery.ps1
```

Enter the password only at the masked prompt. Share only the sanitized JSON result, especially the schema list, candidate summary, marker checksums and whether account/grant inventory was permitted. Do not share customer rows, credentials, hashes or connection strings.

## Production Migration 010 approval gate

The recovery account inventory does not authorize a production migration. Prepare the execution checkpoint from [the production Migration 010 approval dossier](TIDB_PRODUCTION_MIGRATION_APPROVAL.md): independently verify production backup/restore, run privileged read-only schema and grant inventory on the original production instance, obtain explicit owner approval naming the exact instance/schema/checksum and grant scope, then apply only the production migration. The recovered instance remains a test/recovery target. No production service URL or migration result is implied here.

### Empty-schema resume importer checkpoint — 20 December 2026

`backend/scripts/resume-tidb-rehearsal.js` is the dedicated resume path. It pins the recovery host/root/schema and production backup manifest checksum, verifies all 44 backup data-file and definition hashes, rejects any target with a table set other than the manifest or any nonempty table, requires `@@foreign_key_checks=1`, rejects cross-schema FKs, checks TiDB TLS identity, and performs all record inserts plus count/checksum/FK verification in one transaction before commit. It uses a dependency-ordered table/record planner and BigNumber strings. Errors are sanitized to phase/table/SQLSTATE/errno. Its PowerShell 5.1 entry point is `backend/scripts/resume-tidb-rehearsal.ps1 -ResumeEmptySchema -ExecuteApproved`.

The locally available latest partial-schema inspection output was not saved as a file in the workspace, so an exact offline count of definition matches cannot be reported. The resume importer performs the exact all-44 definition comparison before starting the transaction and aborts without data writes if any structural mismatch exists (with AUTO_INCREMENT counters normalized only). It also refuses a nonempty table. The restore-order tests passed 4/4, covering alphabetic child-before-parent, missing parents, unique-key (`roles.role_key`) references, self-reference ordering and cycle rejection. The pinned backup preflight passed for 44 tables/126 rows with zero cloud writes. ESLint and PowerShell syntax checks passed. A live rollback/import test has not run; the data import itself remains unapproved. Do not infer a structural match count from the user's summary alone.

### Data restoration completion update — 20 December 2026

The operator reports a successful data-only restoration into `gk_restore_rehearsal_20261220` on recovery instance `10099920756668646761`: 44/44 tables, 126/126 records, every per-table data checksum matched, 46 foreign keys, FK enforcement enabled, and the transaction committed. This supersedes the earlier historical statement that import was pending. The production TiDB instance and local MariaDB were not targets.

An independent read-only verifier is now available as `backend/scripts/verify-tidb-restored-rehearsal.ps1`. It checks the protected manifest and data-file hashes, compares every restored table and row, verifies definitions/index/constraint metadata, checks all 46 foreign keys for orphan rows, and compares existing recovery schemas with the captured read-only inventory. It requires a private masked root-password prompt. Its independent post-commit result has not yet been captured in this workspace; do not describe that independent check as passed until its sanitized JSON result is recorded.

The TiDB-compatible Migration 010 source is `database/tidb-migrations/010_booking_loyalty_banners.sql`; its verified SHA-256 is `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`. A target-pinned recovery rehearsal launcher has been prepared. Its read-only preflight checks migration prerequisites and legacy-table archive collisions. `-ExecuteApproved` remains gated on separate explicit approval for this exact recovery schema and checksum. No Migration 010 DDL was executed in this update.
# Final validation continuation — 20 December 2026

Migration 010 was reported as successfully executed by the operator on the isolated recovery schema `gk_restore_rehearsal_20261220`; it was not re-executed in this continuation. The final independent post-migration verifier is prepared at `backend/scripts/verify-migration010-rehearsal.ps1` and is strictly read-only. It checks the protected 44-table/126-record backup (manifest SHA-256 `0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d`), the two approved legacy archive mappings, migration marker/source checksum, feature schema, all visible FK relationships and orphan rows, and other recovery schema metadata. Independent post-commit root verification remains pending private masked authentication; no claim of fresh 126-record post-migration verification is made here.

Latest verification also found the production runtime account can see 37 of 44 tables. Against the protected consistent backup captured at `2026-12-20T10:30:45.677Z`, all 44 backup file hashes passed; 37 visible tables were compared. Six visible tables (`brands`, `categories`, `phase12_schema_reconciliations`, `phase13_admin_migrations`, `roles`, `schema_migrations`) had record-checksum differences while row counts and normalized definitions matched. Seven tables are not visible to the restricted runtime account. These are observed differences/visibility limits, not proof of loss or corruption. No values were exported to evidence and no production writes occurred. Details are in `screenshots/deployment-preparation/tidb-production-backup-drift-20261220174952736.json`.

Fresh local validation: 32/32 isolated TiDB integration tests, 234/234 unit tests, 151/151 Playwright tests, ESLint, production build, dependency audit (0 vulnerabilities), and TiDB-backed production smoke passed. The smoke returned liveness 200/readiness 200 and zero browser page errors. These do not replace the pending read-only post-migration verifier.

No production migration, account/grant change, push, or public deployment occurred.


## Comprehensive read-only result and CHECK normalization — 21 December 2026

The independent master report `screenshots/recovery-verification/migration010-master-20261220193336288.json` passed 60/61 checks and verified all 44 original tables and all 126 original records. It found zero orphan rows across 59 foreign keys. The sole failure was a comparison of the new `bookings` CHECK expression. Read-only isolated TiDB metadata confirmed that TiDB rendered `MOD(duration_minutes,30)` as `duration_minutes % 30` and generated a CHECK name; the earlier migration rehearsal confirmed enforcement. A narrow normalizer and a negative divisor regression test were added. A final private read-only rerun is pending. No migration or restore was repeated.

## Final independent recovery result — 21 December 2026

The corrected master run completed successfully. Evidence: `screenshots/recovery-verification/migration010-master-20261220193852911.json`. **61/61 checks passed, 0 failed.** All 44 protected original tables and 126 original records matched after the approved legacy archive mapping and legitimate 010 marker addition. The Migration 010 feature-table, named-index, foreign-key and CHECK comparisons passed. The marker checksum matched. Read-only idempotency review passed; no DDL rerun was attempted. All 59 present foreign keys were checked for orphan rows: **0 orphans, 0 cross-schema references**. Other recovery schema baselines matched the available table/row/DDL evidence; their record-level contents lack an authoritative baseline. This report contains no customer values and records cloud writes as zero.

The prior 60/61 report is retained unchanged as evidence of the TiDB CHECK rendering defect. `MOD(duration_minutes,30)` and `duration_minutes % 30` were proved equivalent using the isolated TiDB test schema. Narrow normalization fixed that comparison and a changed divisor still fails the regression test.

## Recovery and production comparison closed - 21 December 2026

The separate privileged production read-only inventory now matches the same protected logical backup across all 44 table definitions and record sets, with zero discrepancies and zero cloud writes. Evidence: `screenshots/deployment-preparation/tidb-production-admin-inventory-20261220194704177.json`. This resolves the earlier six restricted-account checksum alarms and seven table-visibility gaps; the corrected restricted comparison also matched all 37 visible tables. The recovery 61/61 result above remains the authoritative isolated post-migration result. Neither verification executed DDL or changed records. The protected backup manifest and all 44 data-file hashes were reverified. Production Migration 010 is still pending separate approval and the remaining release gates in `PRODUCTION_MIGRATION_010_RUNBOOK.md`.
