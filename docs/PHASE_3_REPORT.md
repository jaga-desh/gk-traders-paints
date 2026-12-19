# Phase 3 completion report

G.K Traders Paints · 16 December 2026

The existing React and Vite storefront now includes an [interactive 3D library](../frontend/src/components/three/), six reusable scenes and a [development studio](http://localhost:5173/dev/3d). The [component guide](3D_COMPONENT_GUIDE.md) documents props, usage examples, lighting, cleanup and recovery. The [artwork inventory](ARTWORK.md) records origin and usage. The project is stopped at Phase 3.

## Delivered

| Area | What changed |
| --- | --- |
| Objects | Procedural tapered bucket with liquid, drips, wrap, removable lid and metal handle. Detailed brush with instanced fibres. Rotating roller with procedural nap. |
| Liquid effects | Three flowing paint ribbons, five curved splash variants and instanced drops. |
| Colour and quantity | Controlled colour sphere with four finishes and adjustable roughness, four swatch layouts and single or multiple fill levels. HTML controls provide names, HEX values, percentages and finish selection. |
| Product viewer | Deferred GLB and glTF loading, verified image fallback, model centering, camera position, drag, zoom, turn, reset and failed-file handling. |
| Lighting and canvas | Four studio rigs with neutral reflections, a soft contact shadow shader, responsive sizing, adaptive detail, reduced motion, context-loss handling and offscreen suspension. |
| Integration | Home uses the full composition. Products and categories use an appropriate tool or bucket. Colour Gallery, Offers, Calculator and Contact have separate previews. Product detail pages await verified content. |
| Existing site | Kept the Colour Carnival design, existing public and admin paths, navigation, API and authentication foundation. No database operations or dependency installations were required. |

The project already provided Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9 and Framer Motion 15.0.3. No separate animation engine, fluid simulation, third-party model or external environment map was added. Generated textures avoid model and texture downloads. The fallback retains the existing optimized WebP and vector artwork.

## Verification

The final run passed **55 automated checks**. All 20 original site route entries remain in place. The development studio is additional and excluded from production.

| Command | Final outcome |
| --- | --- |
| `npm run test` | 27 passed across four files, including five new scene configuration and geometry tests |
| `npm run test:e2e` | 28 passed in 2.8 minutes in Chrome, including seven new 3D checks. No skips or failures. |
| `npm run lint` | Passed with the zero-warning threshold |
| `npm run build` | Passed with Vite 8.4.4 in 3.75 seconds |

The live scene checks and production smoke test recorded no uncaught page errors or console errors. The [QA checklist](QA_CHECKLIST.md) covers repeat testing.

The browser suite exercised 320, 360, 390, 430, 768, 1024, 1440 and 1920 px. Tests covered rendered triangle counts, surface changes, rotation, horizontal touch drag through Chrome DevTools Protocol, quality switches, offscreen pause and resume, exact final fill levels, static mode, reduced motion, WebGL disabled, context loss, valid and malformed files, navigation and the API health proxy. The [3D checks](../tests/e2e/three.spec.js) collect page exceptions and console errors. A separate production preview also checked pointer selection on the 3D spectrum.

In the production preview, opening /dev/3d returned the site's 404 page. The compiled bundles contained no development studio markers. Reduced-motion home requested just the entry and runtime scripts. With WebGL enabled the home loaded the renderer and its own scene modules. The colour, offer and calculator scenes and the product loader were absent from those initial home requests.

### Corrections verified during development

- The first ribbon preview failed because the morph geometry was attached after the mesh constructor ran. Constructing the mesh with its geometry initialized the influences. Ribbon and offer captures were taken again.
- The carrying wire now hangs visibly in front of the can. Denser sampling rounds the drips. The roller surface shows grain, and the smaller fallback image keeps the paint edge inside the desktop frame.
- The finish control now has a separate explicitly associated label. Route focus and drawer cleanup run before paint to prevent a late focus change when reopening navigation.
- The existing route traversal exceeded 30 seconds while opening the Terms page. It now has a 120-second budget for all documents together, with the same assertions. Current design test captures go to test-results/design to preserve the Phase 2 archive.

## Measurements

Headless Chrome 159.0.8154.107 on Windows reported ANGLE, Intel UHD Graphics, Direct3D 11. Each sample counted rendered frames over about 2.5 seconds after a 1.2-second settling interval on the live development homepage. DPR was 1. These are short local observations on one computer. The 390 px run uses a mobile-sized viewport on the same GPU.

| CSS viewport | Render buffer | Draw calls | Triangles | Observed frames/s |
| --- | --- | --- | --- | --- |
| 390 × 844 | 343 × 229 | 64 | 55,542 | 30.3 |
| 1440 × 950 | 728 × 485 | 64 | 115,206 | 62.4 |

The small scene draws about 52% fewer triangles. An early uncapped measurement was 144.1 and 103.3 frames/s respectively. Rendering now requests roughly 30 updates per second for constrained or small scenes and 60 for larger ones to conserve GPU work. Fill and product previews use demand rendering. Static fallbacks use no render loop.

Vite reported a 148.04 kB gzipped entry bundle and 12.44 kB of gzipped CSS. The deferred Three.js core and renderer chunks measured 101.73 kB and 88.90 kB gzipped. The shared Fiber and motion chunk measured 54.13 kB gzipped. The home composition module itself measured 1.40 kB gzipped, excluding the models and runtime it imports.

## Browser evidence

All 20 PNGs in the [capture directory](screenshots/phase-3/) came from Chrome. Individual model images show the studio stage. Public captures include the responsive layout and fallback. The product viewer was tested with unbranded geometry generated in memory.

| Group | Captures |
| --- | --- |
| Tools | [Bucket](screenshots/phase-3/PaintBucket3D.png), [brush](screenshots/phase-3/PaintBrush3D.png), [roller](screenshots/phase-3/PaintRoller3D.png) |
| Paint | [Ribbons](screenshots/phase-3/LiquidPaint3D.png), [splash](screenshots/phase-3/PaintSplash3D.png), [droplets](screenshots/phase-3/PaintDroplets3D.png) |
| Interactive samples | [Sphere](screenshots/phase-3/ColourSphere3D.png), [swatches](screenshots/phase-3/ColourSwatch3D.png), [fill](screenshots/phase-3/PaintFill3D.png), [multiple fills](screenshots/phase-3/multiple-buckets.png) |
| Compositions | [Home](screenshots/phase-3/HomepageHeroScene.png), [category](screenshots/phase-3/CategoryScene.png), [colour studio](screenshots/phase-3/ColourStudioScene.png), [offers](screenshots/phase-3/OfferScene.png), [calculator](screenshots/phase-3/CalculatorScene.png), [contact](screenshots/phase-3/ContactScene.png) |
| Storefront | [Desktop](screenshots/phase-3/desktop-3d.png), [mobile](screenshots/phase-3/mobile-3d.png), [colour selection](screenshots/phase-3/colour-gallery.png), [WebGL disabled](screenshots/phase-3/webgl-fallback.png) |

## Limits and handoff

- Physical phones, Safari and Firefox were not exercised. Test them before launch, including GPU memory under prolonged navigation, high-DPR rendering and touch scrolling.
- The artwork and material samples are illustrative. Physical paint appearance depends on lighting, substrate and application. No verified retail images or supplier models were provided. The viewer supports standard GLB and glTF with no additional compression decoders.
- The calculator page previews manually selected percentages. Verified coverage rules and quantity calculations remain in Phase 9.
- Store database credentials and administrator provisioning remain pending. No live store records, schema or authentication settings were changed. Production deployment and Phase 4 were outside this work.
