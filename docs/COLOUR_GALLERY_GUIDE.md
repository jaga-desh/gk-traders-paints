# Colour Gallery guide — Phase 8 patch

`/colours` contains the illustrative library, editable native colour picker, HEX/RGB/HSL values, measured colour filters, swatch book, 3D preview, favourites, comparisons, harmony and palette tools. The 130 original HEX values and 13 illustrative group labels are retained; group labels are inherited, not measured or manufacturer classifications. Use measured temperature, tone and saturation to refine results.

## Use the studio

Pick a swatch or enter HEX/RGB/HSL. Invalid inputs retain the last valid preview. Change finish, lighting, rotation or zoom, or reset the view. Static art and HTML controls remain available with WebGL disabled or reduced motion enabled. Material and lighting effects are approximate. The native colour picker may have different appearance on different devices.

Filters synchronize to the URL. On small screens, open Show filters and use the native modal drawer. The gallery supports grid, fan, stack and spectrum swatch book previews, plus a complete filtered library. Save favourites in the current browser; compare up to four HEX values. Deterministic harmony is not AI.

`/colours?hex=%23FF781F` is a validated digital deep link. Enquire about this colour opens an editable Contact draft, not a submitted enquiry. A verified shade's code is included only when selected from the verified panel.

## Verified store data

The separate verified shade panel uses `/api/colours`, `/api/colours/:slug`, `/api/colours/:slug/products`, `/api/palettes` and `/api/palettes/:slug`. Database unavailability and an empty published list have distinct messages. Digital shades and collections are always marked illustrative. An explicit store-reviewed association is required for a shade to list published matching products; no HEX-based matching is inferred.

Migration 004 adds publication metadata and links without creating inventory. Existing shades stay draft until the store verifies and publishes them. Do not use a mock fixture as a real manufacturer record.

**Acceptance status:** implementation patch prepared; see PHASE_8_REPORT.md for actual executed checks and pending local browser/database verification.
