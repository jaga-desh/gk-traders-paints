# Advanced Paint Calculator Report

**Workspace:** `D:\G K paints`  
**Verification date:** 2026-12-19

## Audit and changes

The existing calculator already supported single-wall, room, multiple-wall, ceiling, multiple-room and direct-area calculations; metric/feet conversions; opening deductions; independent paint and primer coverage; wastage; pack optimization; costs; local estimate saving; CSV/JSON export; browser print-to-PDF; WhatsApp sharing; and Colour Studio handoff. The existing Room Visualizer handoff and 3D preview were preserved.

This continuation adds a surface/material selector, published brand/category product filters, explicit coverage-unit parsing, and safer product switching. When a selected product has no explicit recognized coverage or no recorded litre packs, those values remain unavailable. Generic planning packs remain available for manual estimates and are labeled as unconfirmed. Product base price is never interpreted as a per-litre price.

Optional additional material lines calculate wall putty (kg), waterproofing coating (L), wood coating (L), and metal coating (L) from the current net area. Each line requires explicit user-entered coverage, coats and wastage; an optional unit price then supplies a material cost. These values are not presented as verified manufacturer values. Primer remains a separate optional calculation.

Administrator settings now support validated wastage defaults, labour cost per square metre, tax percentage and estimate disclaimer through the existing `business_settings` table and settings authorization/audit path. No database schema migration or cloud database change was made. Product administrators already have audited fields for product coverage, packaging, and price.

WhatsApp and print summaries now include the selected surface, area deductions, coats, coverage, quantity, extra materials, package plan, total when computable, and colour. A customer action is still required before WhatsApp opens. Print / Save PDF uses the browser print dialog.

## Live data availability

The local public products API returned zero published products at verification time, with zero products carrying coverage, price, or pack-size data. Product selection behavior was tested with isolated Playwright fixtures. No economy/standard/premium comparison is shown because there is not enough live verified product, coverage and price data. The calculator keeps unconfigured prices unavailable.

No real customer records, catalogue records, account data, cloud databases, paid services, or external APIs were changed or used.

## Fresh verification

- Unit: **153/153 passed**.
- Full Playwright run after updating the stale label expectation: **138/138 passed**.
- Focused calculator browser regression: **10/10 passed**.
- ESLint: passed with zero warnings.
- Production build: passed. Vite reported a bundle-size advisory for an existing chunk above 500 kB.
- Production smoke (rerun after final code changes): passed; API health **200**, readiness **200**, browser errors **0**.
- Dependency audit: **0 vulnerabilities**.

The full Playwright run included the existing suite and both new calculator browser tests. No test was skipped.

## Screenshots

![Advanced calculator desktop](screenshots/advanced-calculator/desktop.png)

![Advanced calculator mobile](screenshots/advanced-calculator/mobile.png)

## Limitations

Product comparisons require multiple published products with explicitly compatible surface, coverage, pack and price data. Those records were absent from the live catalogue in this verification. Actual job conditions, application tools, substrate condition and product-specific instructions can change consumption. A calculator estimate is not a final quotation or promise of stock, price, tax treatment, or coverage. Use current product labels and confirm details with the store.
