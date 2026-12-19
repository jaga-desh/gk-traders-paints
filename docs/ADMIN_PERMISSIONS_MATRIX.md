> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Admin permissions matrix

This matrix describes the server-side role map currently implemented in `backend/src/services/admin-permissions.js`. It is a capability map, not a claim that mutation routes exist. The present Phase 13 API exposes read/list endpoints only; navigation is hidden when its required capability is absent, and backend middleware still checks the capability.

| Role | Current capabilities |
| --- | --- |
| admin, owner, super_admin | All declared capabilities: dashboard/catalog read; product/category/brand/colour/palette/offer write; enquiry read/write; customer read; inventory read/write; media/settings/users write; audit read |
| store_admin | All above except users:write |
| product_manager | Dashboard/catalog read; products/categories/brands write; inventory read/write |
| staff, customer_support | Dashboard read; enquiries read/write; customers read |
| content_manager | Dashboard/catalog read; colours/palettes/offers/media write |
| read_only | Dashboard/catalog/inventory read |

Current resource-list route requirements: dashboard uses `dashboard:read`; catalog lists use `catalog:read`; enquiry list uses `enquiries:read`; customer list uses `customers:read`; inventory uses `inventory:read`; media, user, and settings list screens currently require their corresponding `*:write` capability; audit uses `audit:read`. The media list permission is intentionally stricter than a read-only capability because no separate media:read capability is defined. This should be resolved before read-only staff roles need access to these screens.

Migration 008 proposes database permission records, but the current middleware uses a fixed server-side map. The migration is not applied to the live database. No endpoint can grant roles or change account privileges, and ordinary users cannot self-assign an admin role through the current API. Last-super-admin protection is not yet exercised because user mutation routes do not exist.