# Illustrative palette guide — Phase 8 patch

Create a named palette from the selected colour, any library swatch, one of the twelve illustrative collections, or generated harmony colours. Add up to six colours. Edit names/HEX via the native colour input, move colours left or right, lock or unlock swatches, remove swatches, or reset the palette. Locked swatches retain their values during harmony generation; explicit removal and reset are user actions. Duplicate a palette before experimenting if needed.

Save up to 100 named palettes in the current browser. Open or delete a saved palette; the saved copy changes only after Save. The previous `gk-colour-palette` ID list can be recovered into a new active palette. A storage failure is reported, not silently treated as success. Browser storage is not a customer account, cloud backup or store database.

Exports use the active palette:

- PNG: 1440 × 760 branded digital colour chart with ordered HEX values and approximation notice.
- JSON: name, ordered colours, HEX, RGB, HSL, lock states and notice.
- CSV: palette name, position, colour name, HEX, RGB/HSL and notice; text is quoted and formula-like user names are neutralized.
- Copy all HEX values: clipboard when permitted; otherwise a clear failure message.

Actual browser downloads, clipboard, persistence and responsive layout require the local Playwright/visual acceptance described in PHASE_8_REPORT.md. Collections and generated palettes are illustrative, not manufacturer-approved recommendations.
