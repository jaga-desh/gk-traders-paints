# TiDB Cloud production Migration 010: approval dossier

**Prepared:** 20 December 2026. **Decision:** NO-GO for production DDL until the checks below are complete and the owner separately approves execution. This document does not authorize a database change.

## Verified isolated result

The approved `gk_test_tidb_20261220` schema has the TiDB-specific 010 migration marker (`636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`). Its nine feature tables, eight named indexes, 13 foreign keys and seven CHECK definitions were verified. An invalid row was rejected by a CHECK constraint. A repeat runner completed with no new writes. The full isolated database integration suite passed 32/32, including 11 first-owner tests and database-backed booking, loyalty, banner and media API tests. See [the rehearsal report](TIDB_MIGRATION_010_REHEARSAL_REPORT.md).

The production application account's earlier read-only inventory saw 37 tables and the 007, 008 and 009 markers, but that account has table-scoped visibility. A privileged, read-only production inventory must confirm the full table set, legacy-name tables, columns, indexes, constraints, markers and row counts immediately before DDL. The production schema has not received 010.

## Exact proposed change

Run only `database/tidb-migrations/010_booking_loyalty_banners.sql` after checking its SHA-256 against the value above. It adds nullable `media_assets.media_purpose`, nine feature tables, two required singleton defaults and a 010 checksum marker. It preserves the existing media enum. The guarded isolated runner may archive incompatible legacy-name `bookings` and `loyalty_transactions` tables as `_legacy_pre010`; production preflight must determine whether either name exists and whether records depend on it. No blind rename is approved.

The prepared minimum grant set is schema-scoped `SELECT`, `INSERT`, `CREATE`, `ALTER`, `INDEX` and `REFERENCES`, plus table-scoped `DROP` on only the two verified legacy tables `bookings` and `loyalty_transactions`. TiDB documents `ALTER` and `DROP` on the source, then `CREATE` and `INSERT` on the destination, for a table rename; the schema-scoped grants cover the latter two. Do not grant database-wide `DROP`, global privileges or `GRANT OPTION`. The production runtime identity currently has per-table grants; new table permissions require a separately reviewed, minimum-privilege grant list after the schema exists. Do not assume the isolated test grants are appropriate for runtime. [TiDB privilege requirements](https://docs.pingcap.com/tidbcloud/privilege-management/)

## Recovery gate

Before a maintenance window, an authorized operator must confirm the actual TiDB Cloud plan, available backup mechanism, latest completed production recovery point, timestamp, scope and a restore destination. The existing isolated migration test did **not** restore a TiDB Cloud backup. Prefer a provider-supported restore to a **new** instance, then verify schema and representative row counts and the application's read-only connectivity. Never restore over the production instance during a rehearsal. TiDB Cloud documents plan-dependent snapshot and point-in-time restore; Starter does not support point-in-time restore, and restored Starter/Essential instances do not carry over users and grants. Record a separate credential/grant recreation procedure for the restore target. [TiDB Cloud backup and restore](https://docs.pingcap.com/tidbcloud/backup-and-restore-serverless/).

If a verified recovery point or a feasible restore route is unavailable, the decision remains NO-GO. TiDB DDL is not an all-or-nothing application transaction. Removing new tables is not a safe substitute for restoring an earlier state after production writes begin.

## Controlled execution sequence, after separate approval

1. Announce a maintenance window and pause public/admin writes. Record the final production row-count and schema baseline without exporting customer data into the repository.
2. Verify the completed backup/recovery point and restore instructions, exact cluster/instance, `gk_traders_paints` schema, TLS certificate, migration account identity and checksum. Stop on any mismatch.
3. Run the guarded TiDB variant once with a production-specific reviewed operator script. Do **not** point the isolated `gk_test_tidb_20261220` script at production or weaken its guard.
4. Verify the 010 marker, all nine table structures, indexes, 13 FKs, seven CHECK definitions and actual CHECK enforcement; compare original row counts and confirm archives if any. Record each DDL step because failure can be partial.
5. Apply only approved table-scoped runtime grants. Verify the runtime account can perform required reads/writes and cannot alter schema or access unrelated schemas. Remove temporary migration privileges after verification.
6. Start the API, require liveness and genuine readiness HTTP 200, then test booking, loyalty, banners, media, owner auth and all public feeds using approved test procedures. Resume writes only after acceptance.

**Downtime:** not measured for production. Isolated verification duration and network conditions do not establish a safe maintenance-window estimate. Reserve a window only after a provider restore test and a production-sized preflight; allow time for diagnosis and switching to the restore target.

## Stop and recovery

On identity/checksum/baseline mismatch, stop before DDL. On partial DDL, stop writes, preserve logs and schema evidence, and do not blindly rerun or mark the migration applied. Compare each statement's postcondition first. On unrecoverable schema or application failure, restore the verified recovery point to a new TiDB instance, reconstruct least-privilege accounts/grants there, verify data and connectivity, and switch application configuration through a separately approved recovery operation. The existing production instance and its evidence must remain preserved.

## Remaining approvals and blockers

### Recovery-instance rehearsal checkpoint â€” 20 December 2026

The restored `gk_traders_paints` schema has now been confirmed on the recovery instance by the pinned recovery identity. It contains the expected 44 table names. Its schema and `gk_test_tidb_20261219` have equal table names, 204 index entries and 46 foreign keys, but only 33/44 definition hashes and 31/44 row counts match. The test schema is not a backup authority. Protected backup-time per-table metadata is still required to explain the differences; exact data preservation is not claimed.

Before rehearsal, compare all 44 table names, the 11 differing table definitions and all row counts against the protected backup-time verification manifest. Validate 007/008/009 checksums against the approved baseline, confirm no 010 marker, record current DDL/index/FK/check definitions, and preserve this pre-migration inventory. Stop if table definitions or counts differ from authoritative backup evidence without a documented explanation. The candidate selector previously expected 36 tables and returned none; it now validates the 44-name post-009 baseline. Six identity/candidate regression tests and ESLint passed. No recovery schema writes occurred.

The proposed rehearsal target is the **recovery instance only**: ID `10099920756668646761`, host `gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000`, schema `gk_traders_paints`. This target includes restored production-named data and is not the original production cluster. A restore-instance backup/recovery point must be captured or confirmed before migration. Apply only the TiDB-compatible migration whose SHA-256 is `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`. This is a data-bearing recovery rehearsal, not an empty-schema test. Capture pre/post counts and preserve the existing data. Do not use the former runner while it is hard-coded to `gk_test_tidb_20261220`; prepare a recovery-target-specific guarded invocation after approval. Any rollback requires a verified recovery snapshot/restore plan because DDL is not transactional.

**Separate owner approval required before any writes:** authorize application of this exact TiDB Migration 010 checksum to `gk_traders_paints` on recovery instance ID `10099920756668646761`, after backup-time comparison and a verified recovery point. This approval will not cover the original production instance ID `10442833085657937003`.

**Current stop condition:** The protected 20 December logical-backup manifest was compared with the restored 19 December snapshot. Eleven of 36 table row counts differ (details in [the recovery report](TIDB_RECOVERY_VERIFICATION_REPORT.md)); all 36 table names exist. The date difference is a plausible explanation but not proof, and no per-row snapshot checksum is available. Therefore the approved Migration 010 rehearsal conditions are **not met**. Do not execute DDL until the owner supplies the matching backup-time snapshot evidence or accepts a documented reconciliation plan after reviewing exactly which records differ.

The latest proven production data point is the checksum-verified single-transaction SQL backup captured 20 December at 11:34 UTC (64,068 bytes, SHA-256 recorded above). The restored instance comes from the older 19 December 18:00 UTC snapshot. The later dump has not been imported into this recovery instance. A separate isolated restore/comparison is the next safe reconciliation step; it must not overwrite the current recovery schema. Activity logs proving when the 11 row-count changes occurred are unavailable. The 11 structural differences compared to the historical test schema are not a valid backup-schema comparison; compare recovery `SHOW CREATE TABLE` results to the protected dump's DDL instead, with TiDB/MariaDB normalization documented.

- Production backup/recovery setup and a verified restore rehearsal are pending.
- Production privileged schema/grant inventory and exact new runtime grants are pending.
- Isolated TiDB DDL rollback/restore rehearsal was not executed; repeatability and API persistence were verified instead.
- Production Migration 010, production first-owner provisioning, GitHub push, Render deployment and Vercel deployment each require separate owner approval. No production DDL or deployment has occurred.

## Final production migration checkpoint â€” 20 December 2026

**Recommendation: NO-GO pending remaining verification.** This packet is prepared for review and is not approval to execute production DDL.

### Current evidence

- Isolated Migration 010 execution is operator-reported against recovery instance `10099920756668646761` and schema `gk_restore_rehearsal_20261220`; no DDL was repeated in this final continuation.
- Fresh suites: 32/32 database integration, 234/234 unit and 151/151 Playwright. ESLint and build passed; production dependency audit: 0 vulnerabilities.
- Production-compatible local smoke through the protected restricted runtime identity: liveness 200, readiness 200, browser page errors 0.
- Read-only production identity was certificate-verified on instance `10442833085657937003`. Backup file integrity passed 44/44. Runtime account visibility is 37 tables; seven are not visible. Six visible tables (`brands`, `categories`, `phase12_schema_reconciliations`, `phase13_admin_migrations`, `roles`, `schema_migrations`) differ in record checksum from the protected backup, with row counts and normalized definitions unchanged. No record values were recorded. The backup is not an exact current-data baseline.
- Post-migration recovery verification is still pending private masked authentication. Do not approve production DDL until it confirms the 126 original records, migration marker/checksum, nine new tables, indexes, foreign keys, CHECK enforcement, and zero orphans.

### Target and exact source

Proposed production target remains instance ID `10442833085657937003`, schema `gk_traders_paints`. Migration file `database/tidb-migrations/010_booking_loyalty_banners.sql`, expected SHA-256 `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`. Do not use recovery credentials or the recovery runner against production. The 20 December backup evidence must be superseded by an authorized, current privileged read-only schema/grant/data baseline and a provider-supported recovery point/restore route before execution.

### Stop gates

1. Complete independent recovery-schema read-only post-migration verification with private masked login.
2. Obtain a current production privileged, read-only inventory and reconcile the six record-checksum differences and seven visibility gaps.
3. Verify current production backup/recovery point and restore method, and approve maintenance window/rollback ownership.
4. Review the exact production-specific migration runner, checksum, DDL preconditions and least-privilege grant plan.
5. Obtain explicit separate owner approval naming the production instance ID, schema, checksum and execution window.

### Proposed execution/rollback sequence after approval

Pause writes, capture current preflight metadata, verify target/checksum/account/TLS, execute once with the approved migration principal, verify each DDL postcondition and marker, apply only reviewed runtime grants, verify readiness and database-backed workflows, then resume traffic. TiDB DDL may implicitly commit: do not rely on transaction rollback. On partial DDL, stop, retain evidence, and follow the provider-supported restore plan to a new recovery target. Do not blindly rerun.

### Public deployment preparation

After the production schema and first-owner gates: configure Render privately with the declared `render.yaml` variables, set the exact approved Vercel HTTPS origin as `FRONTEND_URL`, add only the restricted TiDB runtime secret and a host-generated JWT secret, then verify health/readiness and CORS before any deployment approval. Configure Vercel with the actual Render HTTPS API origin and approved public origin; keep automatic Git deployments disabled. Obtain and verify actual service URLs only after separately approved deployment. No hosting URLs are claimed here.

## Final read-only rehearsal checkpoint â€” 21 December 2026

The recovery master verifier has compared all 126 original records and 44 tables, with 60/61 checks passed. The only failed comparison was TiDB's equivalent `MOD` to percent CHECK rendering for `bookings`; this is fixed locally and pending one private read-only rerun. The production runtime account's earlier six checksum alarms were comparison artifacts caused by date decoding; a corrected restricted read-only comparison now matches 37/37 visible tables. Seven protected backup tables remain outside that account's grants and need privileged read-only inventory. Fresh local unit 244/244 and Playwright 151/151 pass, while the latest isolated database integration run had network timeouts (4 passed, 4 failed, 13 skipped). Production DDL remains NO-GO until these evidence gates and separate owner approval are satisfied.

## Verified recovery gate â€” 21 December 2026

The final independent, read-only recovery verifier passed **61/61** checks on instance ID `10099920756668646761`, schema `gk_restore_rehearsal_20261220`: 44 original tables, 126 original records, migration marker, all nine feature tables, checks/indexes/foreign keys, and zero orphan rows across 59 foreign keys. Evidence is `screenshots/recovery-verification/migration010-master-20261220193852911.json`. No DDL or data write was repeated. This satisfies the isolated post-migration integrity gate. Production Migration 010 remains separately approval-controlled; the latest isolated integration suite was affected by TiDB network timeouts, and the seven production tables outside runtime visibility still need privileged read-only inventory.

## Consolidated production checkpoint â€” 21 December 2026

The restored recovery rehearsal passed 61/61 independent read-only checks, including all 126 original records and zero orphans. The restricted production runtime identity matched all 37 tables visible to it against the protected backup after correcting date and row-order comparison. Seven production tables still require a masked privileged read-only inventory; the initial admin attempt timed out twice, and a revised single-connection verifier is prepared. The latest isolated TiDB integration attempt did not pass fully (21 passed, 3 skipped, 2 failed suites due to `ETIMEDOUT`); 245 unit and 151 Playwright tests passed, as did lint, build, dependency audit and local TiDB-backed smoke. No production DDL, password/grant change, GitHub push or deployment occurred. Recommendation remains NO-GO until these gaps and the exact owner release approval are resolved.

## Privileged production inventory completed - 21 December 2026

The separately authenticated production administrator inventory is now **matched**: 44/44 protected tables and record sets, zero discrepancies, certificate-verified TLS, and zero cloud writes. It confirms 204 index entries, 46 foreign-key columns, 125 table constraints, enabled FK/CHECK enforcement, and no production Migration 010 marker. Evidence: `screenshots/deployment-preparation/tidb-production-admin-inventory-20261220194704177.json`. The 20 December protected backup manifest (`0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d`) and all 44 file hashes were reverified locally. Production had no data or definition drift from that backup at the inventory time. The earlier six runtime checksum alarms and seven visibility gaps are resolved by the corrected comparator and this privileged inventory.

The prepared production-only launcher and recovery procedure are in [the runbook](PRODUCTION_MIGRATION_010_RUNBOOK.md). Its offline backup/source validation and PowerShell 5.1 self-test passed; the new production restricted migration account is not yet provisioned, so no cloud preflight or DDL was run through that launcher. It rejects root, the recovery account prefix, broad grants, mismatched backup data/definitions and disabled constraints. Production DDL remains **NO-GO**: the latest isolated integration run failed on TiDB connection resets/timeouts (8 passed, 7 skipped, four failed suites), a near-cutover recovery point and temporary account/grants still require approval, and the final source release plus deployment remain unapproved. Fresh local unit tests passed 250/250 and Playwright 151/151; ESLint, build and dependency audit passed. The Playwright tests used fixtures and the local API logged database connection refusals. Do not treat the prior 32/32 integration run as fresh.

## Final preparation update â€” 21 December 2026

The privileged production inventory later matched all 44 tables and records with zero discrepancies. The current isolated TiDB integration result is **8 passed, 7 skipped, 4 failed suites** (`ETIMEDOUT` / `ECONNRESET`); DNS/TCP checks succeeded intermittently, but the gateway did not consistently complete the MySQL/TLS handshake. Credentials, target profile and TLS requirements were not weakened; no production or recovery writes occurred in the diagnostic. Earlier 32/32 is historical and must not be presented as fresh.

The production migration account guard now permits schema-scoped `SELECT`, `INSERT`, `CREATE`, `ALTER`, `INDEX`, `REFERENCES`, with `DROP` only on `bookings` and `loyalty_transactions`. Its unit tests reject schema-wide DROP, unapproved table scope, global privilege and grant option. This is a grant plan only; no production account was created or modified.

The Render service root was corrected to repository root so the backend build can access the npm workspace, `shared/`, and migration files. Its configuration still selects Render Free to avoid unapproved cost, but Render explicitly says Free web services are not for production, sleep after 15 minutes idle, and have ephemeral filesystems. Vercel Hobby is restricted to personal/non-commercial use by its current terms. Because this is a business site, a commercially permitted Vercel plan and production-suitable Render plan (or alternate hosts) are a release blocker. No plan/service settings changed. See [Render limits](https://render.com/docs/free) and [Vercel terms](https://vercel.com/legal/terms).

The repository review covers 590 current Git status entries (40 staged and 550 untracked), not the previously reported 335. Eleven staged additions are absent from the worktree and require deliberate index/worktree reconciliation before a release commit. The complete status inventory and recommendation per path are in [`GITHUB_RELEASE_FILE_REVIEW.csv`](GITHUB_RELEASE_FILE_REVIEW.csv). No files were removed or unstaged. No push or deployment occurred.

## Superseding release gate status — 21 December 2026

The latest owner-reported isolated TiDB suite is 32/32 passed across 5/5 files, 0 failed, 0 skipped, in 132.72 seconds. This closes the integration connectivity blocker and supersedes older timeout summaries; it was not rerun in this pass. Production inventory evidence remains 44 tables matched with zero discrepancies and zero writes. Migration 010 has not been applied to production.

The guarded near-cutover backup workflow has a passing local PowerShell 5.1 self-test. No new backup has been taken yet. Existing protected backup files remain untouched. Production execution still requires a fresh verified recovery point, the restricted migration account and grants to be approved and configured, preflight, an approved maintenance window, and explicit approval of the exact production target/checksum.

## Recovery Migration 010 completion evidence — superseding status

The owner reports Migration 010 executed successfully on the isolated recovery rehearsal target (instance ID `10099920756668646761`, schema `gk_restore_rehearsal_20261220`) with the approved checksum. The follow-up recovery verifier passed 61/61 checks and confirmed the original 126 records. This is isolated recovery evidence only. The original production instance `10442833085657937003` still has no Migration 010 execution. Its guarded production preflight and migration approval remain pending.
