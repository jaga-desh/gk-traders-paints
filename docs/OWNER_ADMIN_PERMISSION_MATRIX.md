# Application owner and admin permission matrix

This documents the current `backend/src/services/admin-permissions.js` mapping and `backend/src/models/admin-management.js` top-level staff assignment checks. It describes API capability, not database grants; MariaDB remains restricted to the approved table-level grant set.

| Capability | `owner` | `super_admin` | `admin` | `store_admin` | `product_manager` | `staff` / `customer_support` | `content_manager` | `read_only` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dashboard | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Catalogue read | Yes | Yes | Yes | Yes | Yes | No | Yes | Yes |
| Product, category, brand management | Yes | Yes | Yes | Yes | Yes | No | No | No |
| Colour, palette, offer management | Yes | Yes | Yes | Yes | No | No | Yes | No |
| Enquiry read/write | Yes | Yes | Yes | Yes | No | Yes | No | No |
| Customer read/write | Yes | Yes | Yes | Yes | No | Read only | No | No |
| Inventory read/write | Yes | Yes | Yes | Yes | Yes | No | No | Read only |
| Media management | Yes | Yes | Yes | Yes | No | No | Yes | No |
| Staff account management | Yes | Yes | Yes | **No** | No | No | No | No |
| Settings and audit read | Yes | Yes | Yes | Yes | No | No | No | No |
| Assign `admin`, `owner`, `super_admin` roles | Yes | Yes | **No** | No | No | No | No | No |

Current code gives `owner`, `super_admin` and `admin` the same 18 permissions. The API has no distinct owner-only business operation. Only `owner` and `super_admin` can assign top-level roles or change those privileged accounts through staff management. The first-owner CLI is a controlled local bootstrap exception and allows only one account while neither owner nor super-admin exists. It does not modify the role map or open an API endpoint.

The role assignment rules and all permission checks are enforced server side. The existing admin remains active and unchanged. The permission matrix was exercised in the isolated first-owner suite for owner success and read-only denial; live owner use awaits separate approval and confirmed identity.
# Username identity note — 19 December 2026

Username is the administrative login identifier for all existing roles. Username changes do not change a user's role or permissions; assignment remains subject to existing owner-only staff-management authorization. Contact email is optional and is not an authorization attribute. The database migration's unique case-insensitive username key prevents duplicates but does not grant or elevate any role. Original account usernames remain unassigned until explicitly confirmed and separately approved for live application.
