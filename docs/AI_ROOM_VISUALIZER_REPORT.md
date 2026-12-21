# AI Room Colour Visualizer

Local verification on 19 December 2026 in `D:\G K paints`. Open [the visualizer](http://localhost:5173/visualizer) from **More → Room Visualizer** or the footer. The homepage keeps its 3D scenes. Only the visualizer loads the room images.

## How to use it

1. Try one of the three example rooms, or drop a single photo on the studio. The file picker works on touch devices. Choose a well-lit photo with clearly visible walls.
2. Wait for wall detection. Drag the divider or use its arrow keys to compare the original on the left with the preview on the right.
3. Select a digital colour, use the custom colour picker or choose **By brand** for published manufacturer shades. Each wall stores its own selection.
4. Use **Brush** to add areas and **Erase** to restore the original pixels. Use **Outline** to tap corners and choose **Fill outline** or **Erase inside**. With the canvas focused, use arrow keys to move, Shift for one-pixel steps, and Space to place a point or brush mark.
5. Choose **Add wall** and outline a second area. Up to four colour assignments are supported. Assigning a pixel to a different wall replaces its previous assignment. Undo and redo keep up to 14 committed edits. Reset restores the opening mask and colour. Use **Clear all paint** in an editing tool to start from an empty selection.
6. **Save PNG** exports the complete painted preview without the divider, buttons or original file metadata. **WhatsApp** opens an enquiry containing the selected shade details. The customer decides whether to send it. **Remove photo** clears the uploaded image from the editor.

## Code audit and implementation

The active route previously rendered a placeholder. The More menu and footer already linked to it. An earlier staged version of `roomSegmentation.js` and the old room preview established a browser-only wall mask, 8 MB file limit and comparison workflow. That version depended on an unspecified Transformers model. The current implementation retains the entry point, local processing and comparison workflow and uses a specific locally supplied model.

- `frontend/src/routes/SiteRoutes.jsx` loads the page on demand. The two existing homepage visualizer links describe the working features. The gallery link describes the existing deterministic harmony tool. The pending recommendations endpoint is unused. No AI colour recommendation service was added.
- `frontend/src/utils/roomSegmentation.js` and its worker use TensorFlow.js 4.22.0, WebAssembly and [TensorFlow DeepLab v3 for ADE20K](https://www.kaggle.com/models/tensorflow/deeplab/TfJs/ade20k). The [reference implementation](https://github.com/tensorflow/tfjs-models/tree/master/deeplab) and [class map](https://github.com/tensorflow/tfjs-models/blob/master/deeplab/src/config.ts) specify the semantic segmentation pipeline and wall class. The unmodified Apache 2.0 graph, 9,178,380 bytes of weights, hashes and license are under [the local model directory](../frontend/public/models/deeplab-ade20k/README.txt).
- The worker receives resized pixels with a maximum long edge of 513 pixels, builds an integer RGB tensor, runs the graph and returns a binary mask for class 1. It terminates when finished, cancelled or timed out. The worker starts on a local photo selection or a detection retry. Model files and WebAssembly are served from the same origin. No API key is required.
- `frontend/src/pages/Visualizer/photo.js` checks file type, signature, dimensions and the size limit before decoding. A second bounds check follows decoding. Inputs are JPEG, PNG and static WebP up to 8 MiB. Limits are 64 pixels minimum per side, 12,000 maximum per side, 40 megapixels total and a maximum aspect ratio of 5 to 1. The decoded image is scaled to at most 1,440 pixels on its long side. Exports use that resolution.
- `paint.js` suppresses isolated predictions, interpolates the mask, then removes compact bright regions enclosed by dark frames. The frame heuristic only removes pixels. It can miss broken frames or exclude a light panel. Colour rendering uses the 65th percentile of selected luminance as a lighting reference, scales shadows and rolls bright areas towards white. A small source contribution preserves detail. Unassigned pixels are copied directly. Manual selection is available even on a model error.
- `Editor.jsx`, `RoomCanvas.jsx`, `Shades.jsx` and the page stylesheet implement touch, pointer and keyboard editing, local history, split view, shade selection and download. The brand filter uses the existing public `/api/brands` and `/api/colours` endpoints. The backend selects published colours with valid HEX values and active brands. The digital collection reuses Colour Carnival swatches and carries no manufacturer claims.
- The shared business settings, enable flag, number and WhatsApp component are reused. On smaller screens the floating shortcuts yield to the visible inline enquiry control. Photos, file names, masks and history are kept out of the enquiry. No database changes, deployment, email service or remote image analysis were involved.

## Sample provenance and evidence

The three images are public [Unsplash licensed](https://unsplash.com/license) samples. Each local JPEG is 1280 × 840. No customer photographs were used.

| Example | Source | Initial preview |
| --- | --- | --- |
| Reading nook | [Original image](https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1280&h=840&fit=crop&q=86&fm=jpg) | DeepLab with manual corrections around the print, cabinet, lamp and chair |
| Sunlit lounge | [Original image](https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1280&h=840&fit=crop&q=86&fm=jpg) | DeepLab with automatic cleanup |
| Living room | [Original image](https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1280&h=840&fit=crop&q=86&fm=jpg) | DeepLab with automatic cleanup |

For fast previews each example has a stored 513 × 337 binary model mask. The reading nook is explicitly marked as hand refined. Selecting or dropping the same JPEG as a new file always runs the worker, even if the file name matches an example. The inference screenshots below come from new selections.

## Screenshots

These captures use the licensed example images. The production preview ran on loopback. The viewport checks used Chrome. The automated width captures use a settings fixture and make no claims about actual business records.

| Local evidence | What to check |
| --- | --- |
| [Desktop](screenshots/room-visualizer/production-desktop.png) · [Mobile](screenshots/room-visualizer/production-mobile.png) | Reading nook with a hand-refined sample mask, split view and colour panel |
| [Two walls](screenshots/room-visualizer/two-walls.png) · [Touch layout](screenshots/room-visualizer/touch-two-walls.png) | A second wall assigned with eight touch points, using digital Lagoon and Terracotta |
| [Living room upload](screenshots/room-visualizer/production-upload.png) | Actual production-bundle inference, including visible errors on part of the ceiling and sofa |
| [Reading nook upload](screenshots/room-visualizer/studio-inference.png) · [Lounge upload](screenshots/room-visualizer/lounge-inference.png) | Fresh predictions with automatic cleanup on the original files |
| [Lounge after Erase inside](screenshots/room-visualizer/lounge-corrected.png) | Manual polygon correction of the picture grid after automatic detection |
| [320 px](screenshots/room-visualizer/320.png) · [390 px](screenshots/room-visualizer/390.png) · [768 px](screenshots/room-visualizer/768.png) · [1440 px](screenshots/room-visualizer/1440.png) | Responsive captures with the automated business settings fixture |

## Verification method

Run `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run test:e2e`, and `npm.cmd run smoke:production` from the workspace root. For a focused repeat run `npx.cmd playwright test tests/e2e/visualizer.spec.js`. The test uses local sample files. It does not require customer photographs, a model server or a paid service.

- [Unit coverage](../frontend/src/pages/Visualizer/paint.test.js) uses JPEG, PNG and WebP bytes and synthetic pixels to exercise headers, dimensions, mask scaling, frame exclusions, brightness, texture, disjoint wall assignments, brush bounds and history.
- [Browser coverage](../tests/e2e/visualizer.spec.js) uses the file picker for the reading nook and a browser drop event for the lounge. It checks local requests, wall colour, untouched foreground areas, PNG dimensions and metadata, removal and undo/redo. The separate brand fixture verifies catalogue filtering and WhatsApp URL encoding with a shade name containing an ampersand. No WhatsApp message was sent.
- The production preview loaded the actual local API. The brand picker returned six brands and zero published manufacturer shades. Live manufacturer selection needs a published record. The empty state preserved digital and custom colour selection.
- The production check selected the living room JPEG and observed 42 same-origin GET requests including three weight files and one WebAssembly file. There were no browser errors during normal inference. A separate fault check intentionally blocked the model manifest. The editor reported the failure, allowed the keyboard brush, and disabled export again after undo removed the only painted area.
- A supplemental touch check used a 390 × 844 viewport. It verified eight polygon points, different RGB values on the two selected walls, undo/redo/reset and an unobstructed inline WhatsApp control. An earlier check exposed corner clipping and overlap. The editor now squares the working area during drawing, snaps outlines near edges and hides duplicate shortcuts while the inline action is visible.

## Measured results

| Local check | Actual result |
| --- | --- |
| Vitest | 146 passed in 20 files, including 9 room checks |
| Playwright | 134 passed in 14.6 minutes, including 4 visualizer cases and the existing 130 cases |
| Combined regression | 280 passed, 0 failed, 0 skipped across those two suites |
| ESLint | Passed with zero warnings |
| Production build | Passed. Vite reported a 530.26 kB main chunk above the default warning threshold. The segmentation worker and model load separately. |
| Production smoke | Passed with HTTP 200 for API liveness and database readiness, zero browser errors |
| Dependency audit | npm reported zero known vulnerabilities |

The regression total excludes supplemental checks and database integration tests. No database integration suite was run for this browser-only change.

### Fresh inference on licensed photos

The pixel test compares the full painted canvas with the decoded original, independently of slider position. The rectangles are defined in `tests/e2e/visualizer.spec.js`. Each percentage below is the proportion of pixels whose RGB values changed within that region. A large change is desirable on walls and undesirable on protected objects.

| Input method | Wall patch | Chair or sofa patch | Floor patch | Picture patch | Whole image |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reading nook, file picker | 100% | 0% | 0% | 0% | 47.29% |
| Sunlit lounge, drag and drop | 100% | 0% | 0% | 4.61% | 26.95% |
| Living room, built production preview | Unmeasured | Unmeasured | Unmeasured | Unmeasured | 31.38% |

Before the frame safeguard, the reading nook and lounge picture patches changed by 4.59% and 67.62% respectively. After the safeguard, **Erase inside** cleared the remaining paint in the lounge test rectangle to 0% while its wall patch remained at 100%. Both browser downloads were 1280 × 840 PNGs with the expected wall colour and no EXIF metadata. The four viewport checks showed no horizontal page overflow.

## Limitations

DeepLab predicts one semantic wall class. Adjacent walls often share one selection. Use Add wall and Outline to separate them. Frames, glass, lamps, plants, furniture, areas of deep shadow and ceilings can still be misclassified. The example tests sample specific areas and cannot measure whole-image segmentation accuracy. Colour rendering approximates the light visible in a single photograph. Physical paint, gloss, screen calibration and actual room lighting can differ. Check a physical swatch before ordering.

The browser must support canvas, workers and WebAssembly for automatic detection. The first upload requires a local model download and can take several seconds. A 45-second worker timeout, cancellation and manual editing handle unavailable inference. No project history persists after leaving the page. The test environment used Chrome with viewport and touch emulation. Physical Android and iOS devices were not tested.
