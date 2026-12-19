# Original storefront artwork

## Phase 6 catalogue artwork

The Products hero composes the existing procedural paint bucket, brush, roller, splash, colour spheres and shadow in `ProductCatalogueScene.jsx`. `ProductsHeroArtwork.jsx` supplies original static SVG artwork for reduced motion, disabled WebGL and lost contexts. Each category page reuses the Phase 3 `CategoryScene` with the existing category sprite as its fallback. Category cards and products without verified photos use the existing category sprite; product cards label this image as an illustration. No manufacturer packaging or inventory imagery was generated. See [Phase 6 captures](screenshots/phase-6/) and the [Phase 6 report](PHASE_6_REPORT.md).


## Phase 5 About page artwork

The About page adds custom local SVG illustrations in [Artwork.jsx](../frontend/src/pages/About/Artwork.jsx) for the static hero fallback, store introduction, purpose, proposed vision and mission, and final call to action. The images use the Colour Carnival palette, simple paint-store objects and abstract ribbons. They contain no room photography, product packaging claims, customer testimonials or external assets.

[AboutHeroScene.jsx](../frontend/src/components/three/scenes/AboutHeroScene.jsx) composes the existing generated PaintBucket3D, PaintBrush3D, PaintRoller3D, ColourSphere3D, PaintSplash3D and Shadow components. The interactive colour section reuses the existing ColourStudioScene and its accessible HTML colour and finish controls. The eight category cards reuse the existing category sprite with separate crop coordinates; the brand grid shows text names only, without supplier logos or partnership claims. All previews are illustrative.

Responsive full-page captures at 320, 360, 390, 430, 768, 1024, 1440 and 1920 pixels, section captures and the no-WebGL fallback capture are in [screenshots/phase-5](screenshots/phase-5/). See the [Phase 5 report](PHASE_5_REPORT.md) for browser verification and content approval status.

## Phase 3 procedural artwork

Phase 4 reuses the existing category sprite, vectors and Phase 3 scenes. The colour ribbons, sample palettes, decorative drips and catalogue fan are original CSS and HTML compositions using the existing design tokens. Collection names and HEX swatches are illustrative, not manufacturer shade codes. The six brands appear as text without logos or partnership claims. No external imagery, room photographs, product packaging, production QR code or customer testimonials were added. See the [Phase 4 report](PHASE_4_REPORT.md) and [screenshot inventory](screenshots/phase-4/).

The [3D library](../frontend/src/components/three/) generates these assets in the browser from project source. It uses no downloaded meshes, environment photographs, stock textures or supplier artwork. No new third-party asset licences or attribution requirements were introduced. Three.js, React Three Fiber and Drei remain project dependencies with their existing licences.

| Source under the 3D library | Original asset and technique |
| --- | --- |
| models/PaintBucket3D.jsx | Tapered lathed shell, bead rings, removable lid, carrying wire, fittings, paint meniscus and indexed drip sheet |
| models/PaintBrush3D.jsx | Extruded handle with hanging hole, ferrule, rivets, instanced fibres and wet edge |
| models/PaintRoller3D.jsx | Turned handle, bent frame, end caps and rotating displaced sleeve |
| effects/LiquidPaint3D.jsx | Three curved tapered sweeps with vertex colour gradients and morph targets |
| effects/PaintSplash3D.jsx | Five configurations of curved liquid sheets with scalloped edges |
| effects/PaintDroplets3D.jsx | Seeded three-dimensional arrangement of instanced liquid beads |
| models/ColourSphere3D.jsx and models/ColourSwatch3D.jsx | Material sphere, sample cards, fan pivot and sample layouts |
| models/PaintFill3D.jsx | Transparent marked vessel with a bottom-anchored liquid volume |
| materials/textures.js | Generated wood grain, nap, pigment noise, neutral softbox environment and cream wave label using the existing Sora font with a system fallback |
| materials/Surfaces.jsx and lighting/StudioLighting.jsx | Metal and paint materials, soft contact shadow shader and four lighting rigs |
| scenes/ | Six original arrangements for the homepage, categories, colour studio, offers, calculator and contact page |

The G.K Traders Paints wrap is an illustration. It makes no inventory, manufacturing, volume or performance claims. The previews use illustrative colours and finishes. The static home image, category sheet, icon and vectors retain their existing provenance below. The static sphere and level bars are generated with CSS.

ProductViewer3D contains no product imagery or models. Use client-verified assets with documented usage rights before connecting a catalogue entry. The development file picker reads local files without uploading them. The automated loader fixture is an unbranded box generated in memory in [three.spec.js](../tests/e2e/three.spec.js). The [browser captures](screenshots/phase-3/) are QA evidence.

## Phase 2 identity proposal

The G.K Traders Paints wordmark is a **proposed design requiring client approval**. The custom droplet uses six interlocking colour shapes, a detached drop and a Sora wordmark with two small painted rules. The compact version adapts the type and mark to narrow screens. The admin shell uses the monochrome variant. No supplier logos or partnership marks have been added.

| File | Purpose |
| --- | --- |
| [Logo.jsx](../frontend/src/components/ui/Logo.jsx) | Full and compact text lockups with an optional monochrome prop |
| [paint.svg](../frontend/public/icons/paint.svg) | Custom full-colour vector mark and favicon |
| [paint-mono.svg](../frontend/public/icons/paint-mono.svg) | One-colour artwork for the admin wordmark |
| [Patterns.jsx](../frontend/src/components/paint/Patterns.jsx) | Project-native decorative SVG paths and colour variations |
| [Illustration.jsx](../frontend/src/components/paint/Illustration.jsx) | Layered splash, swatch fan, can and tool illustrations |

The second phase uses original vector geometry and the existing transparent illustrations below. The mega menu uses the category sheet and a roller layered over a splash. The homepage retains its WebP can with a separate WebGL droplet layer. No new raster imagery, supplier packaging, room photographs or detailed product models were added in this phase.

## Phase 1 image sources

Generated using the built-in image generation tool with transparency enabled. The generated PNGs were encoded as WebP at quality 92 with alpha retained. The can is conceptual brand artwork. The droplet logo and painted type accents are project-native SVG.

## Hero

Saved to [frontend/public/images/colour-carnival.webp](../frontend/public/images/colour-carnival.webp), 1536 × 1024.

### Generation prompt

```text
Use case: ads-marketing
Asset type: single transparent cutout of an exquisite CGI paint advertising still life for a premium paint shop's homepage hero. Landscape 3:2, transparent background.
Primary request: A single huge open cylindrical professional metal paint can floating in midair, tilted playfully about 16 degrees clockwise (top edge higher at left), seen a little from above, with a sculptural explosive swoosh of thick glossy colourful liquid paint arcing out and curling across the back and around the base. Center the can and make it large, occupying 66 percent of image height. Realistic rolled silver metal rims, chrome wire bail handle hanging to right, full of vivid saturated tangerine orange paint, with a few thick round orange drips overflowing the upper rim, and a matte warm white label. On the can front set perfectly legible large extremely bold black geometric sans lettering stacked in three lines: "G.K" then "TRADERS" then smaller widely spaced "PAINTS". Nothing else written. A colorful flowing graphic of overlapping orange, pink, purple and turquoise waves decorates bottom third of can. Keep type clean and legible.
Composition: high-end art-directed 3D product render like a Cinema4D Octane campaign. Luscious glossy broad orange paint splash rises toward upper right from can, hot coral pink ribbon of splash curls out to left, a wide beautiful saturated turquoise blue swoop sweeps under can from lower left up toward the right, small secondary accent of sunshine yellow or lavender. Distinct, fluid paint sheets with round plump scalloped tips and a handful of stray airborne shiny drops. Dynamic asymmetric silhouette and negative space. Keep the entire composition including splash tips WITHIN frame with small clear margins. Realistic fluid simulation, beautiful softbox reflections, warm daylight, slight soft ambient shadow beneath. Bright, premium, cheerful, refined, very tactile. No human, no background, no floor, no room, no brush, no other can, no extra objects, no small text, no watermark, no extraneous typography, no tiny speckle noise, no sharp spikes, no frame.
```

## Category sheet

Saved to [frontend/public/images/categories.webp](../frontend/public/images/categories.webp), 1774 × 887.

### Generation prompt

```text
Use case: stylized-concept
Asset type: transparent sprite sheet of 8 isolated premium 3D icons for a paint store website. Exact 2:1 landscape canvas, evenly divided into FOUR COLUMNS and TWO ROWS with 8 equal SQUARE invisible cells. Each cell has ONE centered, individually isolated 3D illustration of a paint category. Transparent background everywhere. There is NO text, no signage, no typography, no panels, no borders, no boxes, no tiles, no grid lines. Keep a clear transparent margin of 12 percent around EACH illustration. All 8 separate objects have the same scale, lighting and style. High-end photoreal yet playful minimalist Cinema 4D product mockups, plump shapes, natural materials, angled perspectives, glowing soft studio light from top left, soft ambient occlusion.
ROW 1 LEFT TO RIGHT:
1. One tilted silver can of vibrant glossy coral-pink paint with pink paint dripping down a pink label, open top and swinging handle.
2. A little white 3D model house with saturated sky-blue tiled roof, blue door and blue paint along the bottom of walls.
3. A large glossy deep turquoise water droplet with two small blue beads over a rippling little turquoise puddle.
4. Honey brown wooden planks showing warm wood grain with a varnish brush angled over them.
ROW 2 LEFT TO RIGHT:
5. Short bundle of polished shiny steel pipes, one partly painted deep lilac.
6. A single putty knife with a blue handle applying a mound of thick white wall putty.
7. An open mint-green tin of white primer with white drips on the rim.
8. A fluffy orange paint roller with bent stainless steel shaft and tangerine handle.
Strictly 4 by 2 grid, equal cell sizes, evenly spaced and centered. All eight different icons are fully visible. No touching or overlap.
```
# Phase 7 product and brand artwork

Product detail art uses client-approved gallery images and approved GLB/GLTF assets only. When no product image exists, the interface shows existing category artwork with an explicit illustrative label. No branded can models or manufacturer product imagery are synthesized. Brand cards use original decorative colour shapes; logos, descriptions and product counts require approved API data. These visual accents do not state official brand identity or dealer authorization.

## Phase 8 palette artwork patch

The existing 130 illustrative HEX values are preserved, and twelve new digital palette combinations use the Colour Carnival palette direction. The browser-generated PNG palette chart is original HTML Canvas artwork, not a manufacturer paint chart. Digital material and lighting previews are approximate. No manufacturer imagery, room/furniture photos or retail assets were created. Visual and export verification remain pending locally.
# Calculator artwork

The calculator reuses the procedural `CalculatorScene` and `PaintFill3D` bucket scene. Its selected colour and calculated quantity drive the liquid fill. The manual fill slider remains an illustration control that does not change numeric estimates. A static HTML fallback and reduced-motion behavior remain available. No room or furniture photographs are used.

## Phase 11 Contact artwork

The Contact hero extends the procedural ContactScene with two paint buckets, brush, roller, paint splash, droplets and simple message-bubble meshes. Soft pastel lighting and two HTML message accents make the scene welcoming while leaving essential headings and buttons outside the canvas. The shared store can illustration remains the static and reduced-motion fallback. Contact cards use icons and CSS pastel surfaces; the location unavailable state uses an abstract pin icon. No store photograph, room photograph, invented map image or business claim was created. Map and contact examples in browser captures are labelled isolated fixtures.

## Phase 10 offer artwork

The Offers hero reuses the procedural OfferScene with a paint bucket, liquid, droplets, splash, brush and roller. Two small generic gift boxes are original Three.js meshes. The visible static fallback reuses the existing approved store illustration and remains available when WebGL is absent or reduced motion is requested. Card artwork is original CSS paint shapes with no discount text. Approved offer image paths must match the server's UUID WebP media rule. No manufacturer product photography, room photography, fake coupon or promotional percentage was created for the live site. The colourful offer examples in browser screenshots are visibly labelled isolated test fixtures.
