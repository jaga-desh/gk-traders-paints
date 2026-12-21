# Admin dashboard guide

## Access and navigation

Open `/admin/login` and sign in with the provisioned username and password. The server checks permissions for every protected route. The responsive navigation exposes Overview, Products, Categories, Brands, Colours, Palettes, Offers, Blog guides, Enquiries, Customers, Inventory, Media, Staff accounts, Business settings, Audit history and My profile according to the signed-in role.

## Overview

The overview reads live database counts and charts for products, categories, brands, published colours, active offers and enquiries. It also shows recorded in-stock and low-stock items only when inventory tracking is configured, booking and loyalty counts only when their tables exist, and recent audit actions without exposing customer details or audit payloads. A missing table is shown as not configured (`—`), not as a zero count. Database failures display a retryable error state.

The dashboard does not estimate sales, revenue, traffic or stock. It does not insert sample records.

## Existing management modules

- Products, categories, brands, colours, palettes, offers and blog drafts support the currently implemented forms and server-side validation. Product variants and packaging options have separate management actions.
- Enquiries support status changes, assignment and internal notes when the management schema is available.
- Inventory adjustments validate quantities, preserve unknown opening balances, and record actor/reason history when the database schema supports tracking.
- Staff management is permission gated. Owner/super-admin protections prevent unauthorized top-level role assignment and last-administrator removal. Password changes and account changes revoke sessions.
- Business settings writes are limited to validated public-safe values. Image and document uploads use protected endpoints and audit records.
- Every administrative route checks the signed-in role on the server. The sidebar is not an authorization boundary.

## Current live limitations

The active MariaDB schema currently has no `bookings`, `loyalty_accounts`, `rewards`, `loyalty_transactions` or `reward_redemptions` tables. Booking creation and public loyalty endpoints therefore remain unavailable; dashboard counts show unconfigured. Do not create test bookings or loyalty members in the live schema. An additive migration requires an isolated rehearsal, compatibility review and its own approval.

Homepage banner management, a booking calendar/rescheduling workflow, loyalty rules and point redemptions, and complete media associations for every supported entity are not enabled. The address remains available in the contact page, footer and maps; the shared top header intentionally omits it.

## Responsive behavior and evidence

The sidebar opens from a labeled mobile navigation button. Tables use keyboard-focusable horizontal scrolling at narrow widths. Fixture screenshots are captured at 320, 360, 390, 430, 768, 1024, 1440 and 1920 CSS pixels in `docs/screenshots/phase-13/`. They are labeled test fixtures and do not represent production records or authenticated live-user sessions.

## Safe operation

Use the isolated database for write testing. Do not use real customer enquiries, bookings or accounts as test records. Never place credentials, password hashes, private notes or customer exports in screenshots, Git or reports. Export customer data only through an authorized, audited workflow; CSV export is not currently enabled.
