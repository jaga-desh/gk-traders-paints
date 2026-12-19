# G.K. Traders Paints — Final Project Report

**Workspace:** `D:\G K paints`  
**Review date:** 19 December 2026  
Local demonstration, source submission and verified TiDB Cloud database. Public hosting is pending.

## Abstract

G.K. Traders Paints is a responsive storefront for discovering paint products, exploring colours, estimating paint quantities and contacting the shop. The project combines an accessible React interface, a database-backed Express API, MariaDB and TiDB Cloud persistence and adaptive Three.js scenes. A protected admin workspace supports catalogue and business operations. The implementation favors verified store data and clear empty/error states over invented offers, products or customer activity.

## Objectives and results

| Objective | Result |
| --- | --- |
| Responsive branded storefront | Implemented and checked at mobile, tablet and desktop widths |
| Product discovery | Catalogue, categories, search, filters, sorting, favourites, comparison and product details implemented |
| Colour and estimating tools | Colour gallery, palettes and multi-mode paint calculator with saved/exportable estimates implemented |
| 3D presentation | Reusable adaptive paint scenes, product viewer, reduced-motion and WebGL fallbacks implemented |
| Customer contact | Database-backed enquiry flow and confirmed telephone/address details implemented; optional integrations depend on configuration |
| Administration | Role-protected dashboard and management workflows implemented; live owner identity setup remains an operator action |
| Database | Original MariaDB is healthy; Migration 009 is recorded with the approved checksum and readiness returns HTTP 200 |
| Hosting | Private GitHub and TiDB Cloud configured. Render and Vercel sign-in pending. |

## Technology and architecture

- **Frontend:** React, React Router, Vite, CSS modules/stylesheets, Lucide icons and Three.js via React Three Fiber.
- **Backend:** Node.js 24, Express, Zod validation, bcrypt password hashing, JWT-backed sessions, rate limiting, Helmet and mysql2.
- **Data:** MariaDB 10.4.32 with SQL schema, additive migration scripts, restricted runtime account and a separate administrative migration path.
- **Verification:** Vitest/Supertest, Playwright, ESLint, Vite production build and production smoke runner.

The browser calls the Express `/api` routes. Public read models return only published products, offers, colours, palettes and guides. Administrative writes require authenticated roles and server-side permissions. Three-dimensional scenes remain progressively enhanced: accessible HTML controls and static artwork remain available when WebGL is unavailable or motion is reduced.

## Implemented capabilities

### Public website

- Responsive navigation, route-aware pages, page titles and metadata.
- Product catalogue and category views with search, multi-filtering, price range, sorting, pagination and URL state.
- Product details, variants, images, documents, product comparison, locally stored favourites and enquiry context.
- Colour gallery, synchronized colour inputs, palettes, shade details and downloads.
- Paint calculator modes for walls, rooms, ceilings and direct area, with deductions, coats, primer, pack/cost estimates, saved estimates and JSON/CSV exports.
- Offers and offer details with expiry handling, coupon actions and saved offers.
- Contact enquiry flow, confirmation only after API persistence, validation, FAQ, phone actions and optional Maps/WhatsApp links when configured.
- Database-backed painting guide listing and detail route with an honest empty state when no guide is published.
- Adaptive 3D scenes, paint models and fallback artwork.

### Admin workspace

- Protected username/password login and role authorization.
- Dashboard metrics, catalogue/product/category/brand/colour/palette/offer/blog management, enquiries, customer views, inventory, media, business settings, staff and audit views.
- Validation, permission-denial handling, session revocation and audit records in the backend architecture.
- Blog administration now writes to the actual legacy-compatible `blog_posts.is_published` field; public reads no longer assume a `status` column.

## Confirmed business information

- **Name:** G.K. Traders Paints
- **Tagline:** Colouring your world with trust
- **Brand statement:** Your Trust. Our Pride.
- **Phone:** 7010499526; 9123501787
- **Address:** 15/5C, Rajiv Gandhi Nagar, Sivakasi Main Road, Opposite Cotton Research Centre, Srivilliputhur – 626125.

No email was invented. The phone numbers are not treated as WhatsApp numbers unless that integration is explicitly configured.

## Database and identity state

- Original MariaDB: loopback `127.0.0.1:3306`, schema `gk_traders_paints`, MariaDB 10.4.32.
- API liveness and database readiness both return HTTP 200.
- Migration 009 (`009_username_authentication.sql`) is recorded with the approved SHA-256 `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`.
- Migrations 007, 008 and 009 have verified markers. Historical migrations 001–006 remain unknown/not recorded in the live database; they were not stamped.
- A protected full backup and logical export were verified; the physical backup was restored and rehearsed on a loopback-only disposable clone.
- The live Migration 009 change added the nullable username field/unique index and made email optional. Existing user data, other table checksums, account count and grants were independently compared with the restored migrated clone. The temporary migration account was removed.
- The operator confirmed `gk_admin` and `gk_owner`. A target-guarded, audited local CLI assigned `gk_admin` to the sole active admin account; its password hash and role were preserved. Owner display name `GK` and username `gk_owner` are confirmed; first-owner provisioning and supervised login remain pending the operator's local masked password entry.

## Cloud verification

The isolated TiDB run passed 12 checks, including restricted access, owner concurrency, protected dashboards, inventory, management lists, media persistence and enquiries. The production schema contains only reference data, permission definitions and verified migration markers. A production-mode Express process tested locally returned HTTP 200 for health and readiness against TiDB.

## Known limitations and release gates

- The admin login UI is available at `/admin/login`; the existing account is assigned `gk_admin`, but supervised sign-in with its unchanged password remains pending.
- First-owner creation is approved for `GK` / `gk_owner` and awaits local masked password entry. No public owner registration endpoint exists.
- [Private GitHub source](https://github.com/jaga-desh/gk-traders-paints) and [TiDB Cloud](ARCHITECTURE.md) are configured. Hosting sign-in and an end-to-end public smoke test remain outstanding.
- Online painter booking and loyalty redemption are not connected to a persistence service. AI recommendations require an external service/key that has not been configured. These are not represented as functioning services.
- No public painting guide is currently published. The guide page shows a real empty state.
- Product/offer availability depends on approved database records; the UI preserves useful empty states and does not fabricate stock or promotions.
- Production deployment still requires environment secrets, HTTPS/proxy settings, approved public content and owner/admin authentication verification.

## Verification references

See the [final test report](FINAL_TEST_REPORT.md), [deployment guide](DEPLOYMENT_GUIDE.md), [user manual](USER_MANUAL.md), [admin manual](ADMIN_MANUAL.md) and [submission checklist](FINAL_SUBMISSION_CHECKLIST.md). Important screenshots are in `SUBMISSION/screenshots/`.


## Local blog publishing

The original local runtime has SELECT only on blog_posts. Demonstrate the public guide list locally. Blog creation and publishing were verified in the isolated cloud schema. Local permissions have been preserved.
