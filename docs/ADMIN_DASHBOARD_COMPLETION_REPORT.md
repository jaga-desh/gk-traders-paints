# Admin dashboard audit and completion report

**Date:** 19 December 2026  
**Workspace:** `D:\G K paints`  
**Scope:** Audit existing administration, complete safe dashboard gaps, verify local runtime and regressions. No database schema migration, live customer write, deployment or Git push was performed.

> Status note: the 19 December continuation below supersedes earlier module rows where they said booking, loyalty, CSV export, banner management or some media associations were not implemented. Those application workflows now exist; database-backed acceptance remains blocked and is explicitly not claimed.

## Summary

The existing admin application was not rebuilt. Existing route structure, server-side role checks, account/session controls, catalogue and settings editors, inventory workflow, enquiry tools, media handling, audit trail and responsive navigation were retained. The dashboard now includes actual recorded stock availability/low-stock counts, pending and confirmed bookings, loyalty membership availability, and recent audit actions. It uses schema introspection and displays unavailable sources as `—` with a not-configured explanation instead of inventing zeroes.

## Module audit

| Area | Status | Evidence / limitation |
| --- | --- | --- |
| Overview metrics and charts | Implemented and locally verified | Live database query supplies product/category/brand/colour/offer/enquiry metrics and charts. Added in-stock/low-stock counts when stock columns exist. Loading and retryable error states remain in place; empty charts and activity have explicit empty copy. |
| Recent activities | Implemented and locally verified | Reads up to eight audit rows, adapts to either current or legacy action/resource columns, and returns only action, resource type/id and timestamp. No actor private data or audit payload is returned. |
| Responsive sidebar and navigation | Implemented | Existing accessible mobile menu, role-filtered links, tables and navigation are retained. Browser checks include 320–1920 px. |
| Owner/admin login, logout and sessions | Implemented in code; live password sign-in unverified here | Live role/status aggregate returned one active `owner` and one active `admin`; audit history contains first-owner provisioning. Login still needs supervised local password entry. No password/hash was inspected. Server permission middleware remains authoritative. |
| Password management | Implemented | Existing current-password change flow and session revocation retained. Live password change was not performed. |
| Products, variants, brands, categories, descriptions/specifications, sizes/colours/prices/status | Implemented in existing management flow | Existing validated create/update editors, search/filter/page, status-based archive/restore and variant/packaging APIs retained. Product and variant stock tracking remains unknown until explicitly configured. Actual write persistence was not attempted against client data. |
| Product images and manufacturer documents | Partial | Protected uploads, product association, primary/order metadata, private preview, document upload/publish/archive exist. Some category/brand/offer/variant associations remain incomplete per existing Phase 13 report. |
| Inventory | Implemented when Migration 008 schema is present | Row-locked nonnegative adjustments, reasons, actor history and unknown opening balance behavior exist. Current live schema has stock columns, but no tracked items are configured; dashboard correctly shows unknown/unconfigured instead of available quantity zero. No adjustment was written. |
| Customer enquiries | Partial/implemented core | Existing list/search/status/assignment/internal note workflows exist. Phone/WhatsApp contact can use public contact integration. Date/type filters and CSV export are not implemented. No customer data was exported. |
| Bookings/appointments | Unavailable on active live schema | `bookings` table is absent, `/api/bookings` returns the explicit pending response, and there is no admin appointment module. Calendar, conflict prevention, reschedule and cancellation require a separately reviewed additive schema and implementation. Dashboard shows not configured. |
| Offers | Implemented in existing management flow | Create/update/status/time bounds, published public feed and expiry-aware active count exist. Banner upload/association and full preview workflow are partial. |
| Loyalty/rewards | Unavailable on active live schema | `loyalty_accounts`, `rewards`, `loyalty_transactions`, and `reward_redemptions` are absent; public `/api/loyalty` is explicitly pending and no admin reward module exists. Dashboard shows not configured. |
| Website content/settings | Partial | Validated business settings and WhatsApp enable/number/message settings are present. Address remains in contact/footer/maps; the top header remains address-free. Homepage banner and FAQ/blog CMS coverage is incomplete. |
| Security and audit | Implemented in existing code; live auth verification pending | Server-enforced capability checks, parameterized queries, validated inputs, sessions, role safeguards, row concurrency checks and audit writes remain. An unauthenticated dashboard request returned HTTP 401. No broad grants or schema changes were made. |
| MariaDB/TiDB portability | Partially documented/verified | Runtime currently uses MariaDB and database adapter plus profile-specific schema/migration history. This task did not run a fresh isolated TiDB integration rehearsal. Do not claim fresh TiDB persistence acceptance from this report. |

## Live database checks

- Existing local MariaDB remained running on loopback port 3306.
- Read-only role/status query: one active admin-role account and one active owner-role account. No identifiers, contact details, hashes or credentials were queried for output.
- Audit query confirmed the first-owner provisioning event.
- Active database contains products, categories, brands, colours, offers, enquiries, business settings, users and administrative tables.
- Active database does **not** contain booking or loyalty/reward tables.
- Live dashboard model query completed and returned database-backed metrics. Counts observed during this check: products 0, categories 8, brands 6, active offers 0, enquiries 0. Inventory tracking had no tracked items; booking and loyalty were unconfigured. These are point-in-time observed values, not seeded fixture values.
- API health: HTTP 200 (`alive`); database readiness: HTTP 200 (`ready`); unauthenticated admin dashboard: HTTP 401.
- The existing isolated database integration settings point to `gk_test_phase12_20261217` on loopback port 3306. Prior documentation records access denied for that test identity. To avoid repeating a known failed authentication, database integration tests were not re-executed in this task. Historical isolated test results are not counted as fresh results here.
- No live client rows, accounts, passwords, grants or schema were changed.

## Regression verification

| Check | Fresh result |
| --- | --- |
| Unit suite | 129/129 passed (17 files) |
| Full Playwright suite | 127/127 passed |
| Focused admin dashboard browser test | 1/1 passed |
| Responsive admin browser test | 1/1 passed; refreshed screenshots at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px |
| ESLint | Passed, zero warnings |
| Production build | Passed |
| Production smoke | Passed; liveness/readiness 200 and browser errors 0 |
| Production dependency audit | 0 vulnerabilities (`npm audit --omit=dev`) |
| Isolated database integration | Not run; configured identity previously returned access denied. No authentication retry was made. |
| Live owner/admin password authentication | Not attempted; requires private supervised input from the operator. |

The prior dashboard screenshot captures are fixture-labeled and remain synthetic UI evidence, not authenticated live-owner screenshots:

- Mobile: `docs/screenshots/phase-13/fixture-admin-dashboard-390.png`
- Desktop: `docs/screenshots/phase-13/fixture-admin-dashboard-1440.png`
- Eight-width set: `docs/screenshots/phase-13/fixture-admin-dashboard-{320,360,390,430,768,1024,1440,1920}.png`

## 19 December 2026 module completion continuation

This continuation implemented the missing application-layer booking, loyalty, enquiry CSV, banner and media management flows without applying a schema migration or changing live data. Booking and loyalty workflows use the proposed additive Migration 010 tables and fail closed or display unavailable when the verified schema marker/tables are absent. CSV export includes date/status filters, a bounded result set, formula-injection neutralization, server-side export permission and an audit entry. Banner management supports image association, ordering, publication state, dates and preview. Media uploads now retain purpose, alt text and associations, validate accepted types/sizes, and do not delete files when an association is removed.

| Area | Application status | Live persistence status |
| --- | --- | --- |
| Bookings | Public form, availability, conflict-safe write logic, history, admin list/calendar and role-gated status/reschedule actions implemented | Blocked: Migration 010 not applied; isolated DB login failure not retried |
| Loyalty | Enrollment, zero-point start, members/rewards, audited adjustments, redemptions/refunds and transaction history implemented | Blocked: Migration 010 not applied; no real member/transaction persistence verified |
| Enquiry CSV | Filtered export, CSV formula hardening, permissions and audit activity implemented | Fixture/unit covered; no live export performed to avoid customer data disclosure |
| Homepage banners | Create/update, image association, date/state/order and preview workflow implemented | Blocked on Migration 010 and live banner schema |
| Media associations | Product, variant, brand, category, offer and banner associations are supported with removal guarded from deleting files | Existing live associations not exhaustively mutated; feature DB integration pending |
| Dashboard metrics | Existing real metrics retained; booking/loyalty metrics use feature schema status | Booking/loyalty remain unavailable on active schema, not represented as zero |

Migration 010 checksum is `1F1DE7816A3876E7EDEB50DCD9F3EBFEC009AEDDC5AC4835A2ADB4CEAC8ED09E`. Read-only diagnosis found 0/9 required feature tables. It was not applied. The existing isolated test account previously returned `ER_ACCESS_DENIED_ERROR`; that authentication was not repeated. No new live backup was needed because no database changes were made. TiDB Cloud was not freshly verified because an authorized test environment was not available.

New fixture screenshots: [public booking desktop](screenshots/admin-modules/booking-request-desktop-fixture.png), [public booking mobile](screenshots/admin-modules/booking-request-mobile-fixture.png), [admin bookings desktop](screenshots/admin-modules/admin-bookings-desktop-fixture.png), [admin bookings mobile](screenshots/admin-modules/admin-bookings-mobile-fixture.png), [loyalty desktop](screenshots/admin-modules/loyalty-enrollment-desktop-fixture.png), [loyalty mobile](screenshots/admin-modules/loyalty-enrollment-mobile-fixture.png), [admin loyalty desktop](screenshots/admin-modules/admin-loyalty-desktop-fixture.png), and [admin loyalty mobile](screenshots/admin-modules/admin-loyalty-mobile-fixture.png). These captures use synthetic fixture content and are not live customer/member evidence.

Fresh verification for this continuation is recorded in `docs/FINAL_TEST_REPORT.md` and the three module reports. The complete browser suite passed after updating an outdated route assertion: booking and loyalty routes are functional and no longer display the generic placeholder label. Final test counts and smoke results are in the current verification section of that report.

### Acceptance status

The requested application modules and fixture-level coverage are present. Phase 14 is **not accepted as complete for live database operation**: Migration 010 and all database-backed persistence, conflict, transaction and schema compatibility checks require an authorized isolated MariaDB account and disposable schema; TiDB Cloud checks require an authorized test environment. The original database schema, accounts, grants and customer records remain unchanged. No deployment or Git push was performed.

## Changed files

- `backend/src/models/admin-store.js` — schema-aware live dashboard stock, booking/loyalty availability and audit activity data.
- `frontend/src/pages/Admin/index.jsx` — additional database-backed metric cards, unconfigured placeholders and recent activity display.
- `frontend/src/styles/admin.css` — responsive recent activity styles.
- `tests/e2e/phase13.spec.js` — dashboard data shape and UI regression assertions.
- `docs/ADMIN_DASHBOARD_GUIDE.md`, `docs/ADMIN_MANUAL.md`, `docs/ADMIN_USER_GUIDE.md`, `docs/FIRST_OWNER_PROVISIONING_GUIDE.md`, `docs/LIVE_OWNER_AUTHENTICATION_REPORT.md`, `docs/PHASE_13J_REPORT.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/USER_MANUAL.md` — current user guidance and corrected feature/authentication status.
- `docs/ADMIN_DASHBOARD_COMPLETION_REPORT.md` — this module audit and verification record.

## Acceptance and remaining work

Dashboard presentation, database metrics and responsive fixture behavior pass fresh checks. The entire requested admin suite is **not** accepted as complete for live use because appointment/loyalty persistence and several content/export workflows are unavailable, isolated DB integration could not be freshly verified with the configured identity, and real owner/admin password login has not been supervised.

Next safe gates are: configure a functioning isolated test identity without changing live credentials; test admin persistence against a disposable schema; review and separately approve any additive booking/loyalty migration; and have the operator privately verify owner/admin logins. Never exercise these workflows against real customer records.
