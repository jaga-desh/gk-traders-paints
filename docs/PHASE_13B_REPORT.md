# Phase 13B development status ? 18 December 2026

Status: implementation in progress; acceptance incomplete. Latest authentication findings and final regression results are in [Phase 13D report](PHASE_13D_REPORT.md); recovery history remains in [Phase 13C report](PHASE_13C_REPORT.md).

## Implemented locally

- Current Migration 008 checksum verification before administrative mutations.
- Permission-gated create/update routes and reusable forms for products, categories, brands, colours, palettes, offers and staff; enquiry updates/assignment/internal notes; customer edits and business settings writes.
- Transactional audit writes, with compatibility for required legacy audit columns. Legacy customer field mapping and mandatory colour/offer fields are handled without rewriting existing records.
- Stable URL preservation, approved Berger Paints/Indigo Paints names, publication validation, parameterized allowlisted writes and optimistic update checks.
- Product variant create/edit/archive endpoints and editor, including finish and packaging quantity/unit.
- Inventory adjustment/history APIs and editor, row locks, reasons, actor history, unknown opening stock, nonnegative quantities and exact integer-thousandth arithmetic.
- Server-side session storage/revocation, logout confirmation, password-change form/current-password verification and transactional revocation after password changes. Session creation/logout produce sanitized audit events.
- Image decoding/re-encoding, UUID filenames, media metadata/audit persistence and public image reference checks. The image-upload screen supports optional product association, alternative text, ordering and primary selection; authorized private previews and safe disassociation are available. Uploaded media metadata and associations use database transactions. Additional manufacturer PDF draft upload and publish/archive workflows now exist; isolated persistence is unverified. Media association remains incomplete for categories, brands, offers and variants.
- Product form failed-save retention, correct checkbox serialization, optional-field clearing and cancellation/reload warnings.

## Current verification

- Normal PowerShell, Node, npm and Git commands work in the original workspace.
- Unit tests: 123/123 passed, exit 0 (17 files), rerun after media association UI changes.
- ESLint: passed, exit 0, zero warnings.
- Production build: passed, exit 0.
- Production smoke earlier: passed, exit 0 while MariaDB was available. Latest smoke after MariaDB recovery passed, exit 0: readiness 200 and zero browser errors.
- Focused new product-editor browser test: 1/1 passed, exit 0. Eight fixture-labelled screenshots: `screenshots/phase-13/fixture-product-editor-{320,360,390,430,768,1024,1440,1920}.png`.
- Full final browser regression: 120/120 passed, exit 0. This includes the skip-link focus case that had failed once in an earlier run and the responsive manufacturer-document form test. Assertions were not weakened or skipped. Responsive captures cover the eight requested widths. Browser fixtures do not establish isolated admin persistence.
- Database integration: blocked. Initial run failed with ECONNREFUSED. With MariaDB temporarily running, setup failed because the configured isolated account was denied its database. All seven tests were unexecuted due to setup failure; none is counted as passing. Later browser/production smoke runs also observed the service stopped.
- Migration account verification is blocked because `DB_MIGRATION_USER` and `DB_MIGRATION_PASSWORD` are present but empty in local `.env`; no migration account authentication result is claimed. The isolated integration identity separately returned access denied for its test schema.
- Final Phase 13D recheck: runtime DB diagnosis, production smoke, 123 unit tests, lint, build, and all 120 browser tests pass. The isolated integration identity still cannot access its test schema; 0/7 DB tests executed. See [Phase 13D report](PHASE_13D_REPORT.md) for sanitized required-key status and DBA steps.
- MariaDB 10.4.32 was restarted using its existing loopback-only XAMPP config; the runtime account authenticates and readiness returns HTTP 200. No Windows service is registered, so startup may need repeating after reboot. Migration 007 checksum verifies from local migration data. Historical 001?006 remain unknown and unstamped.
- Backup `gk_traders_paints-20261217-191935.sql` is accessible and its SHA-256 still matches `B95C27ABC4CAA80C811A6CABA81819E87B46DD69D0D6C55BF164EE3F7A40C1B3`. No fresh restore claim is made.

## Migration boundary

Candidate: `database/migrations/008_admin_management.sql`.
Current development SHA-256 (normalized LF): `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`.
This is not a final approved checksum. The candidate has changed since the Phase 13 foundation rehearsal and needs a fresh isolated restore/rehearsal and data-value comparison. Migration 008 has not been applied to the client database in this work. Live privilege changes have not been made. Migration 007 is preserved.

## Remaining work

Complete media associations for categories, brands, offers and variants; secure manufacturer document handling and its UI; document previews; enquiry type/date filtering; profile updates/session management; full mutation authorization/concurrency/publication tests; isolated legacy data preservation and persistence checks; scoped runtime grant rehearsal; final responsive captures and full regression investigation. Review settings concurrency and public refresh, variant publication clearing behavior and all schema-specific insert requirements before acceptance.

Real owner provisioning/login remains pending. Do not overwrite existing credentials. Use the interactive local `npm.cmd run db:admin` procedure only with approved account details and restored administrative access. The provisioning audit path now supports the legacy audit table, but requires an isolated verification run.

Phase 13B is not complete. No final live migration approval is requested at this checkpoint. Phase 14 has not started.
