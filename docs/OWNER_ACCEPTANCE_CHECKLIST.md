# Owner Acceptance Checklist

Complete this checklist while using the local website. Enter owner credentials only in the local login form. Do not write passwords, recovery codes, tokens or customer private information in this document.

**Build/date:** ____________________  
**Reviewer:** ____________________  
**Owner approval:** ____________________  
**Environment:** ☐ Local ☐ Staging (URL approved separately)  
**Browser/device:** ____________________

For each row, write the observed result and mark exactly one status. `Pending` means not verified; it is not a pass.

| # | Check and steps | Expected result | Actual result / notes | Status (Pass / Fail / Pending / N/A) | Owner initials |
|---:|---|---|---|---|---|
| 1 | Open home page on desktop and mobile | Branding, navigation and page content render; no horizontal overflow |  |  |  |
| 2 | Open public products and catalogue pages | Real published records appear; if none are approved, an honest empty state appears |  |  |  |
| 3 | Search, filter and open a product | Results match entered query and product details; no fabricated price or stock |  |  |  |
| 4 | Open Colour Studio and Room Visualizer | Colour tools load; visualizer stays on its dedicated page and explains image processing |  |  |  |
| 5 | Test calculator with known room dimensions | Area and estimates follow displayed assumptions; unavailable prices remain unavailable |  |  |  |
| 6 | Submit a booking request (only if the test environment is isolated) | Valid request is confirmed as received; conflicting slot is rejected |  |  |  |
| 7 | Open offers and loyalty pages | Active database-backed content appears, or clear empty/unavailable state appears |  |  |  |
| 8 | Use public WhatsApp link | Correct configured business number/message opens only after customer action |  |  |  |
| 9 | Submit contact/enquiry form with valid and invalid values | Clear success for valid values; validation errors for invalid values |  |  |  |
| 10 | Sign in as `gk_owner` privately | Local login accepts the owner's credential and reports no credential in URL/logs | Owner reported dashboard open. Database confirms active owner role and new active session. Credentials were not inspected. | Pass |  |
| 11 | Sign out and revisit admin route | Session is revoked; protected dashboard redirects/rejects access | Owner reported successful sign-out. The most recent owner session is marked revoked; unauthenticated requests to `/api/admin`, `/api/admin/dashboard`, `/api/admin/products`, `/api/admin/settings` and `/api/admin/bookings` each returned HTTP 401. A second older session was observed briefly and later expired; no other session was revoked by this check. | Pass |  |
| 12 | Verify configured idle expiry using isolated sessions | Expired session requires sign-in again | Isolated MariaDB test inserted past-expiry and future-expiry session rows; `databaseSessions.isActive` rejected the expired row and accepted the future row. A supervised 15-minute live idle wait was not performed. | Pass (isolated) |  |
| 13 | Review dashboard metrics | Counts match actual available data; unavailable modules are not shown as invented zero activity | Live dashboard query reports products 0, categories 8, brands 6, offers 0 and enquiries 0. Inventory is not configured. Booking and loyalty are unavailable because live Migration 010 is absent. Recent activity count 8. | Pass |  |
| 14 | Review products, brands and categories | Authorized role can manage permitted records; publication requires approval |  |  |  |
| 15 | Review inventory and history | Known stock changes are audited; unknown quantities are not invented |  |  |  |
| 16 | Review enquiries and CSV export | Permissions and filters apply; export contains authorized records only |  |  |  |
| 17 | Review booking list/calendar | Status/reschedule controls follow permission rules; conflict handling works on an isolated test record |  |  |  |
| 18 | Review offers, banners and loyalty controls | Draft/preview/publication and point operations follow role controls |  |  |  |
| 19 | Review WhatsApp/business settings | Authorized changes validate and persist; public pages reflect saved values |  |  |  |
| 20 | Review staff, security and activity logs | Only permitted role changes are available; sensitive values are not displayed |  |  |  |
| 21 | Try admin dashboard while signed out | Server rejects protected data access; no private data is rendered | Five protected API paths returned HTTP 401 with no credentials. | Pass |  |
| 22 | Keyboard-only navigation and reduced-motion setting | Focus is visible; controls can be reached; motion is reduced where requested |  |  |  |
| 23 | Inspect browser console/network during primary flows | No unhandled browser errors; failed dependencies show usable messages |  |  |  |
| 24 | Confirm SEO setup against approved domain (only after approval) | Canonical and sitemap use the exact HTTPS origin; admin/API/private routes are excluded |  |  |  |
| 25 | Review password-management workflow without sharing credentials | Password entry stays local/private; policy and confirmation are enforced; perform a password change only when owner-authorized |  |  |  |

## Current local verification

- The owner opened the live dashboard and later confirmed sign-out. The latest owner session is revoked. An earlier session expired naturally; no additional live session was revoked by the check.
- Dashboard aggregates were read through the dashboard query service from MariaDB on port 3306. No session token or customer record was read.
- Five unauthenticated protected routes returned HTTP 401. The isolated MariaDB probe passed 29/29 integration checks, including 11 owner cases and a database session-expiry assertion. The probe also verified an independent restart, offline copy, account/grant restoration, and live-baseline equality.
- Live CRUD writes were not made. Booking, loyalty and banner functions remain unavailable on live MariaDB until Migration 010 receives separate approval and is applied. Other modules were tested only with isolated test records. A live idle wait and hands-on owner/admin/staff CRUD acceptance remain unperformed.

## Sign-off

- Unresolved failures/blockers: __________________________________________________________
- Data/products approved for publication: ________________________________________________
- Owner acceptance decision: ☐ Accepted locally ☐ Accepted with listed limits ☐ Rejected
- Owner signature/name: ______________________________ Date: ____________________________
- Technical reviewer: __________________________________ Date: ____________________________

Do not use live customer records to test booking, loyalty, enquiry or export workflows. Use a separately authorized isolated test environment.

## Superseding status — 20 December 2026

The exact logical dump restore, migrated API workflows, restart persistence and rollback passed on disposable port 43324; evidence is in [logical-restore-migration010-result.json](screenshots/database-rehearsal/logical-restore-migration010-result.json). The latest DB suite is 17 passed, 11 skipped and 1 failed; the configured legacy test schema lacks `admin_sessions`, and owner tests remained guarded. Current live liveness is HTTP 200 and readiness is HTTP 503. A read-only startup attempt for the privileged grant inventory failed with MariaDB Aria recovery and missing `mysql.plugin` errors. No repair or live DB changes were made. This checklist is **not fully accepted**: hands-on module review, current owner integration tests and privileged account/grant comparison are pending.
