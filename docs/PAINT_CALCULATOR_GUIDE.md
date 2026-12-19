# Paint Calculator Guide

Phase 9B implementation and verified acceptance results are recorded in the [Phase 9 report](PHASE_9_REPORT.md).

## Modes and formulas

Choose Single wall, Complete room, Multiple walls, Ceiling only, Multiple rooms or Direct area. Use metres or feet. Wall dimensions are multiplied in the selected length unit; computed area and coverage use that unit squared.

- Single wall: width × height × quantity.
- Complete room: 2 × (length + width) × height, plus length × width when ceiling is included.
- Multiple walls: sum of each wall's width × height × quantity.
- Ceiling: length × width.
- Multiple rooms: sum each room's wall area, optional ceiling and room-specific net deductions.
- Direct area: customer-entered surface area.
- Each opening deduction: width × height × quantity. Deductions cannot exceed the associated room, wall or surface.
- Paint litres: net area × coats ÷ paint coverage per litre × (1 + paint allowance/100).
- Primer litres: net area × primer coats ÷ primer coverage per litre × (1 + primer allowance/100).

The conversion factor is 1 m = 3.280839895 ft, and square measures use its square (approximately 10.763910417). Switching units converts existing lengths, areas, coverage and openings.

## Packaging and costs

Default pack sizes (0.5, 1, 2, 4, 5, 10 and 20 L) are illustrative. Users can turn sizes on/off or add decimal sizes. The bounded optimizer minimizes leftover volume, then container count. It does not imply inventory.

Consumption cost is calculated litres × entered per-litre price. Recommended-pack cost is shown only when a price has been supplied for every recommended size. The total uses pack cost when complete; otherwise it uses consumption cost. Primer, labour and additional charges are itemized. No tax, discount, labour rate or store price is assumed.

## Data, colour and estimates

Published products and verified shades are loaded from the existing read-only APIs. Missing fields remain unavailable; manual mode still works when the database is offline. Colour Gallery handoff stores calculator state locally and returns with the selected HEX. Digital colours are approximate and require physical confirmation.

Estimates are kept in this browser's localStorage. Opening checks the stored schema. Browser Print / Save PDF opens the print dialog; select Save as PDF there. JSON and CSV are downloads. Copy and browser share actions transfer the current summary. Get a Paint Quote opens an editable Contact draft, without submitting it.

## Accessibility and limits

Mode tabs, labeled fields, validation alerts, HTML numeric results, keyboard-accessible actions and an independent illustration slider are provided. The slider changes only the paint visualization. The 3D scene uses the existing reduced-motion and WebGL fallback behavior. Verify product coverage, packs, surface suitability and prices with approved product information and the store before purchase.
