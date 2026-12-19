# Storefront HTTP API

The development API listens on [localhost:4000](http://localhost:4000/api/health). Vite forwards requests beginning with /api. The configured frontend origin is the only browser origin allowed. Responses are JSON with no-store caching.

| Method | Path | Access and behaviour |
| --- | --- | --- |
| GET | /api/health | Public. Returns 200 while Express is running and the independent liveness quota has capacity. |
| GET | /api/health/ready | Public. Queries MySQL and requires canonical markers 002–006 or the separate completed 007 legacy-reconciliation marker. Returns 503 if configuration, connectivity or required schema is missing. |
| GET | /api/categories | Public. Active category names, slugs and published-product counts ordered by sort order, then name. |
| GET | /api/categories/:slug | Public. One active category and its published-product count. |
| GET | /api/brands | Public. Active brand names, slugs and published-product counts ordered by name. |
| GET | /api/products | Public. Paginated published products, verified facets and allowlisted filters/sorting. |
| GET | /api/products/:slug | Public. One published product with its supplied catalogue fields. |
| GET | /api/offers | Public. Paginated published offer listing with date, search, filter and sort rules. |
| GET | /api/offers/:slug | Public. One published active, expired or explicitly previewed upcoming offer. |
| GET | /api/offers/:slug/products | Public. Published products linked by product, active brand or active category relationship. |
| GET | /api/media/:filename | Public. Validated stored WebP product or offer image file. |
| GET | /api/settings | Public layout configuration. Returns business and directory. No credentials or private settings. |
| POST | /api/enquiries | Public. Strict validated enquiry; returns a reference only after database persistence. |
| POST | /api/auth/login | Public. Strict JSON with username and password. Contact email is optional on account creation. Returns a 15-minute bearer token for an active administrator. |
| GET | /api/admin | Protected. Returns the current user, role and permissions. |
| POST | /api/uploads | Protected. One multipart field named image. Returns 201 with a server-generated private WebP filename. |

Send the JWT in the Authorization header with the Bearer scheme. The API verifies algorithm, issuer, audience, expiry and current account role. The browser keeps the session in memory. Reload or sign-out discards the client token. The API revalidates the session and active role on protected requests. Logout revokes the server session.

## Response examples

```json
{"ok":true,"data":{"status":"alive"}}
```

```json
{"ok":false,"error":{"code":"DATABASE_UNAVAILABLE","message":"Database is not ready."}}
```

| HTTP code | Meaning |
| --- | --- |
| 400 | Invalid request fields, malformed JSON, or unacceptable image |
| 401 or 403 | Missing or invalid login, disallowed role or unapproved origin |
| 404 | Unknown route |
| 413 | JSON exceeds 32 KB |
| 429 | Rate limit exceeded |
| 500 | Unexpected error with internal details withheld |
| 501 | Reserved feature awaiting implementation |
| 503 | Service configuration or database unavailable |

## Product catalogue query contract

`GET /api/products` accepts `q`, repeated `category`, `brand`, `finish`, `surface`, `application` and `size` parameters, `minPrice`, `maxPrice`, `sort`, `page`, `pageSize` and an optional comma-separated `ids` list. `pageSize` is limited to 48. Product identifiers for saved/compared items are capped at 100 per request. Sorting is allowlisted to `name-asc`, `name-desc`, `newest`, `price-asc` and `price-desc`.

Search covers published product name, description, brand, category, verified product code and SKU. SQL values are bound as parameters. Products must be published and belong to active brands and categories. Product images are returned only when their stored name matches the validated private WebP filename format.

Finish, surface, application and pack-size facets come from populated structured product fields or verified legacy specification values. Price filters and sort controls are offered by the storefront only when published records contain a price. Availability/stock and featured sorting are not exposed because the current product schema has no verified stock or featured field. Missing comparison specifications are shown as `Not Provided`.

The additive `002_product_catalogue_fields.sql` migration adds nullable product code, SKU, finish, surface, application and coverage columns, plus a packaging-size table. Migration `003_product_details.sql` depends on 002 and adds approved brand descriptions/logos, approved model fields, published variants and product documents. Neither migration adds retail records. Readiness requires migration markers 002 through 006. Existing JSON specifications remain supported where their fields are present. The reference seed creates no product records.

## Phase 7 product details

- `GET /api/products/:slug` returns a published product with approved image URLs, approved GLB/GLTF model URL, published variants, selected public technical specification fields and approved PDF documents. Draft and archived products are excluded by the shared published-product query.
- `GET /api/products/:slug/related` returns up to six published products sharing its category or brand, excluding the current item.
- `GET /api/brands` and `GET /api/brands/:slug` return active brand names, approved description/logo, published product counts and category associations where verified.

All detail SQL values are bound. Public asset paths are restricted to UUID WebP media, HTTPS GLB/GLTF models, or HTTPS PDFs. Do not enter unaudited files as approved assets. Canonical migration 003 remains unstamped in the live legacy schema; Migration 007 created and verified the additive detail structures without claiming 003 history.

## Phase 8 verified shade and palette API

| Method | Route | Contract |
| --- | --- | --- |
| GET | /api/colours | Paginated published verified shades. `q`, `family`, `brand` (slug), `finish`, `sort`, `page`, `pageSize`. |
| GET | /api/colours/:slug | Published shade with name, HEX, code, family, finish and active brand. |
| GET | /api/colours/:slug/products | Explicit reviewed product associations, paginated. Published products with active brands/categories only. |
| GET | /api/palettes | Published palette names/slugs with `q`, `sort`, `page`, `pageSize`. |
| GET | /api/palettes/:slug | Published palette with its published, active-brand shades in stored order. |

Lists return `{items,total,page,pageSize}`; `pageSize` is 1–48, `sort` is `name-asc`, `name-desc` or `newest`. Shade and palette slugs are validated; unknown published records return 404. Database failures return 503 and do not manufacture records. All values are bound in SQL; sorts use fixed allowlisted SQL fragments. Migration `004_colour_gallery.sql` is additive, defaults existing colours to draft, and adds an explicit colour-product relationship table. No records are inserted by the migration. An authorized store operator must verify actual manufacturer codes, assign a public slug and family, publish approved records and create reviewed associations. Apply only after 002/003 using the existing restricted-account migration procedure. Readiness includes 004. Actual MariaDB integration is pending.

## Phase 10 verified offers

`GET /api/offers` accepts `q` (100 characters), `type`, `status` (`active`, `upcoming`, `expired`, `all`), `category`, `brand`, `product`, `featured=true`, `coupon=true`, `discountUnit` (`percentage` or `fixed`), `minDiscount`, `maxDiscount`, `sort`, `page`, and `pageSize` (maximum 48). A discount range requires `discountUnit`. Sort values are `newest`, `ending`, `percentage`, `fixed`, and `title`. Percentage and fixed discounts sort separately; they are not compared as equivalent money. Query fields are strictly validated and SQL values are bound. Responses contain `{items,total,page,pageSize,facets}`. Facets are drawn from published active records. Unknown parameters, invalid ranges and values return 400.

Only `status='published'` records with valid `ends_at > starts_at` can appear. Active means UTC start has passed and UTC end has not. Upcoming appears only when `preview_upcoming=1`; expired published records can be viewed when requested but have no active redemption. Draft and archived (disabled) offers are excluded. The browser formats UTC instants for Asia/Kolkata display. The existing offers table requires both dates, and migration 005 adds a slug, type, discount fields, coupon, terms, image, featured and preview fields plus explicit product/brand/category link tables. It inserts no offers. Discount checks reject invalid percentages and negative money values. The API returns approved UUID WebP image paths only.

`GET /api/offers/:slug` returns a published offer and its verified applicable products, brands and categories; unknown or unpublished slugs return `OFFER_NOT_FOUND` (404). `GET /api/offers/:slug/products` returns published products whose product, active brand or active category is explicitly linked to the offer. The homepage `/api/homepage/offers` uses the same offer repository and returns only active featured records. During a database outage, listing/detail routes return `DATABASE_UNAVAILABLE` (503) and the independent homepage feed returns `{status:'unavailable',items:[]}`. No offer data is cached as a false current promotion.

The public settings object may contain `siteUrl` from a verified `PUBLIC_SITE_URL` or `business_settings.siteUrl`. Only an HTTPS origin without credentials, a port or a localhost address is exposed. The frontend uses it for public offer links and WhatsApp sharing. The global rate limit and authentication contracts remain unchanged. See [Offers Page Guide](OFFERS_PAGE_GUIDE.md).

## Reserved contracts

The following routes explicitly return 501. They do not accept bookings, save enquiries, call AI services or invent results.

- GET /api/loyalty, /api/blog, /api/blog/:slug
- POST /api/bookings, /api/ai/recommendations
- Protected /api/admin/categories subtree

## Phase 2 public configuration

The business object exposes only named, validated public fields documented in [Business Settings Guide](BUSINESS_SETTINGS_GUIDE.md). The API reads matching `business_settings.setting_key` values when the baseline is available; each field may fall back to its server environment variable. Grant the application account SELECT on `business_settings`. Configure only verified client information. Invalid or empty values are omitted.

The directory field selects database or reference mode. In database mode the search dialog reads the existing categories and brands APIs. Reference mode uses the approved eight categories and six showcase names already on the site. A successful configuration read only describes public layout availability. Use /api/health/ready to check database connectivity.

The global API limit is 120 requests per minute per client IP. Login allows six attempts per 15 minutes. Authenticated uploads allow ten requests per five minutes. The current limiter uses process memory. Image validation checks file size up to 5 MB, claimed and decoded JPEG, PNG or WebP format, a single frame and up to 16 megapixels. Files are re-encoded without input metadata, resized to fit 2400 × 2400 and written outside public static paths. /api/media/:filename serves only approved stored UUID WebP filenames.

## Phase 11 enquiry intake

`POST /api/enquiries` accepts strict JSON no larger than 32 KB: `requestKey` (UUID), `name`, `contactMethod` (`phone`, `email`, `whatsapp`), the required contact value, `type`, and `message` (1–2000 characters). Valid types are `general`, `product`, `quotation`, `colour`, `calculator`, `offer`, `waterproofing`, `bulk`, `painter` and `other`. Optional fields are `alternativeContact`, `preferredContactTime`, `projectDetails`, `project`, `product`, `colour`, `estimate`, `offer` and an empty `website` honeypot. Nested objects are strict; numeric quantities and budgets are bounded; HEX values and published product/offer IDs are validated. Unknown fields return `INVALID_INPUT` (400).

After a successful insert, the response is `{ok:true,data:{reference,type,duplicate,offerStatus?}}` with HTTP 201. An identical request key and payload retry returns the stored reference with HTTP 200 and `duplicate:true`. A reused key with changed data returns `DUPLICATE_REQUEST` (409). Missing or unpublished product and offer IDs return controlled 400 responses. Database failures return `DATABASE_UNAVAILABLE` (503), without a reference or customer details. No public enquiry list route exists.

The endpoint has an additional five-submission limit per 15 minutes per client, above the shared API budget. Liveness retains its independent quota. The live legacy schema was reconciled through the separately tracked Migration 007; it provides the required nullable 32-character phone field and idempotency columns without claiming canonical migration 006 history. Enquiry persistence/idempotency was verified on the isolated restored clone; no fabricated client enquiry was created. No email provider or recipient was configured, so no notification is claimed. See [Contact Integration Guide](CONTACT_INTEGRATION_GUIDE.md).

## Phase 12 database status and diagnostics

On 17 December 2026, the approved corrected `007_legacy_schema_reconciliation.sql` was applied to the live legacy schema after a verified backup and checksum-specific approval. `/api/health` and genuine database readiness return HTTP 200. Categories and brands return database-backed legacy rows; products, colours, palettes and offers return accurate empty published lists; settings report `directory: database`. The product detail endpoint returns 404 for an unknown slug. No fictional client products, offers or enquiries were inserted.

Current readiness queries MySQL and validates either canonical markers 002–006 or the exact Migration 007 reconciliation marker plus required schema reads. `npm.cmd run db:diagnose` reports canonical migrations 001–006 as legacy history unknown/not recorded and independently verifies Migration 007's SHA-256 without printing credentials or customer rows. Product variant/document reads, enquiry persistence/idempotency, successful temporary stored-user authentication and admin-session authorization were exercised on the isolated restored clone; all fixtures were removed, and the client database was not populated with test records. The live comparison is in [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md); connection, migration and backup procedures are in the [database guides](DATABASE_INTEGRATION_GUIDE.md).

## API rate limits

GET /api/health (including implicit HEAD) has a dedicated 120 requests/minute per-client budget (`api-liveness`). All other API routes, including readiness, retain the separate 120 requests/minute per-client budget (`api-general`). Login remains additionally limited to 6 requests per 15 minutes; authenticated uploads retain their additional 10 requests per 5 minutes quota. A quota violation returns HTTP 429 with the existing RATE_LIMIT JSON error. No database is queried for liveness. Production reverse-proxy rate-limit behavior and trust configuration must be reviewed before release.

## Phase 13 admin read API

All endpoints below require a bearer token issued by `/auth/login`; the account and role are revalidated for each request. `GET /admin` returns the signed-in user summary and server-derived permissions. `GET /admin/dashboard` returns database-derived counts/charts. `GET /admin/{products|categories|brands|colours|palettes|offers|enquiries|customers|inventory|media|users|settings|audit}` returns an allowlisted paginated list. Supported query fields are `q`, `status`, `page`, `pageSize`, `sort`, and `direction`; invalid sorts/filters fail with controlled 400 responses. Management operations are listed below. See [permissions](ADMIN_PERMISSIONS_MATRIX.md) and [Phase 13 report](PHASE_13_REPORT.md).

## Protected management operations

All routes require a valid server session, an active user and the matching action capability. `POST /api/admin/{resource}` creates products/categories/brands/colours/palettes/offers/staff, or saves validated business settings. `POST /api/admin/{resource}/{id}/update` edits permitted fields and requires `expectedUpdatedAt`. Resource names and SQL fields are allowlisted; arbitrary fields are rejected.

- `POST /api/admin/products/{id}/variants` and `POST /api/admin/products/{id}/variants/{variantId}/update`: products:write.
- `POST /api/admin/inventory/adjust`: inventory:write; product/variant target, set/increase/decrease mode, decimal quantity and reason. Unknown stock requires a verified opening set operation.
- `GET /api/admin/inventory/{product|variant}/{id}/history`: inventory:read.
- `POST /api/admin/logout`: revokes the current server session.
- `POST /api/admin/profile/password`: verifies the current password, updates its hash and revokes all sessions transactionally.
- `POST /api/uploads`: media:write; one JPEG/PNG/WebP under 5 MB, decoded/re-encoded and recorded in media_assets with audit.
- `GET /api/admin/media/{id}/preview`: media:write; private image preview.

Conflict responses require reloading/reviewing the latest record. Failed persistence must not display a success notification. 

Published guides use GET /api/blog and GET /api/blog/:slug. Authenticated guide management uses /api/admin/blog. The protected POST /api/admin/documents endpoint attaches a draft PDF up to 15 MiB. POST /api/admin/documents/:id/update requires the current version and validated publication fields. GET /api/documents/:filename serves only published documents attached to a public product with active category and brand. The TiDB implementation verifies integrity before serving media or documents.

Local blog access is read-only under the existing database grants. Isolated TiDB blog writes were verified. See [testing evidence](FINAL_TEST_REPORT.md) for live authentication and deployment limits.
