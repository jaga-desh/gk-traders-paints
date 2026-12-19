# Phase 11 — Premium Contact, Maps and WhatsApp

**Local implementation and verification complete.** Work stayed in the original `D:\G K paints` workspace. Phase 12 was not started.

## Delivered

- Replaced the Contact placeholder with the Colour Carnival `/contact` page: lazy ContactScene, paint bucket/brush/roller/splash/message artwork, static fallback, verified business actions, hours, enquiry form, map area and FAQ.
- Added strict client and server enquiry validation, ten enquiry types, context summaries, progressive project fields, accessible inline errors and focus, request disabling, manual retry and preserved form input.
- Implemented `POST /api/enquiries`, five-per-15-minute route limiting, a honeypot, unique request-key idempotency, published product/offer checks, controlled errors and confirmation references after insertion.
- Added additive `006_enquiries.sql`; it preserves old enquiry rows and extends existing contacts with a unique public reference, idempotency data, channel/type, project context and optional offer link.
- Extended the existing public `GET /api/settings` allowlist for contact details, address fields, business hours, Maps, paired coordinates, social links and timezone. Added server-side validation and a matching [Business Settings Guide](BUSINESS_SETTINGS_GUIDE.md).
- Added safe `tel:`, `mailto:`, reviewed WhatsApp links, a conditional global WhatsApp action and a restricted Google Maps iframe. No customer location is requested.
- Kept product, Colour Gallery, calculator and offer handoffs. Calculator details travel in session storage instead of URL parameters. Product and offer IDs are checked against published records during submission.
- Added the full [Contact Integration Guide](CONTACT_INTEGRATION_GUIDE.md), approved [requirements](PHASE_11_REQUIREMENTS.md), API/setup/design/artwork/schema/QA/roadmap documentation, and 24 screenshots.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | **107/107 passed**, 16 files. |
| Complete Playwright regression | **112/112 passed**, including 18 Phase 11 cases and existing calculator/contact handoffs. |
| Combined automated tests | **219/219 passed** (107 unit + 112 browser). |
| ESLint | Passed, zero warnings. |
| Production build | Passed with Vite 8.4.4; ContactScene is a lazy chunk. |
| Production smoke | Passed, zero browser errors. Liveness 200; readiness 503. |
| Responsive browser checks | 320, 360, 390, 430, 768, 1024, 1440 and 1920 px passed with no horizontal overflow or page errors. |

The first complete browser run found an existing calculator handoff assertion that needed room dimensions. The calculator now carries dimensions through session storage. The focused regression passed, then the full suite passed 112/112.

## Screenshots and actual configuration

The required viewport captures and state examples are in [screenshots/phase-11](screenshots/phase-11/). Fixture captures carry an on-image label identifying the isolated test data; no fixture business details or customer submissions were written to the store database.

The current frontend and API listeners each respond successfully: frontend HTTP 200, API liveness HTTP 200, and database readiness HTTP 503. The available configured public business details, real Google Maps location, WhatsApp number, phone, email and opening hours remain empty/unverified. The real Maps embed therefore shows its neutral unavailable state. The test suite uses isolated intercepted fixtures only.

Enquiry persistence is **implemented but not live verified**. Migration `006_enquiries.sql` has not been applied because MariaDB readiness is 503. Previous migrations 002–005 are also pending. No real submission has been made. The fixture-backed browser submission tests confirm that the UI displays success only after receiving a persistence response; they do not claim a store database insert. No approved email provider or recipient is configured, so notification remains pending.

## Release information still needed

Before live contact intake, configure a restricted database account, apply migrations 002–006 through the existing migration process, and confirm the resulting enquiry persistence. The store must provide verified address, phone, WhatsApp, email, weekly/special hours, timezone and approved Google Maps place/embed URLs. Business approval of the privacy notice and final enquiry wording is also required. Physical devices, Safari, Firefox and assistive-technology review remain outside this local browser run.

See [API documentation](API_DOCUMENTATION.md), [setup guide](SETUP_GUIDE.md) and [QA checklist](QA_CHECKLIST.md).
