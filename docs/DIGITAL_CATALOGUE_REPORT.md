# Digital Catalogue Report

**20 December 2026 update.** The earlier pending catalogue administration controls are now implemented locally. See [Product Catalogue Completion Report](PRODUCT_CATALOGUE_COMPLETION_REPORT.md), [Product Management Guide](PRODUCT_MANAGEMENT_GUIDE.md) and [Bulk Product Import Guide](BULK_PRODUCT_IMPORT_GUIDE.md). The remaining paragraphs below record the earlier checkpoint and its historical test counts.

Date: 20 December 2026  
Workspace: `D:\G K paints`  
Scope: local implementation and verification only. No database writes, deployments or GitHub pushes were performed.

## Root cause and live data findings

The `/catalogue` route rendered only the shared `Placeholder` component. It did not make a catalogue product request, which is why the page showed no catalogue experience. This was a page implementation gap, not a frontend rendering exception.

The local API is reachable and the live MariaDB readiness endpoint reports HTTP 200. Read-only inspection found:

| Check | Local result |
| --- | --- |
| `GET /api/health` | HTTP 200 |
| `GET /api/health/ready` | HTTP 200; database connected |
| `GET /api/products?page=1&pageSize=48` | HTTP 200; 0 products |
| `products` table rows | 0 total records |
| Active brands | 6 |
| Active categories | 8 |
| Product brand/category associations | Not applicable; no product rows |
| Product images and pack sizes | Not applicable; no product rows |

Because the products table is empty, there are no draft products, unpublished products, missing associations, or missing product images to repair. No products, prices, availability values, coverage data, or manufacturer specifications were invented. No product was published.

The database has a combined `Putty & primers` category and a `Speciality finishes` category. The catalogue displays the eight requested navigation labels and maps both Wall Putty and Primers to the existing combined category. The database taxonomy was left unchanged.

## Implementation

- Replaced the placeholder page with a branded digital catalogue cover and responsive book artwork.
- Added live brand and category directory loading with loading and retry/error states.
- Added the eight requested category links and six live brand collections. Null manufacturer logos use typographic marks rather than invented brand assets.
- Reused the existing published-product API and `ProductBrowser` for search, filters, URL state, grid/list view, saved products, comparison and pagination.
- Product cards continue to use the existing product details, image, pack size, verified price, specifications and enquiry data. Missing values remain absent.
- Added previous/next collection navigation, a page-turn transition, zoom controls and reduced-motion support.
- Added print / browser “Save as PDF” controls and a print stylesheet. PDF output is provided by the browser print dialog; no PDF service or paid API was introduced.
- Added the WhatsApp enquiry action using the live business settings. The verified business number returned by settings is `917010499526` (+91 7010499526); links require the customer's click.
- Added an administrator link to the existing product management area. Drafts are not included or published automatically.
- Updated the home page catalogue callout so it no longer says the catalogue is in development.
- Preserved the existing public category URL identifiers while translating the Putty, Primer and Brushes API filters to the live database slugs. This keeps existing links stable while using the actual combined category records.

The existing administrator product editor can manage and publish products through the current authorized workflow. The current schema/API does not provide catalogue-specific inclusion, editable cover-image, section-content, or product display-order fields. These controls were not simulated in browser storage or introduced through an unapproved live schema change. The current public catalogue therefore includes published catalogue records automatically. A separate authorized additive database/API implementation is still required for those catalog-specific controls.

## Screenshots

The following screenshots were captured from the actual local website and live local database, not from mocked data:

| Viewport | Screenshot |
| ---: | --- |
| 320 px | [actual-local-320.png](screenshots/digital-catalogue/actual-local-320.png) |
| 390 px | [actual-local-390.png](screenshots/digital-catalogue/actual-local-390.png) |
| 768 px | [actual-local-768.png](screenshots/digital-catalogue/actual-local-768.png) |
| 1440 px | [actual-local-1440.png](screenshots/digital-catalogue/actual-local-1440.png) |
| 1920 px | [actual-local-1920.png](screenshots/digital-catalogue/actual-local-1920.png) |

## Verification results

- Unit tests: **153 passed** (21 test files).
- Digital Catalogue Playwright checks: **3 passed**. Coverage includes actual local API/database state, five viewport widths with horizontal overflow assertions and screenshots, isolated product fixtures, search and URL filters, API failure state, and print action.
- Existing catalogue Playwright checks: **10 passed**.
- ESLint: **passed** with zero warnings.
- Production build: **passed**. The build reports the existing large-chunk advisory for the 558 KB main bundle and the room segmentation worker; build was successful.
- Browser page errors on actual local responsive pass: **0**.
- Database writes during verification: **none**.

- Full Playwright regression: **141 passed, 0 failed**.

## Remaining data and administration requirements

The site owner or authorized administrator must add real product records with verified brand and category references, descriptions, pack sizes, images and any prices/specifications approved for publication. Products must remain drafts until an authorized administrator deliberately publishes them. Once published, the current public API will supply them to this catalogue.

Catalogue-specific product inclusion, editable cover media, section management and explicit catalogue ordering are not represented in the current database/API. They remain pending and require an approved persistence design before implementation.
