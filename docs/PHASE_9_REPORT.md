# Phase 9B - Advanced Interactive 3D Paint Calculator

**Status: complete and locally verified, 17 December 2026.** Phase 10 has not started.

## Delivered

The original `/calculator` route now supports six project modes: single wall, complete room, multiple walls, ceiling only, multiple rooms, and direct area. It retains the existing feet/metres conversion, deductions, optional ceiling, coverage and coats, wastage allowance, interactive 3D preview, illustrative fill slider, reduced-motion behavior and WebGL fallback.

Users can name and edit walls and rooms, add/duplicate/remove them, and record surface-specific opening deductions. Primer has independent coverage, coats, allowance and optional cost. An illustrative decimal-safe pack optimizer minimizes leftover volume and then container count; users may add sizes and enter container prices. The cost summary separates paint and primer consumption, priced packaging, labour and additional charges.

Published products and verified shades use the existing read-only APIs. Missing product or shade data leaves manual estimates available. Illustrative colour selection and Colour Gallery handoff preserve the current estimate and return with the selected HEX. Estimates can be saved, opened, renamed, duplicated, deleted, reset, printed, downloaded as JSON/CSV, copied and shared. Get a Paint Quote opens an editable Contact draft without submitting it.

## Calculation rules and limits

Paint litres = net paintable area x coats / entered coverage per litre x (1 + allowance/100). Primer uses its own entered coverage, coats and allowance. The required metric acceptance case is 5 m x 4 m x 3 m room, 4 m2 of deductions, coverage 10 m2/L, two coats and 10% allowance: 54 m2 gross walls, 50 m2 net, 10 L before allowance and 11 L final.

The pack size list is illustrative unless a published product record confirms it. A recommended-pack cost is calculated only when every recommended container has an entered price. Otherwise the total can use the entered per-litre consumption cost. No store rates, taxes, discounts or labour prices are assumed. Digital colours are approximate and require a physical sample.

No database schema, migration, account or store data was changed. The live API remained available while its database readiness endpoint returned 503; successful product and shade integration was verified with isolated browser fixtures.

## Verification - 17 December 2026

- Unit tests: **73/73 passed** across 11 files, including the Phase 9B calculator arithmetic, modes, deductions, primer, packaging, costs, conversions and estimate validation.
- ESLint: **passed** with zero warnings.
- Production build: **passed** with Vite 8.4.4; the calculator scene is emitted as a lazy-loaded chunk.
- Full Playwright suite: **76/76 passed**. This includes the eight Phase 9B scenarios, legacy calculator behavior, all eight calculator viewport widths, reduced-motion and live 3D rendering, Phase 8 acceptance, routes, catalogue interactions and 3D recovery.
- Combined unit and browser tests: **149/149 passed**.
- Production smoke: **passed**; home/About, catalogue and categories, reduced-motion fallback, unavailable feeds and production `/dev/3d` 404 verified with **zero browser errors**.
- Existing local servers were reused: frontend `localhost:5173` HTTP 200; API liveness HTTP 200; database readiness HTTP 503. Exactly one existing listener was found on each port; no duplicate server was started.
- The standard command helper returned `helper_unknown_error: setup refresh had errors`. The authorized elevated command path worked for project checks.

## Visual acceptance and screenshots

Phase 8 screenshots were reviewed across all eight saved widths (320, 360, 390, 430, 768, 1024, 1440 and 1920 px), plus its mobile filter drawer, palette editor and database-unavailable state. The gallery remained within the viewport; the drawer controls, palette editor and unavailable-state messaging were visible. Phase 8 acceptance is complete.

Phase 9 screenshots were regenerated and reviewed at the same eight widths. Browser assertions confirmed no horizontal overflow. The mode, multiple-wall deduction, multiple-room, primer/packaging/cost, verified product/shade, catalogue outage, saved estimate and printable report, Contact draft, validation, live 3D and static fallback captures are in `screenshots/phase-9/`. Layouts follow the existing Colour Carnival palette and site shell; the 320 px calculator remains a single readable column. Mobile hero spacing keeps the fill slider clear of the Start planning action, and the coverage prompt fits narrow inputs.

## Files and follow-up limits

- Detailed approved scope: [Phase 9B requirements](PHASE_9_REQUIREMENTS.md)
- User instructions: [Paint Calculator Guide](PAINT_CALCULATOR_GUIDE.md)
- Screenshot inventory: `screenshots/phase-9/`
- Local estimates remain in browser storage; no server-side estimate records are created.
- Live database, client-approved manufacturer coverage/pricing, approved business contact details and physical-device/browser checks remain unavailable or outside this phase.

Phase 10 has not started.
