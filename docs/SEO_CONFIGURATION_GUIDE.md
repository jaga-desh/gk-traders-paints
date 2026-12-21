# SEO Configuration Guide

## Current local behavior

- Route title, description, Open Graph title/description/type and robots metadata are updated by the shared application shell.
- `/admin`, `/api`, `/private` and the development-only 3D showcase are set to `noindex,nofollow,noarchive`.
- The production build writes `dist/robots.txt`, disallowing those private paths.
- Canonical URL, homepage Store JSON-LD and `dist/sitemap.xml` are generated only when an approved public HTTPS origin is supplied.
- When configured, Open Graph and Twitter card image URLs use the existing Colour Carnival artwork from the public asset folder.
- The sitemap contains known public static routes only. It does not include admin paths or unpublished/dynamic records.

No public domain is assumed. With the current blank example setting, no canonical URL, domain-specific structured data or sitemap is emitted.

## Configure after domain approval

1. Obtain the exact production origin from the owner (for example `https://approved.example`, with no path). Do not use that illustrative value as a real setting.
2. Set `VITE_PUBLIC_SITE_URL` in the **frontend build environment** to the approved HTTPS origin. Do not add credentials or query parameters.
3. Run `npm.cmd run build` and inspect `frontend/dist/robots.txt`, `frontend/dist/sitemap.xml`, page source metadata and canonical tags.
4. Confirm every URL uses the approved host and HTTPS, and `/admin`, `/api` and `/private` remain excluded.
5. Confirm the hosting provider serves those files from the frontend root and does not rewrite them to `index.html`.
6. After deployment is separately authorized, verify search console ownership and crawl behavior.

Invalid/non-HTTPS origins cause the build SEO generator to fail. A blank setting writes domain-neutral robots policy and omits a sitemap. Do not add a sitemap URL manually before a domain is approved.

## Structured data and metadata

Homepage JSON-LD is a conservative `Store` record with the business name, existing business phone and configured origin. Review schema claims against actual approved business information before public deployment. Product/offers structured data is intentionally absent while product records, prices and availability are not verified. Route descriptions currently use the approved general business description; product-specific metadata should be based on actual published records.

Rebuild is required after changing the environment variable because `VITE_*` values are embedded at build time. Keep private settings and credentials out of frontend variables.
