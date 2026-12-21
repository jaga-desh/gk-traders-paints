# Consolidated recovery and release verification

**Date:** 21 December 2026. **Release decision:** NO-GO pending privileged read-only verification and production approval. No database schema or records were changed by this verification work.

## Confirmed code and evidence findings

1. The former recovery verifier used a different mysql2 configuration and environment variable names than the successful Migration 010 runner. The new master uses a direct, pinned recovery connection without loading the application `.env`.
2. DNS returns both A and NAT64 AAAA addresses. Node reached port 4000 over both families during a bounded local TCP check. Transient `ETIMEDOUT` remains possible. The connection now prefers IPv4, uses a 20-second timeout, retries one transient network failure, and never retries `ER_ACCESS_DENIED_ERROR`.
3. Protected backup table hashes depend on export row order. `admin_role_permissions` has 100 records; its protected raw SHA-256 matches the manifest, while sorting those same records produces a different SHA-256. A raw hash of a reordered query is not a valid data-loss test. The master compares exact canonical rows by primary key and separately reports added, modified, and missing records without printing values.
4. The earlier production comparator decoded database dates with UTC settings while the backup exporter used local date decoding. A corrected read-only comparison of all 37 runtime-visible tables now reports **zero data or definition differences** from the protected backup. Seven tables are outside the restricted runtime account's visibility. Evidence: `screenshots/deployment-preparation/tidb-production-backup-drift-20261220192605015.json`.
5. Migration 010 legitimately adds its completion marker, nine feature tables, two singleton default rows, and nullable `media_assets.media_purpose`; it archives the two verified legacy-name tables. The master excludes only the checksum-matched 010 marker from the original 126-record comparison and verifies the archive mapping.
6. The isolated integration runner's TiDB preflight could time out while resolving the NAT64 address. It now uses the same IPv4-first, bounded transient retry and certificate-verified TLS. A fresh full integration run is pending its final result.

## One recovery verification workflow

Run from the workspace in Windows PowerShell 5.1:

```powershell
cd 'D:\G K paints'
.\backend\scripts\verify-migration010-rehearsal.ps1
```

The launcher requests the recovery password once through a masked local prompt. It passes the password only to one child process and clears its process environment afterward. The master authenticates against the pinned recovery instance, verifies the selected schema and TLS, and then collects independent findings for all 44 original tables, 126 records, Migration 010 marker, nine feature tables, named indexes, foreign keys, CHECK constraints, orphan rows, and the two pre-existing recovery schemas. It writes a sanitized JSON report under `docs/screenshots/recovery-verification/`. Identity, authentication and disabled-constraint failures stop immediately. Other independent failures are collected in the report. Read-only idempotency review is static; Migration 010 is not executed again.

The production administrator inventory uses a separate masked prompt and requires the existing production password:

```powershell
.\backend\scripts\verify-production-admin-readonly.ps1
```

It is pinned to production instance `10442833085657937003`, reads all 44 backup tables when permitted, and records only counts, comparison outcomes and grant scopes. It does not export customer values. If it finds production changes, take a fresh protected, consistent logical backup using the existing guarded export procedure before considering production DDL. Do not overwrite the protected 20 December backup.

## Verification status

| Check | Status |
|---|---|
| Protected backup manifest and 44 file hashes | Passed in the prior backup and latest runtime comparison |
| Recovery password forwarding self-test, PowerShell 5.1 parser | Passed locally without a cloud connection |
| Recovery record/schema/constraint master report | Pending masked private recovery authentication |
| Production 37 runtime-visible tables against backup | Passed; zero differences after normalization |
| Seven production tables outside runtime grant visibility | Pending separately authenticated production administrator inventory |
| Unit tests | 243 passed |
| Isolated TiDB integration | Fresh run: 4 passed, 4 failed, 13 skipped. Network `ETIMEDOUT` during TiDB preflight and application queries; the audit-log expectation also cascaded from prior failed writes. The earlier 32/32 pass remains historical, not a fresh pass. Do not rerun blindly or treat skipped tests as passed. |
| Full Playwright | Fresh run in progress |
| ESLint and production build | Passed |
| Production dependency audit | Zero vulnerabilities |
| TiDB-backed local smoke | Health 200, readiness 200, zero browser errors |

## Deployment gates

- Complete the two privileged, read-only inventories above and resolve any genuine discrepancy. A production data change requires a new protected backup and verified recovery path.
- Review the broad Git change set selectively. Current local status contains 327 changed paths, including 40 staged and 287 untracked entries. A non-secret-content pattern scan across 531 candidate files found no matches; this does not replace final staged-tree review. No commit or push was made.
- Confirm approved production Migration 010 plan, least-privilege runtime grants, maintenance window and separate owner approval. No production DDL is authorized by this report.
- Confirm owner provisioning approval and private credentials. Configure Render and Vercel secrets/origins privately; automatic deployments remain disabled in the local templates. No public service URL is available.

## Independent master verification finding — 21 December 2026

The first comprehensive read-only recovery report is `screenshots/recovery-verification/migration010-master-20261220193336288.json`. It completed 61 checks: 60 passed and one failed. It compared all 44 protected original tables and all 126 original records; the migration marker, static idempotency review, nine feature-table presence checks, named indexes, foreign keys, zero orphan rows (59 constraints checked), and the other recovery-schema baselines passed except the `bookings` CHECK expression comparison. The `bookings` index and foreign-key comparisons passed. The protected original records remain matched; the report contains no customer values.

A separate read-only query against the existing isolated TiDB test schema returned the exact TiDB CHECK rendering: `duration_minutes between 30 and 240 and duration_minutes % 30 = 0`. The pinned Migration 010 source uses `MOD(duration_minutes,30)=0`; TiDB rewrote that function to the equivalent percent operator and generated the name `bookings_chk_1`. The prior recovery migration evidence recorded `checkEnforcementVerified: true`. The normalization code now handles only `MOD(simple_identifier,integer)` and equivalent parenthesized percent rendering; the regression test confirms a changed divisor remains a mismatch. This is a verified comparison defect, not a database integrity defect. The original 60 successful checks were not weakened.

After that fix, fresh local checks passed: 244/244 unit tests, 151/151 Playwright tests, ESLint, production build, production dependency audit (zero vulnerabilities), and local TiDB-backed smoke (health and readiness HTTP 200, zero browser errors). The fresh isolated database suite had 4 passes, 4 failures and 13 skips due to intermittent TiDB `ETIMEDOUT` during setup and application queries; a later audit-log assertion was affected by failed preceding writes. Its earlier 32/32 pass remains historical. This is an open network/test availability blocker, not a claimed pass.

The corrected master verification command remains `.\backend\scripts\verify-migration010-rehearsal.ps1`. A new private run is pending to confirm the repaired 61st check against the recovery instance. The production administrator inventory is also pending private authentication for seven tables outside runtime-account visibility. Production Migration 010 and public deployment remain NO-GO until these gates and separate owner approvals are complete.

## Final recovery completion — 21 December 2026

The corrected master recovery verification passed 61/61 checks and matched all 44 original tables and 126 original records. It verified the nine Migration 010 feature tables, marker, indexes, foreign keys and CHECK expressions; 59 foreign keys had zero orphan rows. Evidence is `screenshots/recovery-verification/migration010-master-20261220193852911.json`. A separate production administrator read-only inventory remains pending. The latest isolated integration rerun failed due to intermittent TiDB timeouts (4 passed, 4 failed, 13 skipped); prior 32/32 remains historical. Public release and production DDL remain NO-GO pending the remaining gates and separate approvals.

## Consolidated final verification — 21 December 2026

The recovery master passed **61/61** read-only checks on instance `10099920756668646761`: 44 protected tables, 126 original records, nine Migration 010 feature tables, checksum marker, indexes, foreign keys, CHECK expressions and zero orphan rows across 59 foreign keys. The earlier 60/61 failure was solely TiDB rendering `MOD(duration_minutes,30)` as `duration_minutes % 30`; a read-only query of the existing isolated test schema supplied the exact expression, and the fixed normalizer keeps a changed divisor as a failure. Evidence is `screenshots/recovery-verification/migration010-master-20261220193852911.json`.

Production runtime backup comparison now matches 37/37 visible tables after correcting date decoding and row-order comparison. Seven tables require the separately authenticated production administrator inventory. The first production admin attempt timed out twice; the corrected verifier now reuses the proven no-default-schema connection sequence, IPv4-first DNS, bounded network retry, verified TLS, and an exact production account/schema guard. Its fresh local authentication-path tests passed. An actual privileged production result remains pending; do not claim full 44-table production preservation yet.

Latest quality gates: 245/245 unit tests, 151/151 Playwright, ESLint and production build passed; `npm audit --omit=dev` reported 0 vulnerabilities. TiDB-backed local smoke returned API health/readiness HTTP 200 and zero browser page errors. The final isolated integration attempt finished with **21 passed, 3 skipped, 2 failed suites**, both failures caused by TiDB `ETIMEDOUT` in the isolated test schema. Do not substitute the earlier historical 32/32 pass for this fresh result.

Git release remains uncommitted and unpushed: 330 changed paths, 40 staged and 290 untracked at the latest count. A pattern scan of 548 candidate source files found zero potential private-key, password-bearing database URL or common token matches. This is not a final staged-tree approval. Render and Vercel configuration files keep automatic deployment disabled. Actual HTTPS origins, host secrets, production owner provisioning and runtime grants after Migration 010 remain pending. **Production Migration 010 and public deployment: NO-GO until the privileged inventory, current recovery-point gate, stable isolated integration result, reviewed source release and separate owner approvals are complete.**

## Production administrator gate closed - 21 December 2026

The masked production administrator verifier completed through the pinned production connection and certificate-verified TLS: 44/44 backup tables and records matched, zero discrepancies, no Migration 010 marker and zero cloud writes. Evidence: `screenshots/deployment-preparation/tidb-production-admin-inventory-20261220194704177.json`. The protected backup manifest and all 44 file hashes were reverified locally. No fresh backup was triggered by data drift because the complete production inventory still matched the protected backup. The guarded production Migration 010 launcher was prepared and passed offline checks; it has not executed against the cloud.

Fresh local unit tests passed 250/250 and the complete Playwright run passed 151/151 after backend-only migration-tool edits; lint, build and production dependency audit passed. The Playwright run used local fixtures and the local API logged database connection refusals. The latest isolated TiDB integration run had 8 passed, 7 skipped and four suites failed due to `ETIMEDOUT`/`ECONNRESET`. The production administrator gate is closed, but Migration 010 and deployment remain NO-GO pending stable database integration, a fresh near-cutover recovery point, restricted migration identity, source release review and separate approval. See `PRODUCTION_MIGRATION_010_RUNBOOK.md`.
