> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Phase 13 implementation report

**Status: Phase 13 foundation delivered; acceptance remains incomplete.** This report records the current implementation and verified limits. It does not claim CRUD completion or live database deployment.

## Delivered

- `/admin/login`, protected `/admin` shell, role-filtered navigation, profile view, responsive sidebar, generic authorization errors, retryable unavailable states, loading placeholders, search, status filtering, allowlisted sorting and pagination.
- Database-backed dashboard metrics and read-only lists for products, categories, brands, colours, palettes, offers, enquiries, customers, inventory, media, users, business settings and audit history where the database account/schema expose them.
- Server-side JWT verification, bcrypt password comparison, 15-minute expiry, active account and role recheck on every request, permission checks, rate-limited login, generic credential errors and parameterized/allowlisted resource queries.
- Additive Migration 008 candidate rehearsed against an isolated restored `gk_test_*` clone. Exact SHA-256: `98C443FB9E5C6D48F8AF879996B6DAB50C6DF9CEC5D768CA845035E4A3EA5DB6`. A second run recognized its marker and did not rerun SQL.
- Guarded integration verifier exercised migration checksums, genuine DB readiness, DB-derived metrics, all admin list resources, role denials, disabled-account recheck and cleanup of temporary test users.

## Database boundary

The live `gk_traders_paints` database was not changed for Phase 13. Read-only inspection confirmed that the Phase 13 migration tracker is absent. Migration 008 is therefore **pending**. The current runtime account cannot establish the Phase 13 marker/table visibility; the admin inventory/media pages report unavailable until the additive schema is deployed. No client records or credentials were included in screenshots or reports. Applying Migration 008 and changing runtime grants require the separately requested review/approval for the exact migration and scoped privileges.

The verified pre-change backup and restored test clone are documented in [Phase 12 schema reconciliation](DATABASE_SCHEMA_RECONCILIATION.md) and [backup guide](DATABASE_BACKUP_GUIDE.md). No restore was performed over the live database.

## Explicitly incomplete

The current API and UI provide read surfaces only. Product/category/brand/colour/palette/offer editing and publishing, enquiry updates/assignment, customer changes, stock adjustments, media upload/association changes, staff administration, settings writes, audit-event writes, variants/documents management and password changes are not implemented. Deep create/edit routes display a clear unavailable screen. Do not use this Phase 13 foundation as a full operational CMS. The API has no mutation endpoints for these admin modules. Owner credentials were not supplied; successful live-owner authentication and production provisioning remain unverified. Browser sign-out clears the in-memory session; there is no server-side token revocation endpoint, so an issued JWT remains valid until its 15-minute expiry.

## Visual evidence

Fixture-labelled screenshots are under [`docs/screenshots/phase-13/`](screenshots/phase-13/). They cover login/dashboard at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px, each module list, mobile navigation, database unavailable and permission denied states. These use isolated browser fixtures, not live customer rows. Automated viewport checks cover page-level horizontal overflow. Manual spot checks found responsive layouts readable; long tables use a keyboard-focusable horizontal scroll region.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | `npm.cmd run test` — 109/109 passed (16 files) |
| Playwright | `npm.cmd run test:e2e` — 118/118 passed; full suite; 6 Phase 13 browser cases passed |
| Catalogue/admin route corrections | Both previously failing assertions corrected to match the separate admin footer and accessible password textbox; focused rerun 2/2 passed, then full suite 118/118 passed |
| Database integration | `npm.cmd run db:test` — 7/7 passed on the guarded isolated test schema |
| ESLint | `npm.cmd run lint` — passed, zero warnings |
| Production build | `npm.cmd run build` — passed |
| Production smoke | `npm.cmd run smoke:production` — passed; liveness/readiness 200, expected public empty/unavailable states, 0 browser errors |
| Live development endpoints | Frontend 200; `GET /api/health` 200; `GET /api/health/ready` 200 (`database: connected`) |
| Database diagnostics | MariaDB 10.4.32 reachable/authenticated; migration 007 checksum verified; 001–006 unknown and unstamped; Phase 13 tracker absent on live schema |
| Database migration | Migration 008 checksum rehearsed twice on isolated restored clone; live client tracker absent; not applied |
| Visual screenshots | 32 fixture-labelled PNGs; login/dashboard at all 8 requested widths plus 13 module views and failure/mobile states |

The regression total is 234/234 (109 unit + 118 Playwright + 7 database integration). The two corrected assertions were selector issues: the admin login has a small admin footer but not the public `.site-footer`, and the “Show password” button’s name also matched the prior substring label locator. The fixes preserve the intended checks while targeting the correct controls.
## Acceptance blockers

1. Review/approve the exact Migration 008 SQL/checksum and required least-privilege grants before any live DDL or privilege update.
2. Complete and test authenticated, permission-gated CRUD endpoints and matching form flows, validation, transaction boundaries, publication behavior and audit records. Do not expose customer mutations without a specified business rule.
3. Add managed-session revocation/logout semantics or explicitly accept the 15-minute bearer-token expiry model.
4. Provision an owner account using the reviewed interactive process and verify owner access without exposing credentials.
5. Expand browser and integration coverage for mutations, uploads, variants/documents, enquiry transitions, inventory, staff protections and the last-super-admin constraint on an isolated database.
6. Capture live (sanitized) database evidence only after the above is approved and implemented.

Phase 13 stops here. Phase 14 was not started.