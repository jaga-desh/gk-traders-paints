# Phase 13G live readiness and security review

**18 December 2026 · Read-only review complete · consequential changes awaiting separate approval**

## Current baseline

The Phase 13F report was read before inspection. The recovered MariaDB (10.4.32), API, Vite frontend and Apache are active. MariaDB listens on `127.0.0.1:3306`; API liveness and readiness returned HTTP 200; frontend returned HTTP 200. Root project environment keys are configured without printing values. `npm audit --omit=dev --audit-level=moderate` reported zero vulnerabilities. Disk space: C: 6.2 GB free; D: 310.1 GB free. The fresh recovery snapshot and 628-entry manifest remain available under `D:\MariaDB_Backup_2026_12_18\pre-recovery-20261218-214904`. Existing Phase 13F regression evidence is 250/250 suite tests and 13/13 database-backed admin checks.

The working tree contains extensive preexisting changes and untracked files from Phases 1–13. No reset or cleanup was performed. The live `gk_traders_paints` database has the verified 007 reconciliation marker, no Migration 008 tracker, and canonical migration history 001–006 remains unknown. Migration 008 still hashes to `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857`; it was not run.

Current requested regression: unit **123/123 passed**, Playwright **120/120 passed**, database integration **7/7 passed**, ESLint passed, production build passed, production smoke passed with liveness/readiness 200 and zero browser errors. 250/250 automated tests passed. No live persistence probe was performed.

## MariaDB security findings

- MariaDB binds to loopback only. The Windows Firewall profiles are enabled; no enabled inbound allow rule was found by the read-only inventory query. Rules added by endpoint security or policy need local administrator review.
- Three root host entries (`localhost`, `127.0.0.1`, `::1`) have full global access. The mysql-native account metadata has no stored authentication hash for those entries and no named plugin value. A passwordless local connection as `root@localhost` succeeded. This indicates an empty-password style account in current MariaDB state; whether local OS authentication contributes was not conclusively established. Treat local root access as passwordless until resolved.
- No anonymous account was shown in `mysql.global_priv`; two historical anonymous schema privilege rows remain for `test` patterns. Do not delete them without a separate account review.
- Six non-root named accounts have global access mask zero. Their schema and table grants are inventoried in the Phase 13E/13F reports. `gk_app` is the website runtime identity; no runtime use of root was found in code or `.env` key names.
- phpMyAdmin is configured with `auth_type=config`, a configured password value (not disclosed here), and localhost host. This can provide automatic local administrative access; validate its control-user and account handling before changing it. No phpMyAdmin configuration was modified.
- `my.ini` ACLs inherit broad local groups (`Users` and `Authenticated Users`). The project `.env` is access restricted to administrators, the current user, SYSTEM and the Codex sandbox group; `.env` is ignored by Git. ACL hardening for `my.ini` and phpMyAdmin is recommended, but requires an approved change and XAMPP service account compatibility check.
- The prior production dependency audit returned zero vulnerabilities. This is a point-in-time report, not a guarantee against newly disclosed issues.

No password, account, plugin, firewall, phpMyAdmin, MariaDB configuration or live grant change was made. Administrator credential changes and MariaDB restart need separate explicit approval because they can interrupt or lock out the recovered instance.

## Admin and application controls reviewed

Admin login uses bcrypt password verification and a 15-minute HS256 JWT with issuer/audience and a random session id. Database sessions are checked on each protected request and can be revoked; logout revokes the active session. Login is rate limited. Role permissions are checked server-side on each route. Helmet headers and an exact configured CORS origin are enabled. Uploads use memory limits, allowlisted MIME types, image decoding/rewriting, PDF signature checks, UUID filenames, safe response headers and visibility checks. SQL access uses parameterized queries; admin identifiers and bodies have strict validators; errors avoid SQL details in normal responses. The Phase 13F isolated checks exercised anonymous rejection, role denial, disabled-user revocation, audit entries, upload associations, invalid input, concurrent edit conflicts and logout.

No confirmed application vulnerability requiring a source-code change was found in this bounded audit. CSRF risk is reduced because admin authentication uses an Authorization bearer header rather than ambient cookies; verify reverse-proxy behavior before deployment. Deployment must set HTTPS, a strong production JWT secret, the exact public origin, trusted proxy settings, persistent private upload storage, protected logs and routine backups. Vite development servers on 4000/5173 are local development services, not production hosting.

## Live Migration 008 readiness

The checksum matches the successful clone rehearsal. Live migration remains unexecuted. It is additive in intent but performs MariaDB DDL with implicit commits, enum modifications, data inserts and a tracker write. If it fails midway, SQL rollback cannot restore the earlier schema. Use a tested full backup and isolated restore, inspect each partial DDL result, then restore the complete schema/data snapshot or apply a specifically reviewed forward repair. Do not mix files from different points in time.

Affected live objects, based on the migration file, include:

- Tables created: `admin_role_permissions`, `inventory_adjustments`, `media_assets`, `admin_sessions`, `enquiry_internal_notes`, `media_asset_links`, `phase13_admin_migrations`.
- Columns/definitions changed on existing tables: roles, products, product_variants, product_documents, categories, brands, colours, colour_palettes, offers, enquiries and users. Changes include stock/product fields, role permissions version, images/sort fields, offer flags/terms, enquiry assignment/status, user display/login/creator fields, and enum extensions for archived/closed states.
- New indexes and foreign keys include unique variant SKU, enquiry status/created index, user creator link, enquiry assignment link, and the new management-table relationships. Inventory checks enforce a single target and nonnegative quantities.

The exact metadata and row-preservation comparison passed on the disposable restored clone in Phase 13F. Required migration grants there were SELECT, INSERT, CREATE, ALTER, INDEX and REFERENCES. Do not reuse clone credentials for live administration. Migration 008's prepare/checksum marker is not present live. Do not mark 001–006 applied.

## Owner and admin feature status

The code and isolated database-backed verifier establish implementation for overview, products/categories/brands/colours/palettes/offers CRUD, variants, image/document association, inventory adjustments/history, enquiries and internal notes, staff roles, sessions, settings and audit. The appointment module has no verified live persistence workflow and remains unavailable/proposed; do not report it as complete. No live owner password was supplied, so owner login is unverified. Live admin writes are not ready until Migration 008 is separately approved and deployed, runtime grants are reviewed, an authorized owner account is verified, and a rollback plan is tested.

## Required approvals and risks

Separate approval is required for root authentication changes, phpMyAdmin mode/password changes, account or privilege changes, Windows ACL/firewall edits, MariaDB downtime/restart, live Migration 008, owner account changes and public deployment. Scope, consequences and rollback steps are in [the live migration plan](LIVE_MIGRATION_008_PLAN.md), [database security report](DATABASE_SECURITY_REPORT.md), [deployment checklist](DEPLOYMENT_CHECKLIST.md) and [rollback plan](ROLLBACK_PLAN.md). Phase 14 was not started.
