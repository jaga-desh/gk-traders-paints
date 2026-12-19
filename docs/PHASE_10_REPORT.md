# Phase 10 - Premium Interactive 3D Offers Page

**Local development status: implemented and verified, 17 December 2026.** Work remained in the original `D:\G K paints` workspace. Phase 11 was not started.

## Delivered

The `/offers` placeholder is now a premium Colour Carnival page with the approved hero copy, one adaptive OfferScene, original decorative gifts and paint elements, a static/reduced-motion fallback, featured offers, reusable cards, status badges, verified countdowns, URL-synced search/filters/sorts, responsive filter panel, local saved offers, public sharing and accurate empty/outage states. `/offers/:slug` supports direct navigation, terms, eligibility, applicable catalogue records, active coupon copying and an editable Contact enquiry draft. The homepage offers preview uses the same active featured repository. Product details show linked active offers; the calculator can carry a verified offer reference into a quote draft without changing an indicative cost.

The backend adds `GET /api/offers`, `GET /api/offers/:slug` and `GET /api/offers/:slug/products`. All external query fields are bounded and validated, SQL values are parameterized, sorts are allowlisted, and unpublished records are excluded. Active offers use the UTC interval from start inclusive to end exclusive; upcoming offers require explicit public preview. Published expired offers remain viewable but do not expose an active coupon. The browser displays dates in Asia/Kolkata. Percentage and fixed discounts use separate units. No fictional offer, price, coupon, timer or stock value was added to the live database.

The additive `005_offers.sql` migration supplies the missing slug, classification, discount, coupon, terms, featured, preview and product/brand/category link fields. Existing rows remain intact; legacy published rows keep their existing publication and date rules and receive a stable `offer-{id}` slug. The migration was **not applied locally** because MariaDB readiness remains HTTP 503. No database was reset, no files were deleted, and dependencies were not reinstalled.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | **89/89 passed** across 13 files; includes offer status boundaries, publication filtering, input validation, linked facets, SQL parameter binding, coupon visibility, public URL validation and display rules. |
| ESLint | Passed with zero warnings. |
| Production build | Passed with Vite 8.4.4; OfferScene remains a lazy chunk. |
| Complete Playwright regression | **94/94 passed**, including all 76 existing browser tests and 18 new Phase 10 tests. |
| Combined automated tests | **183/183 passed** (89 unit + 94 browser). |
| Production smoke | Passed; zero browser errors. Production API liveness 200, readiness 503. |
| Development servers | Reused the existing frontend listener on `::1:5173` and API listener on `127.0.0.1:4000`; frontend HTTP 200, API liveness HTTP 200, readiness HTTP 503. No duplicate development server was started. |

The normal command helper still returns `helper_unknown_error: setup refresh had errors` for a simple `Get-Location`. The authorized elevated command route executed the project checks successfully. Full Playwright first exposed an older empty-catalogue fixture that did not mock the new Offers route. That fixture was extended, its console assertion was preserved, and the complete final run passed.

## Visual acceptance

All eight required responsive screenshots were captured and inspected: `offers-320.png`, `offers-360.png`, `offers-390.png`, `offers-430.png`, `offers-768.png`, `offers-1024.png`, `offers-1440.png` and `offers-1920.png`. The browser asserted exact viewport width with no horizontal overflow and no page errors at each width. The 320 px layout keeps a single readable card column; tablet filters collapse; desktop shows the sidebar and two-card grid. All eight screenshots show an on-image **isolated test fixture** banner, and no fixture promotion was inserted into the store database.

Additional captures in [screenshots/phase-10](screenshots/phase-10/) cover the static and live 3D hero, featured cards, search/filter panel, detail, countdown, coupon, saved offers, product integration, calculator reference, Contact draft, mobile filter panel, expired offer, empty state, database outage and WebGL fallback. The live 3D capture showed bucket, paint, brush, roller and decorative gifts inside the hero stage. These captures were reviewed for clipping, overlap, legibility and accurate fixture labels. The outage capture shows a working page with an independent featured availability message, retry and Contact action.

## Remaining external work

Real promotion acceptance requires a reachable MariaDB, reviewed application/migration credentials, application of migration 005, approved store promotions with checked terms/eligibility/assets, and a verified public HTTPS site URL for sharing. No claim about active real store offers is made while readiness is 503. Physical-device, Safari and Firefox checks and final business/content sign-off remain outside local automated acceptance. The Phase 10 code is read only for customers; administrative offer editing was not added.

See [approved requirements](PHASE_10_REQUIREMENTS.md), [Offers Page Guide](OFFERS_PAGE_GUIDE.md), [API Documentation](API_DOCUMENTATION.md) and [QA Checklist](QA_CHECKLIST.md).
