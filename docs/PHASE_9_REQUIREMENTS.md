# Phase 9B Advanced Calculator Requirements

This file preserves the approved Phase 9B request and acts as its implementation and acceptance checklist. Verified product data remains the only source for product specifications. Manual inputs and illustrative sizes are labelled as such.

## Scope and preservation

- [x] Continue in the original `D:\G K paints` workspace; do not create a duplicate project.
- [x] Preserve the existing calculator route, room fields, deductions, ceiling, unit conversion, coverage, coats, allowance, cost, 3D preview, illustration slider, WebGL/reduced-motion fallback and Phases 1–8.
- [x] Preserve database, authentication, API limits, environment, records, working Git changes and migrations 002–004. No estimate database tables.

## Six calculation modes

- [x] Single wall: width × height × identical-wall quantity.
- [x] Complete room: 2 × (length + width) × height, plus optional length × width ceiling.
- [x] Multiple walls: independently named and dimensioned walls, quantity, add/duplicate/remove, combined net area and associated deductions.
- [x] Ceiling only: length × width.
- [x] Multiple rooms: add, rename, edit, duplicate/remove rooms, room-specific ceiling and deductions, individual and total area.
- [x] Direct surface: entered area and unit.
- [x] Accessible tab selection; dimensions remain in project state when changing modes.

## Surface deductions and material quantities

- [x] Repeatable opening deductions with description, width, height, quantity and surface/room association.
- [x] Deduction area = width × height × quantity; reject invalid or over-surface deductions with an accessible alert.
- [x] Optional primer uses its own coverage, coats, allowance and optional price; paint and primer quantities remain distinct.
- [x] Paint litres = net area × paint coats ÷ paint coverage × (1 + paint wastage/100). Primer uses the corresponding independent values.
- [x] Numeric validation prevents zero/negative dimensions, invalid counts/coverage/prices/units and non-finite output.

## Packaging and cost

- [x] Bounded decimal-safe packaging optimizer supports default illustrative sizes 0.5, 1, 2, 4, 5, 10 and 20 litres and custom sizes.
- [x] Optimize minimum excess, then minimum container count; show requirement, combination, purchase volume and leftover. Sizes are expressly illustrative unless verified product data confirms them.
- [x] Optional per-litre paint and primer, per-container pack prices, user-entered labour and other charges.
- [x] Show paint and primer consumption costs separately from recommended pack cost. Prefer actual pack cost for total when every recommended pack has a supplied price; otherwise use consumption cost. No rate, tax, discount or price is fabricated.
- [x] INR formatting and quantity estimates remain available without prices.

## Visualization and integrations

- [x] Reuse `CalculatorScene`, `PaintFill3D` and adaptive scene infrastructure; reflect colour and calculated fill. Keep the manual visual slider separate from calculations.
- [x] Keep accessible HTML numeric outputs, static/WebGL and reduced-motion behavior.
- [x] Select illustrative colour, display name/HEX and approximation disclaimer, open Colour Gallery and return with selected HEX while restoring estimate state.
- [x] Read published products from the existing products API. Display coverage, sizes, surface and price as unavailable when absent; retain manual mode during database outage.
- [x] Contact action supplies estimate name, rooms, area, paint/primer amounts, colour, selected product and cost to an editable draft. No submission is simulated. WhatsApp appears only when configured verified contact data exists.

## Estimate management and export

- [x] Local estimate create/save/open/rename/duplicate/delete/reset; data includes ID/name, full state, dimensions/surfaces/deductions, product/colour, coverage/coats/primer/wastage/packs/prices and timestamps.
- [x] Validate data before opening and tolerate malformed or unavailable localStorage.
- [x] Browser print dialog is labelled Print / Save PDF; actual JSON/CSV downloads, copy summary and native sharing fallback are provided.
- [x] Printable report includes G.K Traders Paints identity, name/date, dimensions, areas/deductions, coverage/coats, quantities, packaging, cost, colour and disclaimers.

## Acceptance

- [x] Required metric arithmetic: 5 m × 4 m × 3 m room, 4 m² deductions, coverage 10 m²/L, two coats and 10% waste gives gross walls 54 m², net 50 m², base 10 L and final 11 L.
- [x] Additional tests for all modes, rooms/walls, deductions, primer, packaging, costs, conversion, saved estimate validation and invalid input.
- [x] Complete full test/build/lint/production-smoke run against the final Phase 9B implementation and report actual counts in the Phase 9 report.
- [x] Capture and inspect mode, deduction, primer, packaging, cost, colour, saved estimate, print, validation and database states, plus eight viewport widths and WebGL fallback.

## Visual and documentation requirements

- [x] Use the existing Colour Carnival palette, typography, paint patterns and responsive shell. No room or furniture photography.
- [x] Update Phase 9 report, calculator guide, roadmap, QA checklist, design system and artwork notes.
- [x] Preserve screenshots in `docs/screenshots/phase-9/` and record each final accepted state in the Phase 9 report.

## Approved requirements source

The source is the user-provided pasted text named “G.K TRADERS PAINTS — APPROVED — PHASE 9B ADVANCED CALCULATOR COMPLETION,” received in this development session. This checklist retains all requested feature groups and acceptance constraints in the project.
