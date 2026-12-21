# Website UI Audit Report

**Workspace:** `D:\G K paints`  
**Audit date:** 2026-12-19  
**Environment:** local development website; admin display modules use isolated browser fixtures for UI tests.

## Scope and method

Reviewed the public page families (home, About, product and category discovery, product details, Colour Gallery, Paint Calculator, Offers and offer details, Contact, Room Visualizer, booking, loyalty, blog, catalogue, privacy and terms) and the admin login, dashboard, navigation, data modules, editors, forms and tables.

An additional browser viewport probe visited 19 public route patterns at 320, 360, 390, 430, 768, 1024, 1440 and 1920 pixels (152 route/width checks). Document and body widths stayed within the viewport and there were no browser page errors. The off-canvas Contact honeypot input and short-lived lazy-route placeholders were identified as intentional/non-visible and were not treated as UI defects. Existing responsive Playwright coverage was also run across the public and admin page families.

## Confirmed issues fixed

### Offers: floating WhatsApp covered the featured link at tablet width

At 768px, the fixed WhatsApp action overlapped the right-aligned “View All Offers” link. The featured link now reserves 84px of right-side clearance between 701px and 960px; at mobile widths it returns to the normal stacked alignment. The page colours and floating WhatsApp action remain unchanged.

### Paint Calculator: multi-wall deduction field was constrained to one grid column

The deduction editor was being placed in one quarter of the wall card on desktop. Its inputs extended beyond that narrow cell, crowding the area label and duplicate/remove controls. Wall area and deduction panels now span the full card width; duplicate/remove controls occupy balanced half-width columns. Existing room layouts are unchanged.

## Layouts reviewed

- Public navigation, footer alignment, hero artwork and page section spacing.
- Product/category grids, product cards, search and filters.
- Forms, booking/enquiry controls, selects and text areas.
- Floating WhatsApp and back-to-top controls, including the Room Visualizer’s contextual WhatsApp controls.
- 3D scenes, image previews, responsive fallbacks and clipping boundaries.
- Admin login, mobile navigation drawer, dashboard metrics/charts, product/user editors, data tables and module forms.
- Paint Calculator section spacing, button wrapping, deductions, material forms and summary/actions.

Existing CSS already provides responsive wrapping, minimum-width protection and 24px separation between the calculator's major sections. Only the two reproducible defects above required further changes. Admin data tables intentionally use a horizontally scrollable table container on narrow screens rather than expanding the page width.

## Before and after evidence

Screenshots use isolated browser fixtures where indicated; they are visual test data, not live promotions or customer records.

### Offers at 768px

Before: [offers WhatsApp overlap](screenshots/website-ui-audit/before-offers-whatsapp-768.png)  
After: [offers spacing corrected](screenshots/website-ui-audit/after-offers-whatsapp-768.png)

### Multi-wall calculator at 1440px

Before: [deduction editor constrained to one grid column](screenshots/website-ui-audit/before-multiple-wall-deduction-1440.png)  
After: [deduction editor spans the wall card](screenshots/website-ui-audit/after-multiple-wall-deduction-1440.png)

## Verification

- Responsive viewport tests: passed at **320, 360, 390, 430, 768, 1024, 1440 and 1920px**.
- Full Playwright regression: **138/138 passed**, no failures.
- Unit tests: **153/153 passed**.
- ESLint: passed with zero warnings.
- Production build: passed. Vite reports an existing bundle-size advisory for a chunk above 500 kB.
- The targeted Offers 768px and multi-wall deduction Playwright tests passed after their CSS fixes.
- No backend, database, authentication, deployment or feature logic was changed.

## Changed files

- `frontend/src/pages/Offers/offers.css`
- `frontend/src/pages/PaintCalculator/calculator.css`
- `docs/WEBSITE_UI_AUDIT_REPORT.md`
- `docs/screenshots/website-ui-audit/` (before/after evidence)

No deployment or GitHub push was performed.
