# AI Colour Recommendation Report

**Verification date:** 2026-12-19

## Implementation

The Colour Studio includes a room preference recommender in `frontend/src/utils/colourRecommendations.js`. It applies deterministic rules to room/surface type, natural light, room size, mood and warm/cool preference, then filters the existing illustrative colour library. Results show the label “Rule-based room recommendation” and include the visible reasons and a computed accent colour. Furniture and existing-wall inputs can be informed by the two most common locally sampled image colours.

Room photos are checked for JPEG, PNG or WebP content, an 8 MB file limit and a 40 megapixel limit. The browser decodes the file, downsizes it to at most 512 pixels on its longest edge and quantizes visible pixel values to extract dominant colours. Image bytes are not uploaded. Object URLs are released after replacement, clearing the analysis or leaving the page. The extracted colours can be selected in the studio or added to the existing palette. Recommendations link to the existing Room Visualizer with the selected HEX value.

This is local image colour analysis and rule-based recommendation. It does not perform semantic wall segmentation, identify furniture objects, infer emotions, or call an AI model. Room type, mood, light and size are customer-provided choices. Photo-wide dominant colours can include furniture, floors, windows or lighting and are not guaranteed to represent walls.

## Verification

- Unit coverage checks room/light/size/mood and warm/cool rules, reason labels, accent generation, dominant colour quantization and transparent-pixel handling.
- Browser coverage checks local image analysis, colour selection, navigation into the Room Visualizer and configured WhatsApp sharing of a custom palette. Both Colour Studio browser checks passed in the full suite and passed again when rerun with screenshot capture.
- Existing Room Visualizer Playwright coverage passed, including local DeepLab inference and pixel checks on the studio and lounge sample images.
- Desktop and mobile screenshots: `screenshots/colour-studio/recommendations-desktop.png` and `screenshots/colour-studio/recommendations-mobile.png`.
- Fresh command results are recorded in `docs/COLOUR_STUDIO_REPORT.md`.

## Limitations

Recommendations are illustrative colour harmonies, not professional design advice or manufacturer shade matching. Screen rendering depends on display calibration, lighting, finish and substrate. Customers should check a physical shade card or sample before purchase. No paid or remote AI service is used.
