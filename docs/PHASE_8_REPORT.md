# Phase 8 progress report — offline continuation patch

**Status: accepted locally on 17 December 2026.** Visual review and focused browser acceptance completed after the Phase 8 regression fixes. The full project regression results are recorded in the [Phase 9 report](PHASE_9_REPORT.md).

## Visual acceptance completed — 17 December 2026

- Reviewed regenerated gallery captures at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px; the Playwright width assertions found no horizontal overflow.
- Reviewed the picker, mobile filter drawer, palette editor, fan swatch book, verified-shade fixture and database-unavailable state. The digital gallery remains usable during the unavailable database state; no verified manufacturer shades were invented.
- Re-captured the palette editor with its title visible below the sticky navigation. PNG, JSON and CSV downloads were exercised by the existing browser tests.
- Focused Phase 8 browser acceptance: 5/5 passed. Full regression is listed in the Phase 9 report.

## Previously verified in the Windows workspace

The user's PowerShell log reported 40/40 unit tests across 6 files, successful ESLint and Vite production build, and both development servers starting. Earlier focused browser tests reported 2/2 passing, including the eight viewport overflow checks. Those results predate the changes below. The coding agent's command helper remained unavailable after the repository-specific Git safe.directory correction. MariaDB readiness was last reported as HTTP 503.

## Source changes prepared from GK_Paints_Phase8.zip

- Retained all 130 displayed illustrative shade HEX values and the existing 13 named groups. The earlier group labels are retained for compatibility, not treated as verified or measured colour classifications; measured filters use HEX-derived HSL.
- Preserved the HEX/RGB/HSL picker and scene normalization fix. Added explicit 3D rotation, zoom, reset, five material finishes (including actual semi-gloss settings), four existing lighting rigs and a static sphere fallback. Converted the gallery's scene import to the same lazy pattern already used by Home and About. Build warning resolution requires a new local Vite build.
- Added a six-colour palette editor with named, editable, reorderable, lockable swatches, deterministic harmony generation respecting locks, twelve curated illustrative collections, multiple saved palettes, duplication, deletion and storage error handling. The older single-palette ID array can be recovered into a new palette.
- Added PNG (1440 x 760), JSON and CSV download implementations and clipboard actions; JSON/CSV include ordered actual colour values, and export text is escaped. Browser download verification remains pending.
- Added measured temperature/lightness/saturation/pastel filters, family and search filters, URL state, mobile native modal drawer and four HTML swatch book views. Added persistent favourites, stable custom colour values and comparisons up to four shades.
- Added separate verified shade and published palette UI with read-only APIs, validation, pagination, bound SQL parameters, and an explicit verified colour-to-product association. The additive 004 migration defaults existing shades to draft; no manufacturer or retail records are seeded. A missing database does not disable digital tools.
- Added colour deep links from Home, About and product details, plus an editable Contact draft. Full form submission is not implemented in this phase.
- Added Vitest coverage and three additional Playwright tests for palette editing, downloads, mobile filters, favourites, enquiry context, verified fixtures and outage. Existing browser test assertions remain in place; the eight-width screenshot test timeout was increased to accommodate the longer gallery.

## Checks actually executed in the isolated patch environment

- 21 JavaScript/JSX files parsed using the installed TypeScript parser: zero syntax diagnostics (not a Vite build or lint run).
- Nine dependency-free Node core checks passed: library counts/first value, collections and limits, locked harmony and order, storage, JSON/CSV output, measured filters, and three SQL repository fixture checks.
- `npm ci --offline --ignore-scripts --no-audit --no-fund` could not install the exact project dependencies (ENOTCACHED for @vitejs/plugin-react). The archive also omits frontend/index.html, frontend/public, backend/scripts and frontend/scripts, so it is a source snapshot rather than a runnable full project. Full Vitest, ESLint, Vite, Playwright, production smoke, browser PNG downloads and screenshots were not executed here.

## Local acceptance checklist

1. Back up affected files and apply the patch to the original complete Windows project only. Retain unrelated staged and unstaged work.
2. Run `npm.cmd run test`, `npm.cmd run lint`, and `npm.cmd run build`. Confirm whether the prior mixed-import warning is eliminated.
3. Run `npm.cmd run test:e2e -- tests/e2e/phase8.spec.js`, then `npm.cmd run test:e2e`, then `npm.cmd run smoke:production`. Record actual counts and resolve any failures without skipping existing behavior.
4. Capture and inspect all eight widths (320, 360, 390, 430, 768, 1024, 1440, 1920), plus palette, filters, export, comparison, favourites, live 3D, fallback, keyboard and verified/outage states. Do not treat prior screenshots as verification of this patch.
5. Verify all 20 route patterns and no console errors, WebGL context loss/recovery, reduced motion and physical device interactions when available.
6. Only after restricted XAMPP/MariaDB credentials and a safe migration rehearsal are available, apply pending migrations 002, 003 and 004 via the existing setup workflow. Check actual readiness, published data and verified relationships. Do not invent manufacturer shades or use real retail records for fixtures.

## External blockers

Coding-agent command helper setup refresh failure, unavailable live database and approved manufacturer data. Full local regression/visual acceptance is still outstanding. No local Windows files, database records or Git index were changed by preparing this patch.

## 17 December 2026 — Windows verification of the first patch

The supplied terminal log records successful installation of 31 files and backup at `D:\GK_Phase8_Backup_20261217_115329_540`. All 55 unit tests across 8 files passed, lint passed, Vite built successfully in 938 ms without the previous mixed-import warning, and the production smoke passed with zero browser errors (API liveness 200, readiness 503). The new `ColourStudioScene` chunk was emitted. The focused Phase 8 suite passed 4/5; the full suite passed 53/57. The eight-width overflow/capture test, palette persistence/locking and real download test, advanced picker and verified fixture/outage test passed. Screenshot visual inspection is not established by the terminal log.

Four failures remain in that run: mobile Temperature selector timeout, missing empty palette API fixture in normal navigation, mojibake in the older fill-level text expectation, and ambiguous Finish selector in the shared live 3D preview.

## Follow-up regression patch (verification pending)

- Give the mobile filter controls explicit accessible names, and uniquely scope the studio Finish control.
- Extend the existing read-only navigation fixture with empty published colour and palette results; keep strict error collectors and explicit outage tests, including palette outage. No store records or production status codes are changed.
- Correct the fill-level assertion to match the actual middle dot (U+00B7). Retain the fill/animation checks. Strengthen the mobile filter test with URL, value, filtered-count, focus restoration and clear-filter checks.
- Rerun unit/lint/build, the three affected spec files, the complete Playwright suite and production smoke. Review the final captures. No post-fix Windows results are claimed here. MariaDB and manufacturer approval remain pending; migrations 002–004 are not applied by either patch.

## 17 December 2026 — Windows verification after regression repairs

The supplied follow-up terminal log shows a successful Vite build (1.04 s), all 23 affected browser tests passing (including all five Phase 8 cases), and 56/57 passing in the full suite. All four earlier failures passed on rerun. The remaining unmocked Vite API liveness test received 429 instead of 200. Production smoke returned liveness 200, readiness 503 and zero browser errors. This log begins with the build output; the most recent explicit unit and lint success is from the previous run (55/55). Final screenshots have not been visually inspected here.

## Independent liveness quota repair — prepared, verification pending

Source inspection found a shared 120-request/minute per-client limiter ahead of every API route, including GET /api/health. The 429 is consistent with exhaustion of this shared quota; the log does not include rate-limit headers or backend diagnostics to establish the source of the 429 definitively. The patch places the existing database-independent liveness response behind its own bounded 120/minute per-client limiter, after existing CORS and security headers, and before the unchanged general 120/minute API limiter. HEAD is supported by Express GET routing. Readiness remains in the general quota; login and upload keep their original stricter limits and authentication behavior. Distinct policy identifiers keep the two draft-8 rate-limit headers distinguishable. No test is mocked, skipped or relaxed to avoid 429. Three new backend tests check independent quota exhaustion, retained readiness protection and the login quota. No dependencies, secrets or database records change.

The target after this patch is 58 unit tests and 57 browser tests (actual counts require Windows execution). Rerun unit, lint, build, the complete unmodified browser suite and production smoke with fresh managed dev servers. Inspect captured screenshots at eight widths. MariaDB readiness 503, migrations 002–004, approved manufacturer data and visual acceptance remain outstanding. The coding agent helper has not been repaired by these patches.
