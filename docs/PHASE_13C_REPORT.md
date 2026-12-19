# Phase 13C database recovery and Phase 13B completion checkpoint

**Date:** 18 December 2026  
**Status:** Phase 13B incomplete; live database recovered for this session, isolated verification still blocked.

> Final verification update: [Phase 13D report](PHASE_13D_REPORT.md) records current sanitized configuration findings, 120/120 browser tests, 123/123 unit tests, successful lint/build/smoke, and the remaining isolated database authentication blocker. This earlier checkpoint's browser totals are historical.

## Database recovery

The previous HTTP 503 was caused by MariaDB not running. XAMPP's MariaDB 10.4.32 executable and config were present. No MariaDB/MySQL Windows service was registered. `my.ini` specifies port 3306, data directory `C:\xampp\mysql\data`, and loopback binding `127.0.0.1`. The configured application endpoint is `127.0.0.1:3306/gk_traders_paints`; the restricted runtime account authenticated successfully when MariaDB was running. I started the existing `mysqld.exe` using its existing config. I did not alter data files or users.

After startup, `npm.cmd run db:diagnose` authenticated, verified MariaDB 10.4.32 and the Migration 007 checksum. API liveness is HTTP 200, readiness is HTTP 200, frontend is HTTP 200, and production smoke passed with zero browser errors. MariaDB is running in this session; the XAMPP service itself is not registered, so a future Windows restart may require starting it again through the XAMPP control panel.

Migration credentials remain blocked: `.env` has an empty `DB_MIGRATION_USER` (the paired password is not displayed or included here). The isolated integration account `gk_test_runner_20261217` authenticates far enough for MariaDB to return `ER_ACCESS_DENIED_ERROR` for `gk_test_phase12_20261217`. Do not share passwords in chat. A local MariaDB administrator must confirm the test schema and grant only the isolated test account access to that `gk_test_*` schema, and configure the migration administrator account in the local secret store. No test schema grants were changed.

## Phase 13B work added

- Image associations are transactionally written to the legacy public `product_images` table and `media_asset_links`. The primary image moves to order zero; changing/removing associations keeps the underlying shared file. Upload validates decoded image content, re-encodes to WebP, creates a UUID, stores metadata and audits. Preview is authenticated; public images require a currently published reference.
- Manufacturer PDF upload accepts PDF MIME plus `%PDF-` signature, caps size at 15 MB, writes a UUID `.pdf` with private file permissions, records SHA-256/media metadata and product-document association in one DB transaction, and starts as a draft. Duplicate content for a product is rejected. Failed DB persistence removes the newly written unlinked file. Public delivery requires a published document on a published product with active brand/category, uses a fixed download filename and `nosniff`. Admin can publish/archive with updated-at conflict protection; archive keeps the file and row.
- Product detail editor shows attached documents and provides upload, title/type, draft listing and publish/archive controls.

These file and database flows have code-level checks, but no isolated persistence test ran because the isolated DB account cannot access its schema. Do not treat those operations as accepted for deployment.

## Verification results

| Check | Result |
| --- | --- |
| Unit | 123/123 passed; exit 0 |
| ESLint | Passed; exit 0 |
| Production build | Passed; exit 0 |
| Production smoke | Passed; exit 0; liveness/readiness 200; zero browser errors |
| Full Playwright (before document-form addition) | 118/119 passed; exit 1. Only failure: flaky skip-link focus in design drawer test. Immediate focused rerun passed 1/1. No assertion changed. |
| New document responsive Playwright | 1/1 passed; screenshots at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px |
| DB integration | Setup failed with access denied. 0 executed, 7 skipped; exit 1. |
| Migration 008 | Not rehearsed in this pass; not applied live. |
| Live readiness | HTTP 200 after starting MariaDB |
| Owner authentication | Unverified; no credentials used or reset |

Prior product-editor and document-editor screenshots are fixture-labelled in `docs/screenshots/phase-13/`. These demonstrate responsive layout only, not persistence.

## Migration and live-data boundary

Migration candidate: `database/migrations/008_admin_management.sql`. Current normalized-LF SHA-256: `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`. Migration 007 is recorded and checksum verified. Historical migrations 001?006 remain unknown and unstamped. Migration 008 is absent from the live runtime's visible migration tracker and was not applied. No live catalogue, inventory, customer, offer or owner data was modified. No database grants or passwords were changed.

## Remaining blockers

1. Configure a valid migration administrator identity/password locally and grant the existing isolated test account access only to the confirmed `gk_test_phase12_20261217` schema.
2. Restore/verify the isolated test schema, rehearse Migration 008, compare data values, verify repeat behavior, and execute all seven integration tests plus admin persistence/rollback/security checks.
3. Rerun the complete 120-test Playwright suite after adding the document editor test; prior full run had one transient focus failure, while the focused retry and new document test passed.
4. Complete document replacement/association removal management, plus media links for variants/categories/brands/offers, before declaring implementation complete.
5. Obtain separate approval for Migration 008's final checksum and exact scoped runtime grants before any live application.

Phase 13B remains incomplete. Live deployment and owner authentication remain separate pending acceptance. Phase 14 was not started.
