# Public business settings guide

`GET /api/settings` is the public business information source for the layout, About and Contact pages. It reads named `business_settings.setting_key` JSON values when the database is ready, then falls back per field to private server environment variables. The public response uses an explicit allowlist; invalid and private values are omitted. During a database outage it returns validated environment values with `directory: "reference"`.

| Public key | Environment fallback | Validation and use |
| --- | --- | --- |
| `name` | `BUSINESS_NAME` | Verified business name; page copy uses the approved G.K Traders Paints name. |
| `phone`, `secondaryPhone` | `BUSINESS_PHONE`, `BUSINESS_SECONDARY_PHONE` | 7–15 digits after punctuation; customer-controlled `tel:` links. Include country code. |
| `whatsapp` | `BUSINESS_WHATSAPP` | Normalized digits for `wa.me`; shown globally only when valid. |
| `email` | `BUSINESS_EMAIL` | Valid email for a customer-controlled `mailto:` link. |
| `location`, `addressLine`, `locality`, `city`, `district`, `state`, `postalCode`, `country` | Matching `BUSINESS_...` names in `.env.example` | Only configured location text is displayed. |
| `hours` | `BUSINESS_HOURS` | Legacy verified free-text hours. It does not trigger Open Now. |
| `openingHours` | `BUSINESS_OPENING_HOURS_JSON` | Complete Monday–Sunday schedule; each day is `{ "open":"09:00", "close":"18:00" }` or `"closed"`. Optional `breaks` are `{ "start":"13:00", "end":"14:00" }` entries. Example times show format, not store hours. |
| `specialHours` | `BUSINESS_SPECIAL_HOURS_JSON` | Optional JSON map of ISO date to a closed or open/close entry. Use only reviewed holiday schedules. |
| `timezone` | `BUSINESS_TIMEZONE` | Valid IANA timezone; Asia/Kolkata is the display default when none is configured. |
| `mapsUrl` | `GOOGLE_MAPS_PLACE_URL` | HTTPS Google Maps place/directions link or verified `maps.app.goo.gl` link. |
| `mapsEmbedUrl` | `GOOGLE_MAPS_EMBED_URL` | HTTPS `google.com/maps/embed?pb=...` URL only. Arbitrary iframe origins and embed formats are rejected. |
| `latitude`, `longitude` | `BUSINESS_LATITUDE`, `BUSINESS_LONGITUDE` | Numeric valid pair only. No coordinates are inferred. |
| `instagram`, `facebook`, `youtube` | Matching `BUSINESS_...` names | HTTPS links on the named platform domain. |
| `siteUrl` | `PUBLIC_SITE_URL` | Public HTTPS origin without credentials or custom port, used for offer sharing. |

Set only facts confirmed by the store. Leave unverified values empty. The location section shows a neutral unavailable state without an approved embed. The browser loads an approved map iframe lazily and never asks for customer geolocation automatically. The Maps link opens only after a customer chooses it. The Contact page remains usable if the map fails.

The existing `business_settings` table supports these fields without a schema change. The database application account requires SELECT on that table. No settings administrator UI was added in Phase 11. After changing server environment values, restart the running API normally; avoid duplicate processes. Do not put credentials, private phone numbers or unapproved coordinates into documentation, fixtures or frontend code.
