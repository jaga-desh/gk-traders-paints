# Development Roadmap — Current Status

**Updated:** 20 December 2026  
**Workspace:** `D:\G K paints`

## Latest owner acceptance and Migration 010 checkpoint

The owner completed sign-out. The latest owner session is revoked, and five admin API routes reject unauthenticated access with HTTP 401. An older session expired naturally. The isolated MariaDB probe passed 29/29 tests, including 11 owner cases and checks that expired session rows are rejected while future-expiry rows remain active. A live 15-minute idle browser wait was not performed.

A fresh, checksum-verified logical backup of the 36-table live InnoDB application schema is recorded in [the Migration 010 live plan](MIGRATION_010_LIVE_EXECUTION_PLAN.md). Migration 010 is absent from live history, and none of its nine tables exists. Its exact checksum and current compatibility findings are recorded. The dump restore is not yet rehearsed. **Do not apply Migration 010 to live until that restore check and explicit owner approval are complete.**

The original local database has zero products, six active brands and eight active categories. Authorized product management, draft-only CSV import and Digital Catalogue configuration are implemented in the existing workspace. Isolated MariaDB persistence tests passed for product creation, publication, import, shade links, catalogue state and audit logging. Mobile and desktop admin fixture screenshots are in `docs/screenshots/product-catalogue/`. No cloud database or original client records were changed. Product listings await owner-provided and approved shop data. See [Product Catalogue Completion Report](PRODUCT_CATALOGUE_COMPLETION_REPORT.md).

| Phase | Scope | Status |
| --- | --- | --- |
| 1–7 | Storefront foundation, responsive brand system, 3D components, homepage, About, catalogue and product details | Completed locally |
| 8 | Colour gallery and palettes | Completed locally |
| 9 | Advanced interactive paint calculator | Completed locally |
| 10 | Offers page and published offer workflow | Completed locally; records are database-dependent |
| 11 | Contact page, enquiries and verified business information | Completed locally; external Maps/WhatsApp remain configuration-dependent |
| 12 | Backend, MariaDB integration and legacy reconciliation | Completed; original API readiness is HTTP 200 |
| 13A–13I | Admin foundation, database recovery/security, migrations and restricted runtime grants | Completed and recorded in Phase 13 reports |
| 13J | Username login, Migration 009, admin username assignment and first owner | Migration and account setup recorded. Owner login and sign-out were supervised; latest session revocation and unauthenticated route protection passed. Isolated expiry tests passed. Live idle-wait and other role acceptance remain pending |
| 14 | Admin dashboard and management workflows | Existing modules preserved; dashboard, booking, loyalty, enquiry export, homepage banners and media associations are implemented. The 29-test isolated probe passed. Live booking, loyalty and banner persistence remains blocked because Migration 010 is not applied |
| 15 | Customer engagement | Catalogue, search, favourites/compare, contact/enquiry, offers, colour and calculator handoffs implemented. Booking and loyalty UI/API workflows exist; durable database behavior remains pending isolated migration/integration verification |
| 16 | 3D colour studio and visualizers | Adaptive 3D scenes, product viewer, palettes, calculator preview and fallback/reduced-motion behavior implemented; external AI recommendations are not configured |
| 17 | Performance, SEO and accessibility | Responsive checks cover 320, 360, 390, 430, 768, 1024, 1440 and 1920 px; SEO assets, keyboard, reduced-motion, WebGL fallback and error/empty states verified. No external Lighthouse score is claimed |
| 18 | Deployment readiness | Local development remains the current target. Hosting credentials and public deployment are separate work |
| 19 | Final regression and submission | Historical test counts are recorded in [the final test report](FINAL_TEST_REPORT.md); results from this dashboard task will be added to its own report |

## Phase 13J current checkpoint

Migration 009 is applied to the original `gk_traders_paints` schema with the approved checksum. It was rehearsed on a disposable clone and independently checked after application. Migration history for 001–006 remains unknown and those migrations were not stamped. The original admin username is `gk_admin`; its password hash and role were preserved. One active owner and one active admin remain configured. The owner has signed in and signed out locally; credentials were not read. See [Phase 13J report](PHASE_13J_REPORT.md), [username report](USERNAME_AUTHENTICATION_REPORT.md), [migration report](MIGRATION_009_REHEARSAL_REPORT.md) and [final test report](FINAL_TEST_REPORT.md).

## Current local operation

The local storefront and API run at `http://localhost:5173` and `http://localhost:4000`; the admin route is `/admin/login`. Existing source ZIPs and selected screenshots are under `SUBMISSION/`. Do not treat fixture screenshots as live authenticated evidence. Public deployment is separate and is not part of the current task.

## 19 December 2026 admin module checkpoint

This section records the earlier state. The 20 December product-catalogue checks above confirmed that the restricted canonical test account now authenticates and its base integration tests pass. Migration 010 remains unapplied to live and was rehearsed on an isolated copy.

Booking, loyalty, filtered enquiry CSV export, homepage banner editing/publishing and media association flows have been added or completed in the local application. New UI evidence is saved under `docs/screenshots/admin-modules/` and is explicitly fixture-backed. See [database integration](DATABASE_INTEGRATION_REPORT.md), [booking](BOOKING_SYSTEM_REPORT.md), [loyalty](LOYALTY_REWARDS_REPORT.md), and [admin completion](ADMIN_DASHBOARD_COMPLETION_REPORT.md) reports.

The active MariaDB schema has 0 of the 9 feature tables from Migration 010. No authorized TiDB Cloud test endpoint was available for fresh compatibility verification. Dashboard booking/loyalty metrics must remain explicitly unavailable until schema and data are verified.

**The booking and loyalty modules remain unaccepted for live database operation.** Isolated Migration 010, persistence/transaction/conflict/security checks and physical clone restore are documented. The new live logical dump must be restored in isolation before live DDL is considered. TiDB compatibility still needs an authorized test endpoint. The later Colour Studio, visualizer, calculator and catalogue tasks are documented in their own reports.
