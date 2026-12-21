# Calculator Administration Guide

## Authorized settings

Users with the existing `settings:write` permission can open **Admin → Business settings** and configure:

- **Calculator generic wastage default (%)** — optional number from 0 to 100. This is a planning allowance, not a manufacturer specification.
- **Calculator labour rate (INR per m²)** — optional non-negative amount. It is applied to net area after converting square feet to square metres.
- **Calculator tax rate (%)** — optional value from 0 to 100. A value is included only when saved/configured or entered on the estimate.
- **Calculator estimate disclaimer** — optional customer-facing text up to 1,200 characters.

The server validates these fields and records updates through the existing business-settings audit event. Empty settings are left unset. No database schema migration is needed because these values use the existing settings table.

## Product data

Authorized product editors can maintain a product's coverage, packaging sizes and price. Use the correct product range and surface, retain the manufacturer units, and do not place a base container price in a per-litre field. The public calculator reads published product records and their recorded pack sizes. It does not estimate with unpublished product records. Explicit coverage such as area per litre is converted for the customer's chosen measurement unit; ambiguous or unsupported text is displayed as source information but is not silently converted into a numeric coverage rate.

The actual published product catalogue returned zero records in the verification session. Product-driven availability, pack sizes, price coverage and product comparisons must be verified again after authorized store data is published.

## Additional material lines

Customers enter wall putty, waterproofing, wood-coating and metal-coating rates from the relevant product label or quotation. The calculator provides no default coverage for these material types. The additional lines share the current net area, so separate area calculations should be made where a material applies to only part of the job.

## Security and operational boundaries

Use existing role permissions and audit events. Do not store secrets in public settings. Do not insert test products or prices into the live catalogue. This development added no cloud database access, migrations, database changes, or product records.
