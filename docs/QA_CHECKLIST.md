# QA and Release Checklist

## Local acceptance — 19 December 2026

- [x] Existing original workspace preserved; no Git reset or project recreation.
- [x] MariaDB 10.4.32 original identity verified on `127.0.0.1:3306`; bind remains loopback.
- [x] API liveness: HTTP 200.
- [x] Database readiness: HTTP 200 after Migration 009.
- [x] Migration 009 checksum and tracker marker match the approved file.
- [x] Historical migration 001–006 state remains unknown; no false tracking rows added.
- [x] Temporary migration account removed; account and grant inventory matches the restored clone.
- [x] Existing user row data and schema metadata match the restored migrated clone; existing username/hash/role were not changed.
- [x] Confirmed `gk_admin` assigned to the sole active admin by target-guarded, audited CLI; existing password hash and role were preserved.
- [x] 42 non-tracker table checksums match the restored clone; 43 original tables pass `CHECK TABLE`.
- [x] Isolated database tests: 18 passed, 0 failed, 0 skipped; temporary DML-only test user removed.
- [x] Unit tests: 126 passed.
- [x] Playwright: 122 passed; responsive checks span eight target widths and include keyboard, touch, reduced motion and WebGL fallback.
- [x] ESLint passed.
- [x] Production build passed.
- [x] Production smoke passed; health/readiness 200 and zero browser errors.
- [x] Production dependency audit: zero reported vulnerabilities.
- [x] Selected screenshot evidence included under `SUBMISSION/screenshots/`.
- [x] Source ZIP excludes `.env`, node_modules, build output, uploads, test-results, database files/backups and `.git`.

## Remaining live admin acceptance

- [ ] Provision first owner using `GK`, confirmed `gk_owner`, local confirmation and private masked password input.
- [ ] Supervise sign-in with the existing password and verify role-based dashboard access.
- [ ] Verify legitimate live admin write workflows only after owner/admin authentication is in place.

## Before public deployment

- [ ] Obtain production host, domain, TLS and secret-manager access.
- [ ] Configure production `.env` securely and keep MariaDB private.
- [ ] Confirm real published product/offer/blog data and rights-cleared assets.
- [ ] Review booking/loyalty scope and configure Maps, WhatsApp or AI only if approved.
- [ ] Re-run staging migration, persistence, backup/restore, security and smoke checks.
- [ ] Obtain client acceptance and record deployment/rollback owners.

See [final project report](FINAL_PROJECT_REPORT.md), [final test report](FINAL_TEST_REPORT.md) and [deployment guide](DEPLOYMENT_GUIDE.md). A checked local item is not a claim that public deployment or live owner login has occurred.


## Cloud verification

- [x] TiDB schema, TLS, restricted table permissions and rollback verified.
- [x] Twelve isolated TiDB checks passed, including media and authentication.
- [ ] Complete Render and Vercel sign-in. Check public URLs, CORS, HTTPS, assets, refreshes and dashboard access.

## Latest Phase 2B verification correction — 20 December 2026

- [x] Exact pinned 64,068-byte logical backup restored on disposable port 43324; 36 table row counts and definitions/indexes/foreign keys/CHECK clauses matched.
- [x] Migration 010 API workflows and persistence after restart passed on the disposable schema; exact dump rollback restored all 36 tables and removed the marker.
- [ ] Current unit, browser and database suite result is 197/197, 149/150, and 17 passed/11 skipped/1 failed respectively. The older all-green baseline is historical.
- [ ] Production smoke/readiness is blocked: liveness 200, readiness 503. Original MariaDB startup log reports Aria recovery and `mysql.plugin` failures.
- [ ] Full privileged live account/grant inventory and all owner integration tests remain pending. No repair, live DDL or account/grant changes were performed.
