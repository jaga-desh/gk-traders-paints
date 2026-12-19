# Colour Carnival

The canonical CSS lives in [tokens.css](../frontend/src/styles/tokens.css). Tailwind and custom CSS use the same theme variables.

| Colour | Hex | Use |
| --- | --- | --- |
| Tangerine | #FF781F | Primary calls to action with dark text |
| Sunshine | #FFD43B | Hand-painted underline and highlights |
| Coral | #FF7295 | Accents and soft tints |
| Lavender | #A78BFA | Secondary splashes and highlights |
| Sky | #62C9F5 | Exterior coating accents |
| Mint | #78DFC0 | Water-inspired accents |
| Vanilla | #FFF9ED | Hero surface |
| White | #FFFFFF | Navigation and reading surfaces |
| Charcoal | #252525 | Main text and dark actions |
| Soft peach | #FFE4D1 | About, booking and wood coatings |
| Pale lavender | #F0E9FF | Gallery, booking and metal paints |
| Ice blue | #E5F7FF | Contact and exterior paints |
| Soft mint | #E3FAF1 | Calculator, waterproofing and success feedback |
| Lemon cream | #FFF5C7 | Offers, primer and warnings |
| Rose cream | #FFE8EF | Visualizer, interior paints and errors |

Use Sora for headings and Plus Jakarta Sans for body and interface text. Local variable fonts use swap and Unicode ranges. Reserve darkened orange for large display type or active text. Maintain visible focus indicators and accessible contrast. Pair colour with text, position or an icon for meaning.

## Semantic tokens and typography

The theme exposes --primary and --primary-ink, --secondary and --secondary-ink, --surface, --ink, --muted, --line, --field-border and --focus. Success, warning, error and disabled states have paired foreground and background variables. Controls on tangerine use dark lettering. Large orange display text uses #DC5404. The focus outline is #5432BE. The automated colour checks cover normal copy at 4.5 to 1, large type at 3 to 1 and focus against light tints at 3 to 1.

Use --type-display, --type-title, --type-section, --type-subheading and --type-product for the Sora hierarchy. Use --type-body, --type-label, --type-caption, --type-nav and --type-button for Plus Jakarta Sans. The styles use clamp sizing, smaller phone display limits and explicit line heights. Radius tokens distinguish fields, cards and pills. The --gutter and --gap variables control page and component spacing.

## Page palettes

PublicLayout sets data-theme from the route. The --wash, --accent and --accent-2 variables affect decorative surfaces without changing control semantics.

| Screen | Composition |
| --- | --- |
| Home | Vanilla, tangerine and sunshine |
| About | Peach, coral and cream |
| Products and categories | White, sky and orange |
| Product details | Cream with a --product-accent override, defaulting to coral until real data is available |
| Colour gallery | Lavender, coral, mint and blue swatches |
| Calculator | Mint, aqua and white |
| Offers | Yellow, orange and coral |
| Contact | Ice blue, cream and orange |
| Booking and visualizer | Lavender and peach for booking, rose and sky for visualisation |
| Loyalty | Cream, yellow and orange |
| Blog and article | Cream, lavender and coral |
| Catalogue | White and multicolour swatches |
| Privacy and terms | Ice blue or pale lavender |
| Admin | White, light grey, monochrome mark and orange action |

## Shared components

Import from [components/ui](../frontend/src/components/ui/index.js). Components accept actual content and callbacks. Cards without supplied data are not rendered as inventory.

| Module | Exports and behaviour |
| --- | --- |
| Controls | PrimaryButton, SecondaryButton, OutlineButton and IconButton use a link for navigation and a button for actions. Provide an accessible label for icon controls. |
| Controls | Input, Select, Textarea and Checkbox bind the label, hint and error to an explicit or generated ID. |
| Controls | Pagination takes page, pages and onChange. Accordion exposes its expanded state. Tabs provides roving focus and arrow, Home and End navigation. |
| Content | SectionHeading, PageHeading and Breadcrumbs express the heading hierarchy and current location. |
| Content | ProductCard, CategoryCard, BrandCard, ColourSwatch, OfferCard and BlogCard support reusable content. Supply real titles, image paths and destinations. |
| Feedback | Badge, Toast, Modal, LoadingSkeleton, EmptyState, ErrorState and Tooltip provide labelled, dismissible or announced states as appropriate. |

## Navigation and breakpoints

Public routes share the optional information bar, sticky header, main landmark, footer and floating actions. Admin routes use a separate layout with a monochrome brand and storefront link. The desktop Products disclosure contains eight illustrated categories and All Products. More contains the visualizer, booking, rewards, blog and catalogue. Dropdowns respond to Tab, arrow keys, Home, End, Escape, outside pointer input and focus leaving the disclosure. Native modal dialogs handle focus containment. Drawer and search restore focus on dismissal. Body scrolling is locked while a dialog is open.

| Width | Change |
| --- | --- |
| Above 1280 px | Full header, four-category rail and a maximum 1344 px content width |
| 1280 px and below | Compact header spacing. Gutters tighten at 1220 px. |
| 1120 px and below | Three category cards per row |
| 1060 px and below | Drawer replaces desktop navigation |
| 960 px and below | Footer introduction spans the row |
| 760 px and below | Centered, stacked hero and a two-card rail |
| 700 px and below | Compact wordmark, mobile contact layout and search/menu controls |
| 660 px and below | Two-column footer groups, then one group per row at 370 px |
| 560 px and below | Smaller category tiles and section titles |

## Decorative library and motion

[Patterns.jsx](../frontend/src/components/paint/Patterns.jsx) exports PaintDrip, PaintWave, BrushStroke, PaintSplash, ColourRibbon, FloatingDroplets, ColourDots, OrganicBlob, PaintSwatchPattern, CurvedSectionDivider and Rays. Variations support mirrored orientation, colour inheritance and page-specific shapes. Illustration combines these with the category sheet. Decorations use aria-hidden and ignore pointer events. The footer ribbon provides a single divider on short feature pages.

Reveal uses Framer Motion for the headline, route entry and scroll-triggered category area. CSS handles hover, menu transitions, the small swatch tilt and decorative vector movement. Reduced motion disables transitions, reveal movement and the live 3D canvas. SceneContainer receives a lazy scene, a static fallback and optional loading content. It tracks visibility to pause rendering.

The [proposed full, compact and monochrome wordmarks](ARTWORK.md) require client approval.

## Home composition

The existing WebP illustration is visible from first render. After a successful WebGL 2 check, the live composition replaces it with two illustrated cans, brush, roller, splash and droplets. Keep the 3:2 home artwork area clear of the headline and both actions. The shared container uses lazy loading, Suspense, an error boundary and a context-loss listener. Intersection and visibility tracking pause the frame loop. DPR is capped and can drop after slow frames. Navigation, text, actions and product links remain ordinary DOM elements.

Category tiles use a four-column by two-row transparent illustration sheet. Preserve its order when changing navigation. Cards support scrolling, keyboard navigation and previous/next buttons.

## About Us page

The About page at `/about` uses the peach and cream route palette with Tangerine actions and Coral, Lavender, Sky, Mint and Sunshine accents. Its section sequence introduces the store, explains the page's purpose, presents proposed vision and mission, links the eight existing categories and six brand search queries, shows the customer journey and proposed principles, then offers a colour preview, product solutions, configured store information and final actions. These business statements remain proposals pending client approval.

The hero and colour preview use two lazy 3D scenes from the existing component library. The hero composes the paint bucket, brush, roller, splash, sphere and shadow. Both scenes retain static art or HTML controls when WebGL is absent, context is lost, or reduced motion is requested. Static About illustrations are local SVG, and category artwork reuses the existing sprite with individual crop positions and square frames. Category names, brand names and actions remain accessible HTML and link to existing routes. Public business information reads the shared settings provider and hides fields that are not configured; the page does not add a separate data request.

## Interactive previews

Use the [3D component guide](3D_COMPONENT_GUIDE.md) for scene props and examples. Keep compositions on the page's cream or pastel background. Bright commercial lighting is the default. Soft pastel suits sample colours, glossy product lighting emphasizes the offer ribbons and warm cream adds a warmer key light. Keep contact shadows subtle and preserve negative space around the models.

The colour studio pairs its six sample cards with HTML buttons, a live name and HEX value, a finish selector and a physical-sample reminder. Keep colour and finish state in React. Retain the controls when the live sphere falls back to a static colour sample. The calculator slider demonstrates a percentage supplied to the renderer. The HTML value remains authoritative even during interpolation.

Treat the G.K Traders Paints can as store illustration only. Use verified product photography as the fallback for product models. Never substitute this artwork for an unavailable catalogue entry. Keep the development studio out of public navigation.

## Storefront homepage

The home header keeps a cream and peach split composition. Text, three route actions and the responsive 3D canvas remain separate elements. On small screens the copy and actions precede the artwork. The eight category cards use individual pastel tones and the existing category sprite. The brand names use a quiet white grid. The spectrum uses CSS ribbons on a charcoal field. The colour studio has a lavender wash, accessible collection picker, HTML swatches and separate 3D sphere. Product and guide previews keep white backgrounds, the calculator uses mint, and offers use sunshine yellow. Consultation and catalogue use their own artwork. Essential content remains visible with reduced motion or without WebGL.

Products, current offers and blog guides load from independent read-only endpoints as each section approaches the viewport. Only published catalogue entries, active time-window offers and published guides appear. Empty content and database failures receive separate messages. Product filtering, full catalogue search and business content management remain later-phase work. The homepage displays no unverified stock, price, discount, manufacturer colour code or business claim.
# Phase 7 product details

The product detail surface uses a cream field, white gallery/specification cards, warm tangerine actions and softly coloured decorative paint washes. Product images remain uncropped and use contain sizing. The six brand card palettes are illustrative website accents, not official manufacturer marks. Product options and technical details use visible focus, native fieldsets/buttons/details, and reflow to a single column on narrow viewports. Missing photos use labelled category art; missing facts are omitted or identified as not provided.

## Phase 8 palette studio patch

The cream Colour Gallery uses white editing cards, accessible swatch contrast, a native colour input and keyboard controls alongside the existing adaptive 3D scene. Fan, stack, spectrum and grid presentations use HTML/CSS, not extra canvases per swatch. The mobile filter drawer uses a native modal dialog. Export and saved-palette controls use wrapping button rows. All new visual layouts require local eight-width acceptance; no new screenshots have been produced in the patch environment.
# Phase 9B calculator patterns

The calculator reuses the existing cream surface, orange action, Sora/Plus Jakarta type, pill controls and vanilla cards. Its mode tabs, room/wall cards, deduction fieldsets, packaging summary, cost breakdown and print report are scoped in `frontend/src/pages/PaintCalculator/calculator.css`; no parallel token system is introduced. On narrow screens, entity forms collapse to two columns and print hides navigation and interactive controls in favor of the branded estimate report.

## Phase 11 Contact page

The Contact route uses a peach and mint hero, soft mint/ice blue/peach contact cards, lavender form field, peach location section and cream FAQ. Sora headings and Plus Jakarta Sans body text follow the existing type scale. A single circular ContactScene stage uses the shared adaptive canvas; essential copy and actions remain HTML. Fields use native labels, select elements and details accordions, visible focus, inline errors and a full-width mobile submit action. Optional project fields reveal by enquiry type. The map reserves its layout space while loading and has an accurate unavailable state. The responsive layout changes from two columns to a single stacked flow without horizontal overflow. See `screenshots/phase-11/` for eight viewport captures.

## Phase 10 Offers page

The Offers route uses the Colour Carnival palette: peach and vanilla hero, tangerine headline/action, sunshine featured cards, lavender filter chips, mint active status, sunshine upcoming status and grey expired status. Sora headings and Plus Jakarta Sans body text stay in the existing type system. The hero scene sits in a single circular stage; text and actions remain HTML. Cards use original CSS paint forms or an approved UUID WebP image. The results layout has a desktop sidebar and an expandable mobile filter panel with Escape dismissal and focus return. A single scene, static fallback and reduced-motion behavior follow the shared SceneContainer rules. All eight responsive widths are captured in `screenshots/phase-10/`.

## Admin interface

The Phase 13 admin shell uses the shared Sora and Plus Jakarta Sans typography with charcoal, orange, cream, white, soft-grey and pastel metric accents. It includes a responsive sidebar/topbar, metric cards, compact bar charts, status tags, search/filter controls, skeleton/error/empty states and keyboard-focusable table overflow. The layout avoids decorative 3D in data screens. See `screenshots/phase-13/` and [dashboard guide](ADMIN_DASHBOARD_GUIDE.md). These are read-only operational views at this stage.