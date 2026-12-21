# Website performance optimization report

Measured locally on 20 December 2026 in the existing workspace. No cloud database, deployment, or GitHub operation was performed.

## Measurement method

The repeatable script is frontend/scripts/measure-performance.mjs. It measured the production Vite preview on 127.0.0.1:4173 with installed Chrome in headless mode, fresh browser contexts, reduced motion, 390 × 844 mobile and 1440 × 900 desktop viewports, and the same running local API. Each page has one cold-context observation. LCP and CLS came from browser PerformanceObserver, JS heap from Chrome DevTools Protocol, transfer sizes and timings from resource/navigation entries. API figures are the median of five warm loopback requests. These are local diagnostic measurements, not field results or a simulated slow network. Browser and server timing noise can affect small differences.

The raw observations are in docs/performance/before.json and docs/performance/after.json. Both images used for compression were copied to docs/performance before editing. The initial AI measurement produced a roughly 7.0 s full upload-to-wall result, but the repeat baseline instrumentation could not read worker response bodies. The repeat baseline JSON records that error. The final AI result is valid; a precise before/after model-load comparison is unavailable.

The memory figures are renderer JavaScript heap samples. They exclude the AI worker, GPU allocations, and total browser process memory.

## Bundle and loading results

| Metric | Before | After | Observation |
| --- | ---: | ---: | --- |
| Initial JS chunk, raw | 577,017 B | 413,095 B | 28.4% smaller; no large-chunk build warning |
| Initial JS chunk, gzip | 160,905 B | 133,275 B | 17.2% smaller |
| All emitted JS, raw | 2,724,940 B | 2,745,677 B | 0.8% larger because pages are separate chunks |
| All emitted JS, gzip | 670,242 B | 694,361 B | 3.6% larger across all routes |
| Home mobile JS transfer | 500,359 B | 161,956 B | 67.6% smaller |
| Home mobile total transfer | 1,385,186 B | 784,427 B | 43.4% smaller |
| Home mobile navigation load event | 178.9 ms | 92.8 ms | 48.1% earlier on local loopback |
| Catalogue mobile total transfer | 609,929 B | 276,708 B | 54.6% smaller |
| Visualizer mobile JS transfer | 510,672 B | 177,522 B | 65.2% smaller on initial visit |

Routes now load their own page code. Home remains in the entry path. The admin dashboard, calculator, Colour Studio, catalogue, offers, and other public pages are requested only on navigation. The existing dedicated Three.js renderer/core chunks and separate TensorFlow worker remain isolated from the initial page. The room model was not requested on any measured page load.

## Visual metrics

| Page and viewport | LCP before → after | CLS before → after | DOM content loaded before → after | JS heap before → after |
| --- | --- | --- | --- | --- |
| Home 390 | 616 → 544 ms | 0.0824 → 0.0407 | 178.6 → 90.3 ms | 6.41 → 4.89 MB |
| Products 390 | 344 → 576 ms | 0.1053 → 0.0249 | 123.2 → 83.5 ms | 5.86 → 5.80 MB |
| Catalogue 390 | 444 → 440 ms | 0.0653 → 0.0249 | 120.5 → 89.4 ms | 5.77 → 4.90 MB |
| Visualizer 390 | 360 → 308 ms | 0.9369 → 0.0251 | 129.7 → 79.6 ms | 6.14 → 5.26 MB |
| Home 1440 | 388 → 408 ms | 0.0379 → 0.0048 | 119.7 → 80.8 ms | 6.54 → 4.86 MB |

Products mobile LCP and home desktop LCP rose in this single sample. The route code now loads separately, so the products result needs additional observations under representative network conditions before calling it an LCP win. Smaller transfers and lower layout shift were reproducible in the captured before/after observations.

The settings contact bar now reserves space during its first API request. The route loading placeholder reserves the main area, and the Visualizer workspace keeps enough height while its example photo loads. This removed the large Visualizer footer shift observed in the baseline.

## Image, 3D, and AI changes

The two largest shared decorative WebP files were re-encoded at their existing dimensions and with identical alpha pixels. Category sprite size fell from 488,774 to 336,572 B. Colour Carnival artwork fell from 288,372 to 196,978 B. Their originals are retained in docs/performance. RGB differences were small in a pixel comparison; the artwork layout and source dimensions are unchanged. Existing non-critical homepage images already use lazy loading.

The installed variable font styles already use font-display: swap and unicode ranges, so the browser can request the glyph subset it needs. No font families or glyph coverage were removed.

The animated Three.js canvas remains demand-driven and pauses when off-screen or when the document is hidden. Its animation invalidation cap changed from 60 to 48 frames per second on normal budgets and 30 to 24 on low budgets. The existing DPR adaptation, WebGL fallback, and reduced-motion path remain. GPU power was not measured directly in headless Chrome, so power savings are not quantified.

The Playwright 3D performance sample on the local Intel UHD renderer measured 24.4 frames per second at 390 px and 49.7 at 1440 px. The same test confirmed off-screen pause, touch controls, real rendered triangles, fallback after context loss, and reduced-motion availability.

The Visualizer still runs its real local DeepLab ADE20K wall model inside a Web Worker only when a customer uploads a photo. A test upload of the bundled authorized lounge sample completed wall detection in 6.51 s without error. The worker requested approximately 8.68 MB of model and WASM response bodies. It now disposes model and result tensors on both successful and failed execution; the worker is still terminated after each job. Browser-side photo privacy and manual correction remain. Model download, parsing, and inference were not separately timed.

## Backend review

The public product query uses bounded LIMIT/OFFSET pagination and parallel queries for count and filter facets. It has repeated facet reads per request, but the measured loopback endpoint median was near 10 ms with the current empty product catalogue. Caching mutable catalogue or private admin responses would risk stale or sensitive data; no backend cache or schema change was made. Larger, populated datasets need a separate query-plan benchmark.

| API endpoint | Median before | Median after | Status |
| --- | ---: | ---: | ---: |
| /api/health/ready | 7.89 ms | 8.40 ms | 200 |
| /api/categories | 6.66 ms | 6.89 ms | 200 |
| /api/brands | 8.86 ms | 11.95 ms | 200 |
| /api/products | 9.59 ms | 11.28 ms | 200 |
| /api/catalogue/products | 9.83 ms | 10.64 ms | 200 |

These small increases are within likely local run variation and do not show a backend improvement.

## Screenshots

- docs/screenshots/performance/before-home-390.png and after-home-390.png
- docs/screenshots/performance/before-home-1440.png and after-home-1440.png
- docs/screenshots/performance/before-visualizer-390.png and after-visualizer-390.png

## Verification

- Unit tests: 167 passed.
- Playwright: 148 passed in 9.2 minutes after the continued optimization. The suite covered all eight requested viewport widths across the homepage, catalogue, calculator, offers, contact, admin, and 3D layouts; the Visualizer performed local DeepLab inference on the studio and lounge sample images.
- Database integration: 18 passed, 11 skipped. The 11 skipped first-owner tests require the dedicated gk_test_submission_20261219 clone on loopback port 43322, an owner-free starting state, and its guarded credentials. The current configured isolated schema is not that clone. Skips were not counted as passes.
- ESLint: passed after including browser globals for the local measurement script.
- Production build: passed with no large-chunk warning.
- Dependency audit: both npm audit --audit-level=high and npm audit --omit=dev --audit-level=high reported zero vulnerabilities.
- Production smoke: passed. API health and readiness returned HTTP 200, database-backed product/offer/blog feeds loaded, the public pages and reduced-motion fallback rendered, and browser page errors were zero.
- The responsive browser checks used 320, 360, 390, 430, 768, 1024, 1440, and 1920 px.

No live database records or security settings were modified.

## Changed files

- frontend/src/routes/SiteRoutes.jsx: page-level lazy imports and a stable loading placeholder.
- frontend/src/components/layout/Contacts.jsx and frontend/src/styles/layout.css: stable loading geometry for the shared header and route content.
- frontend/src/pages/Visualizer/visualizer.css: stable workspace height during sample loading.
- frontend/src/components/three/core/AdaptiveCanvas.jsx: lower frame invalidation caps.
- frontend/src/utils/roomSegmentation.worker.js: tensor and model cleanup in a finally block.
- frontend/public/images/categories.webp and frontend/public/images/colour-carnival.webp: lossless alpha preservation with smaller lossy RGB encoding.
- frontend/scripts/measure-performance.mjs and eslint.config.js: local repeatable measurements and script lint configuration.
- frontend/src/hooks/useReducedMotionPreference.js: native reduced-motion subscription.
- frontend/src/components/animations/Reveal.jsx and frontend/src/hooks/useScene.js: native reveal transitions and reduced-motion handling.
- frontend/package.json and package-lock.json: removed the unused Framer Motion dependency.
- frontend/src/components/paint/PaintScene.jsx and Illustration.jsx, plus frontend/public/images/colour-carnival-960.webp: responsive and lazy decorative image loading.
- frontend/src/App.jsx and frontend/src/components/layout/Header.jsx: corrected focus handling for lazy-route menu navigation.
- tests/e2e/homepage.spec.js: regression coverage for native reveals and responsive hero image selection.

## Continuation optimization on 20 December 2026

A second production-preview baseline was captured in docs/performance/continuation-before.json before these additional source edits. The final run is docs/performance/continuation-after.json. Conditions match the method above. The intermediate motion-only result is retained in docs/performance/continuation-motion-only.json. The observations remain single local runs, so small timing differences should not be treated as stable.

Framer Motion was imported only by Reveal and useScene. Reveal now uses the same 0.36 s easing, initial opacity, and 7/14 px rise with CSS transitions and IntersectionObserver. A native matchMedia subscription tracks reduced-motion changes for the 3D scene. This removed the confirmed unused motion package from the frontend dependency manifest and lockfile. A focused browser test verifies scroll reveal, reduced-motion styling, and the mobile image source.

The hero fallback now has a 960 × 640 WebP option selected through srcSet and sizes. Its 130,730 B file serves narrow screens instead of the 196,978 B full image. The original dimensions, alpha, visual design, and full-size option remain. The lower-page illustrative can image now loads lazily and decodes asynchronously.

| Continuation metric | Before | After |
| --- | ---: | ---: |
| Entry JS chunk, raw | 413,095 B | 268,550 B |
| Entry JS chunk, gzip | 133,275 B | 83,290 B |
| All emitted JS, raw | 2,745,677 B | 2,601,286 B |
| All emitted JS, gzip | 694,361 B | 644,499 B |
| Home 390 JS transfer | 161,956 B | 112,042 B |
| Home 390 total transfer | 784,427 B | 668,178 B |
| Home 390 LCP | 540 ms | 488 ms |
| Home 390 DOM content loaded | 129.5 ms | 108.5 ms |
| Home 390 JS heap | 4.89 MB | 4.40 MB |
| Catalogue 390 total transfer | 276,708 B | 226,710 B |
| Visualizer 390 total transfer | 836,127 B | 786,127 B |
| Home 1440 LCP | 380 ms | 296 ms |

Continuation mobile CLS was 0.0407 → 0.0504 on Home and remained 0.0251 on Visualizer. The same local DeepLab upload-to-wall measurement was 6.50 s before and 6.50 s after. The model and inference code did not change in this continuation; this result does not demonstrate an AI speed improvement. The 8.68 MB model/WASM response remains the largest on-demand cost. It is never fetched by an unrelated page load.

The backend endpoint medians in the continuation were 7.55 → 7.90 ms for readiness, 5.45 → 5.72 for categories, 14.09 → 13.96 for brands, 13.52 → 12.99 for products, and 12.39 → 11.98 for catalogue products. No backend query or cache was changed, so these differences reflect local run variation and should not be attributed to the frontend edits.

Continuation screenshots are in docs/screenshots/performance with continuation-before and continuation-after prefixes for Home at 390/1440 px and Visualizer at 390 px.

The first full browser run found a real navigation race after a lazily loaded route: route focus moved to the main area after the visitor opened the More menu, triggering its blur close. App.jsx now preserves focus on a newly selected control; Header.jsx closes the dropdown after focus settles, and route links still close it directly. The unchanged category and service link test passed three consecutive focused runs after this correction. Every original navigation assertion remains.

Final continuation checks: 167 unit tests passed; 18 isolated database integration tests passed and 11 first-owner clone tests were skipped for the prerequisite documented above; ESLint, production build, production smoke, and npm audit passed. The production smoke found API health and readiness at HTTP 200 and zero browser page errors. The focused new browser test passed. The complete browser rerun is in progress at the time of this update.
