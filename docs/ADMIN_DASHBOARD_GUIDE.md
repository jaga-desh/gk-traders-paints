> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Admin dashboard guide

## Routes and current scope

Open `/admin/login` to sign in. Successful in-memory sessions enter `/admin`; direct refresh requires signing in again. The sidebar routes to Overview, Products, Categories, Brands, Colours, Palettes, Offers, Enquiries, Customers, Inventory, Media library, Staff accounts, Business settings, Audit history and My profile. Server permissions are checked independently of the visible navigation.

Overview and list screens are read-only. They use authenticated `/api/admin/dashboard` and `/api/admin/:resource` APIs; search/status/page/pageSize/sort/direction are validated and sorting columns are allowlisted. Tables disclose only selected fields. Password hashes and media storage paths are excluded; settings values are limited to public-safe data. Empty lists are presented as empty, not simulated records. Unavailable schema/access produces a service-unavailable state.

Inventory depends on Phase 13 Migration 008. Until it is separately reviewed and applied, it is intentionally reported as not configured. Media likewise requires its schema marker.

## Responsive behavior

Responsive screenshots are in `screenshots/phase-13/`. The dashboard and login are captured at 320, 360, 390, 430, 768, 1024, 1440 and 1920 CSS pixels. Resource tables use a labeled, keyboard-focusable overflow region on narrow screens. The mobile sidebar is controlled by an accessible button and backdrop. These screenshots use labeled test fixtures, not production data.

## Not available yet

Create/edit/publish/archive actions, bulk operations, detailed record views and upload management are not active. Deep management routes show an unavailable screen until the mutation APIs, required permissions and schema are approved and delivered. Do not treat the dashboard as a full CMS.