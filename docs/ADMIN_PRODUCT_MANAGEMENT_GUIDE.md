> Phase 13C recovery (18 December 2026): MariaDB was restarted using the existing loopback-only XAMPP config; live runtime authentication and HTTP readiness now pass. Migration administrator credentials are not configured, and the isolated test account lacks access to its gk_test schema. See [Phase 13C report](PHASE_13C_REPORT.md). Manufacturer PDF workflows are implemented but await isolated persistence verification.

> Phase 13B continuation (18 December 2026): see [the current checkpoint](PHASE_13B_REPORT.md). Product image association and protected preview routes have been added locally. Migration 008 remains unapplied and its current checksum requires isolated rehearsal. Database integration remains blocked by isolated-account access denial and migration-account authentication failure.

> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Admin product management guide

The current Products screen is an authenticated, paginated, searchable, sortable read-only view of selected product columns from MariaDB. It does not modify product data. It preserves the existing IDs, slugs and publication states and does not invent missing coverage, price, inventory or manufacturer specifications.

Create/edit routes and mutation API contracts are not enabled. Product variants and documents are not managed by this screen. Image upload support at the generic API boundary does not yet provide complete product association, reorder, primary-image, alt-text or shared-media lifecycle administration. Migration 008 adds candidate stock/media structures but has not been applied to the live client database.

Before enabling management, implement strict server-side validation for actual schema fields, safe slug/SKU uniqueness checks, category/brand dependency protection, transaction and audit behavior, draft/publish rules, decimal-safe amounts, safe upload content/size validation and public API publication tests on an isolated restored database. Obtain approval for the exact additive migration and scoped runtime grants before live DDL.