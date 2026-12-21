# WhatsApp Integration Report

## Implementation

The public WhatsApp number is configured centrally as `917010499526` (displayed as `+91 7010499526`). Shared defaults for the number and enquiry messages live in `shared/whatsapp.js`. Backend public settings combine those defaults with validated environment and database overrides.

Authorized administrators with the existing `settings:write` permission can enable or disable WhatsApp, change the number, edit both message templates, and open test links for general and product messages. The existing `/admin/settings` endpoint validates and transactionally stores these values in `business_settings` and records the update in the existing audit log. Invalid or empty numbers are rejected. No new database migration was required.

The floating WhatsApp action is rendered by the public layout on public routes. It uses the green WhatsApp mark, keyboard focus styling, a hover/focus tooltip, motion reduction support and a safe-area-aware bottom-right position. The existing mobile navigation remains usable; the redundant WhatsApp label was removed from the narrow top information strip, and the header action becomes icon-only at intermediate widths.

General enquiry links use the configured general message. Product details use the published product name and brand plus the customer selected size and colour. Missing selections are represented in the message template. The calculator result link includes the current estimate details, and Home, Products, Contact, Offers and Booking provide relevant enquiry actions. WhatsApp links open through `wa.me`, allowing the browser or device to choose WhatsApp or WhatsApp Web.

Every link requires a customer click. The site does not send messages automatically and does not use a paid WhatsApp API. Contact address, footer details, and the verified Maps integration remain intact. No address database fields or records were changed.

## Verification

- Unit tests: **129 passed**.
- WhatsApp browser tests: **5 passed**, covering every requested route, message encoding, selected product values, disable behavior, admin previews/settings save payload, and mobile/tablet/desktop screenshots.
- Full Playwright suite: **127 passed**.
- Focused WhatsApp browser suite rerun after the tooltip accessibility check: **5 passed**.
- ESLint: passed.
- Production build: passed.
- Database schema: unchanged; existing business settings persistence is reused.
- Actual local settings response: enabled `true`, number `917010499526`; API liveness/readiness: HTTP 200/200.
- Actual local desktop/mobile viewport checks: 60 × 60 px, 24 px bottom/right, visible, no browser console errors.
- Deployment and GitHub push: not performed.

Responsive screenshots are saved in [`docs/screenshots/whatsapp/`](screenshots/whatsapp/): `home-mobile.png`, `home-tablet.png`, and `home-desktop.png`.

## Local Website Visibility Investigation — 2026-12-19

The actual `localhost:5173` page initially had no floating link, although the shared `.floating` container was mounted and the browser reported no JavaScript or console errors. The live API returned database-backed contact details but omitted `whatsapp` and `whatsappEnabled`. A read-only check found no WhatsApp override in `business_settings`; the local `BUSINESS_WHATSAPP` environment value was blank. Current source code already had a centralized default, but the API process serving port 4000 had been started before that code was present. With no number in its response, `WhatsApp` correctly returned no link.

Restarting the local API with the existing source restored the default settings response: number `917010499526`, enabled `true`. API liveness and readiness both returned HTTP 200. No database rows were changed. Browser verification on the running site confirmed the floating link and `wa.me/917010499526` target, with no console or page errors.

The button is now 60 × 60 px, fixed 24 px from the viewport edges (plus safe-area inset where applicable), green `#25D366`, white icon, and stacking level 30. The Contact page no longer hides it when a form field receives focus. The back-to-top control stacks separately with a 12 px gap when visible. The shared icon also has an explicit size in the header.

Actual local screenshots: [`local-live-desktop.png`](screenshots/whatsapp/local-live-desktop.png) and [`local-live-mobile.png`](screenshots/whatsapp/local-live-mobile.png). The report is local evidence only; no deployment was performed.
