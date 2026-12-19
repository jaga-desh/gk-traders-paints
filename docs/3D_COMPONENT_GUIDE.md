# 3D component guide

The [library](../frontend/src/components/three/) extends Colour Carnival. It draws procedural geometry with Three.js, React Three Fiber and Drei. React owns the selected colour, finish and quantity. Keep all essential controls, form fields, prices, names and quantities in HTML. See the [asset inventory](ARTWORK.md) and [verification report](PHASE_3_REPORT.md).

## Local inspection

Run `npm run dev` at the workspace root. Open [the development studio](http://localhost:5173/dev/3d) or [the colour composition](http://localhost:5173/dev/3d?model=ColourStudioScene). Choose a model or composition. Drag horizontally to turn it. A vertical finger gesture can still scroll the page. Reset restores the turn and speed. Change the material or light, compare the narrow preview and toggle static mode. The model-specific inputs expose the lid and wrap, roughness, splash variants, sample layouts, category tools and fill levels.

The viewer accepts a local, self-contained .glb or .gltf file. The store icon in the empty development viewer is a placeholder. Local files use temporary blob URLs and stay on the device. The studio route and its imports are guarded by `import.meta.env.DEV`. There is no public navigation link.

## Mounting a scene

Most files under models, effects and scenes are React Three Fiber elements. Pass their component type to `SceneContainer` from ordinary React. It mounts a single responsive canvas, prepares the lighting and handles the fallback. ProductViewer3D is already an HTML wrapper and owns its canvas.

This example uses imports relative to the library root. The size pair describes the visible design area in world units. The wrapper fits both dimensions inside its CSS box.

```jsx
import { lazy, useState } from 'react'
import SceneContainer from './SceneContainer'
import SceneFallback from './fallbacks/SceneFallback'
import StudioControls from './core/StudioControls'
import { colours } from './utils/options'

const Studio = lazy(() => import('./scenes/ColourStudioScene'))

export function Samples() {
  const [selected, select] = useState(colours[0])
  const [finish, setFinish] = useState('satin')
  const colour = selected[1]
  return <>
    <SceneContainer scene={Studio} studio="pastel"
      label={selected[0] + ' in ' + finish}
      sceneProps={{ colour, finish, onSelect: select }}
      fallback={<SceneFallback subject="sphere" colour={colour} />} />
    <StudioControls selected={selected} onSelect={select}
      finish={finish} onFinish={setFinish} />
  </>
}
```

| SceneContainer prop | Meaning |
| --- | --- |
| `scene`, `sceneProps` | A lazy scene component and its React props. Use a stable lazy import outside the render function. |
| `label`, `fallback`, `loading` | Accessible illustration name, initial and failure artwork, optional loading element. An omitted label marks decorative artwork as hidden from assistive technology. |
| `className`, `background`, `size` | Override the default square with CSS, set a pastel CSS background and adjust the default [5.3, 5.3] design area. The hero uses [8.6, 5.8]. |
| `camera`, `rotation`, `zoom`, `reset` | Camera position, default [0, 0, 9]. Turn in degrees, positive scale multiplier and a changing key that clears manual pitch and yaw. |
| `interactive`, `speed`, `animate` | Enable drag, set the time multiplier or disable continuous frames. Use speed 0 to freeze motion. With animate false the fill can still request frames until it reaches its target. Disable model pointer response separately with sceneProps.interactive where supported. |
| `studio`, `quality` | A lighting key and auto, low or high detail. |
| `staticOnly`, `onStatus` | Force fallback or receive static, loading, ready and error states. Use a new React key to retry an errored scene after its source changes. |

## Components

Colours accept CSS hex strings. Supply a nonempty palette. Finishes are glossy, satin, matte and metallic. The shared motion hook accepts intensity, rotationSpeed and interactive. Model motion is relative to the parent group. Wrap a model in a group when adding a fixed position or tilt. The scene handles manual rotation independently.

| Component | Props and behaviour |
| --- | --- |
| PaintBucket3D | `colour`, `size` as a uniform scale, `finish`, `lid` initially false, `label` initially true and shared motion props. The open state includes liquid and rounded drips. The wrap is illustrative store branding. |
| PaintBrush3D | `colour`, `finish` and shared motion props. The wet tip sits above an instanced bundle and a wood-grain handle. |
| PaintRoller3D | `colour`, `handleColour` and shared motion props. The sleeve turns around its own axle. |
| LiquidPaint3D | `palette`, `thickness`, `speed`, `interactive`. Three elliptical sweeps interpolate hue and deform through morph targets. |
| PaintSplash3D | `palette`, `scale`, `count` and `variant`. Choose circular, upward, side, curved or multicolour. Set count to zero when the composition supplies separate droplets. |
| PaintDroplets3D | `palette`, `count`, `spread`, `seed`, `speed`. The seeded layout is repeatable. One instanced mesh draws up to 20 or 48 drops according to detail. |
| ColourSphere3D | `colour`, `radius`, `finish`, optional `roughness` from 0 to 1 and shared motion props. Reflections and lighting affect perceived colour. |
| ColourSwatch3D | `items` as [name, hex] pairs, `selected` hex, `onSelect(pair)`, `width`, `height`, optional `finish` and `mode` of fan, grid, spectrum or stack. The default layouts fit the six project samples. Pass the same items to StudioControls and show its physical-sample reminder. |
| PaintFill3D | `levels` is a nonempty array with one finite percentage between 0 and 100 per vessel. `colour` supplies the liquid shade. The vertical wall is straight so a fraction of the height is the same fraction of volume. |
| ProductViewer3D | `modelUrl`, `image`, `alt`, `studio`, `camera`, `quality`, `staticOnly`. Accept only verified product data. The image is the first view and the fallback. Both missing yields an explicit unavailable state. |

## Fill and product examples

The parent supplies the percentages. Validate before displaying either the HTML or 3D view. Invalid quantities should reach an appropriate data error message in the parent. A partial bucket follows any full buckets in the order supplied. The renderer contains no coverage, capacity, purchasing or pricing rules.

```jsx
import { lazy } from 'react'
import SceneContainer from './SceneContainer'
import SceneFallback from './fallbacks/SceneFallback'
import ProductViewer3D from './models/ProductViewer3D'
import { validateLevels } from './utils/options'

const Fill = lazy(() => import('./scenes/CalculatorScene'))

export function Quantity({ percentages, colour }) {
  const levels = validateLevels(percentages)
  const label = levels.map(value => value + '%').join(' · ')
  return <>
    <SceneContainer scene={Fill} animate={false} label={'Bucket fill ' + label}
      sceneProps={{ levels, colour }}
      fallback={<SceneFallback levels={levels} colour={colour} />} />
    <output aria-live="polite">{label}</output>
  </>
}

export function ProductArt({ verifiedProduct }) {
  return <ProductViewer3D modelUrl={verifiedProduct.modelUrl}
    image={verifiedProduct.image} alt={verifiedProduct.name}
    camera={[0, 0.8, 9]} studio="glossy" />
}
```

The viewer loads glTF 2.0 with Three.js GLTFLoader and frames the active scene from its bounds. Use accessible images and same-origin or appropriately CORS-enabled URLs. Relative resources resolve from the model URL. Embedded buffers and textures are simplest for transport. No external decoders are configured for Draco, Meshopt or KTX2. Verify each asset's dimensions, orientation, material support, file budget and usage rights before publishing. Turn, zoom and reset controls appear only after loading succeeds. A failed request or unusable scene leaves the image and status text visible. Changing the model URL remounts the viewer, aborts outstanding fetches and releases old GPU resources.

## Compositions and lighting

| Component | Public placement and controls |
| --- | --- |
| HomepageHeroScene | Home. Two cans, brush, roller, splash and instanced droplets. Pass colour, finish and interactive. |
| CategoryScene | Products and category banners. Choose tool bucket, brush, roller or swatches. Additional props go to the selected model. Set background on SceneContainer. |
| ColourStudioScene | Colour Gallery. Pass colour, finish, roughness, items and onSelect. Share state with StudioControls. |
| OfferScene | Offers. Pass colour, finish and palette for the bucket and surrounding ribbons. |
| CalculatorScene | Calculator preview. Pass levels and colour. Keep quantity controls outside the canvas. |
| ContactScene | Contact banner. Pass colour and finish for the brush. |

StudioLighting combines ambient, key, fill and rim lights with a generated neutral reflection map. The soft contact shadow is a feathered plane shader. It approximates a stationary studio floor without a shadow-map pass.

| Key | Light treatment | Intended use |
| --- | --- | --- |
| bright | Near-white key and cooler fill | Default commercial illustrations |
| warm | Peach key and ivory fill | Cream campaigns |
| pastel | Pink key and soft blue fill | Colour studio |
| glossy | White key and stronger environment | Product and offer previews |

## Rendering and recovery

- Use a CSS size with positive width and height. The shared container waits for intersection and WebGL 2 support before importing the renderer. It observes size and pauses when outside the viewport or the document is hidden.
- Auto detail uses 40 radial segments and DPR up to 1 for scenes narrower than 680 CSS pixels, devices reporting four or fewer logical cores or at most 4 GB of device memory. Other auto scenes use 80 segments with a DPR cap of 1.5. High quality allows DPR 2. Slow frames can temporarily reduce higher-detail DPR.
- Animated scenes request approximately 30 or 60 updates per second according to detail. The renderer draws on demand. Manual interactions and changes can also request frames. Fill transitions stop requesting frames at their exact target. The product viewer stays still between inputs.
- The shared surface utility uses indexed geometry. Instancing shares a mesh and material across fibres and droplets. Generated maps and custom geometries are disposed on replacement or unmount. Declarative objects use Fiber cleanup.
- With reduced motion, unavailable WebGL 2 or missing observers, the static view remains. A loading indicator accompanies the initial fallback until the first live frame. Context loss or a React rendering failure returns to the same artwork. Remount the preview to retry. Use SceneFallback with an image, illustration subject, colour sphere or validated levels.
- Check [the repeatable test plan](QA_CHECKLIST.md) when changing camera bounds, scene complexity, fallbacks or interaction behaviour. For current measurements and compatibility limits see the [Phase 3 report](PHASE_3_REPORT.md).
