# G.K TRADERS PAINTS

# APPROVED — PHASE 12 COMPLETE BACKEND AND MYSQL DATABASE INTEGRATION

## 1. EXISTING PROJECT WORKSPACE

Continue development directly in:

D:\G K paints

Use my original VS Code workspace.

Do not create another application or duplicate project.

Preserve all completed Phases 1–11.

I authorize routine, non-destructive implementation, database connectivity diagnostics, workspace edits, local command execution, testing and documentation updates through the normal supported approval process.

## 2. CURRENT VERIFIED BASELINE

- 107/107 unit tests passed.
- 112/112 Playwright tests passed.
- 219/219 total automated tests passed.
- ESLint passed.
- Production build passed.
- Production smoke passed.
- All eight responsive widths passed.
- Frontend port: 5173.
- Backend port: 4000.
- API liveness: HTTP 200.
- Database readiness: HTTP 503.
- Pending database migrations: 002–006, subject to verification.
- Verified store information remains pending.
- Real customer enquiry persistence remains pending.

Preserve all existing functionality and Git working changes.

## 3. SAVE PHASE 12 REQUIREMENTS

Create:

docs/PHASE_12_REQUIREMENTS.md

Save the complete requirements from this prompt into the document.

Use it as the implementation and acceptance checklist.

## 4. PHASE 12 OBJECTIVE

Restore actual MySQL/MariaDB database connectivity and complete the backend integration for all currently implemented website modules.

The primary acceptance requirement is:

GET /api/health/ready

Return HTTP 200 only when the database connection and required readiness checks genuinely succeed.

Do not modify the readiness endpoint to falsely report success.

## 5. DIAGNOSE XAMPP DATABASE CONNECTIVITY

Inspect the existing Windows environment.

Check:

- XAMPP installation.
- MySQL/MariaDB service status.
- Existing MariaDB processes.
- Port 3306 availability.
- Configured database host.
- Configured database port.
- MariaDB version.
- Database error logs.
- Existing connection pool.
- Database authentication.
- Database existence.
- Required database permissions.
- Existing environment configuration.

Determine the exact reason for HTTP 503 readiness.

Distinguish between:

- Database server stopped.
- Incorrect database port.
- Invalid credentials.
- Missing database.
- Missing permissions.
- Connection timeout.
- Incorrect environment configuration.
- Missing migrations.
- Database connection pool errors.

Do not delete database files or attempt destructive database recovery.

If starting XAMPP MySQL requires manual intervention, provide the exact instructions.

## 6. SECURE ENVIRONMENT CONFIGURATION

Inspect the existing configuration without exposing secret values.

Verify applicable variables:

NODE_ENV

PORT

FRONTEND_URL

DB_HOST

DB_PORT

DB_NAME

DB_USER

DB_PASSWORD

JWT_SECRET

PUBLIC_SITE_URL

BUSINESS_PHONE

BUSINESS_WHATSAPP

GOOGLE_MAPS_EMBED_URL

OPENAI_API_KEY

OPENAI_MODEL

Preserve the existing .env file.

Do not overwrite working credentials.

Do not print passwords, JWT secrets or API keys in terminal reports.

Update .env.example with safe placeholders only when necessary.

Ensure .env remains excluded from Git.

## 7. DATABASE ACCOUNT SECURITY

Use a dedicated restricted database account for the application.

Do not use the MariaDB root account as the application's normal runtime account.

Separate:

- Database administrative account.
- Migration execution account.
- Application runtime account.

Apply least-privilege permissions appropriate to the implemented features.

Do not grant unnecessary global privileges.

Do not enable unrestricted remote database access.

If administrator credentials or additional permissions are required, request them through the appropriate secure local configuration process.

Never hardcode credentials into source code.

## 8. DATABASE BACKUP AND SAFETY

Before making any schema changes:

- Identify the existing database.
- Inspect its schema.
- Check existing records without exposing private information.
- Determine migration history.
- Create a recoverable database backup.
- Verify the backup was created successfully.

Keep backups outside the public frontend directory and excluded from Git.

Do not drop the existing database.

Do not truncate tables.

Do not overwrite existing customer records.

Do not delete existing product records.

Do not execute destructive migrations without separate explicit approval.

## 9. DATABASE SCHEMA AUDIT

Inspect:

database/schema.sql

database/seed.sql

database/migrations/

Review all existing tables and relationships.

Verify applicable tables:

- roles
- users
- categories
- brands
- products
- product_images
- Product variants
- Product specifications
- Product documents
- Product models
- colours
- colour_palettes
- offers
- Offer relationships
- enquiries
- bookings
- customers
- loyalty_accounts
- loyalty_transactions
- rewards
- reward_redemptions
- blog_posts
- business_settings
- audit_logs

Check:

- Primary keys.
- Foreign keys.
- Unique constraints.
- Indexes.
- Column types.
- Required fields.
- Default values.
- Timestamp handling.
- Referential integrity.
- UTF8MB4 character encoding.

Preserve the existing architecture.

Do not create duplicate tables unnecessarily.

## 10. COMPLETE DATABASE MIGRATIONS

Inspect all migration files.

Verify and safely apply pending migrations in their actual dependency order.

Expected pending migrations include:

002 — Product catalogue enhancements.

003 — Product details and related information.

004 — Colour Gallery enhancements.

005 — Offers integration.

006 — Customer enquiry integration.

Confirm the actual filenames and contents before execution.

Create or improve migration tracking if necessary.

Record:

- Migration identifier.
- Applied timestamp.
- Migration status.
- Relevant checksum or version.

Do not blindly rerun already applied migrations.

Account for MariaDB DDL implicit commits.

Stop and report genuine migration conflicts.

Do not use destructive commands to force a migration to succeed.

## 11. VERIFIED DATABASE SEEDING

Inspect the existing seed scripts.

Ensure repeated seed execution does not create duplicate records.

Preserve the eight required product categories:

1. Interior Paints.
2. Exterior Paints.
3. Waterproofing.
4. Wood Coatings.
5. Metal Paints.
6. Putty.
7. Primer.
8. Brushes and Tools.

Preserve the six specified brands:

- Asian Paints.
- Berger Paints.
- Nerolac.
- Indigo Paints.
- Birla White.
- Dr. Fixit.

These are reference categories and brands from the project requirements.

Do not invent:

- Retail products.
- Product prices.
- Inventory quantities.
- Manufacturer shade codes.
- Product coverage specifications.
- Customer information.
- Active promotional offers.
- Store contact details.
- Dealership claims.

Use isolated test data only in dedicated test environments.

## 12. DATABASE CONNECTION POOL

Review the existing mysql2 connection implementation.

Implement or verify:

- Secure connection configuration.
- Connection pooling.
- Connection limits.
- Connection acquisition handling.
- Connection timeout.
- Parameterized queries.
- Appropriate error handling.
- Connection release.
- Graceful shutdown.
- Recovery following temporary database outages.

Avoid creating a new database connection for every request when a shared pool is appropriate.

Do not expose raw database errors publicly.

## 13. HEALTH AND READINESS ENDPOINTS

Preserve:

GET /api/health

This endpoint must confirm application liveness independently of database availability.

Complete:

GET /api/health/ready

This endpoint must verify actual database readiness.

Expected behavior:

- API running and database available: HTTP 200 readiness.
- API running and database unavailable: HTTP 503 readiness.
- API liveness remains independent.

Preserve the existing independent bounded liveness rate limit.

Do not expose database credentials, internal connection strings or sensitive diagnostics.

Add meaningful readiness tests.

## 14. COMPLETE PRODUCT CATALOGUE BACKEND

Verify actual database-backed functionality for:

GET /api/categories

GET /api/categories/:slug

GET /api/brands

GET /api/brands/:slug

GET /api/products

GET /api/products/:slug

GET /api/products/:slug/related

Use the actual supported route structure.

Verify:

- Published-record filtering.
- Category relationships.
- Brand relationships.
- Product details.
- Search.
- Filtering.
- Sorting.
- Pagination.
- Product variants.
- Product images.
- Verified specifications.
- Related products.
- Empty catalogue behavior.

Do not expose unpublished products.

## 15. COMPLETE COLOUR GALLERY BACKEND

Verify actual database-backed functionality for:

GET /api/colours

GET /api/colours/:slug

GET /api/palettes

GET /api/palettes/:slug

GET /api/colours/:slug/products

Ensure verified manufacturer data remains separate from illustrative digital colours.

Preserve all 130 illustrative colours.

Preserve local palette tools and offline functionality.

Do not publish test manufacturer shade records in the client database.

## 16. COMPLETE OFFERS BACKEND

Verify applicable endpoints:

GET /api/offers

GET /api/offers/:slug

GET /api/offers/:slug/products

Verify:

- Offer publication status.
- Active offers.
- Upcoming offers.
- Expired offers.
- Disabled offers.
- Validity dates.
- Brand and category relationships.
- Applicable products.
- Coupon availability.
- Safe discount representation.

Use controlled dates and isolated database fixtures.

Do not publish fictional promotions.

## 17. COMPLETE CUSTOMER ENQUIRY PERSISTENCE

Verify:

POST /api/enquiries

Test actual database persistence using an isolated test database.

Verify:

- General enquiries.
- Product enquiries.
- Colour enquiries.
- Paint calculator enquiries.
- Offer enquiries.
- Required field validation.
- Preferred contact method.
- Duplicate submission protection.
- Unique enquiry reference.
- Database error handling.
- Customer privacy.

Generate an enquiry reference only after successful persistence.

Do not expose private customer records through public APIs.

Do not send real customer communications during automated tests.

Do not insert test enquiries into the client database without separate approval.

## 18. COMPLETE BUSINESS SETTINGS INTEGRATION

Verify the existing public settings API and database configuration.

Support applicable public business information:

- Business name.
- Verified telephone.
- Verified WhatsApp number.
- Verified email.
- Verified store address.
- Business hours.
- Google Maps URL.
- Google Maps embed URL.
- Approved social media links.

Do not invent business information.

If actual store details are unavailable, keep these fields unconfigured.

Ensure all public pages use the same centralized business settings.

## 19. AUTHENTICATION FOUNDATION

Inspect existing authentication functionality.

Verify:

- Secure password hashing.
- JWT validation.
- Protected administrative routes.
- User role validation.
- Expired token handling.
- Invalid token handling.
- Disabled account handling where supported.
- Login rate limiting.

Provisioning a real owner account requires an approved local setup process and securely supplied credentials.

Do not create default production passwords.

Do not display credentials in reports.

The full administrative dashboard implementation belongs to Phase 13.

## 20. API SECURITY

Preserve and verify:

- Helmet security headers.
- CORS configuration.
- Request validation.
- Request body limits.
- Parameterized SQL.
- General API rate limits.
- Independent health rate limits.
- Login protection.
- Enquiry protection.
- Upload restrictions.
- Authorization middleware.

Test:

- SQL injection attempts.
- Invalid identifiers.
- Invalid query parameters.
- Unsupported sort values.
- Excessive pagination limits.
- Unauthorized administrative access.
- Unpublished record exposure.
- Oversized requests.
- Private data exposure.

Do not weaken existing security protections to obtain passing tests.

## 21. DATABASE PERFORMANCE

Inspect frequently executed database queries.

Verify suitable indexes for:

- Product slugs.
- Category slugs.
- Brand slugs.
- Published status.
- Product relationships.
- Colour searches.
- Offer validity dates.
- Enquiry references.
- Created timestamps.

Use query execution analysis where appropriate.

Avoid unnecessary full-table scans and duplicate queries.

Add indexes through safe additive migrations only when justified.

## 22. TRANSACTION AND DATA INTEGRITY

Use database transactions for genuinely related multi-step data changes.

Verify:

- Successful commit.
- Failed operation rollback.
- Unique constraint handling.
- Foreign key integrity.
- Duplicate submission protection.
- Concurrent request behavior.

Do not leave partially completed multi-table operations.

Do not introduce unnecessary transaction overhead for simple read operations.

## 23. FUTURE MODULE BACKEND FOUNDATION

Inspect existing database structures for:

- Painter bookings.
- Loyalty rewards.
- Blog posts.
- Digital catalogue.
- AI integration settings.

Verify existing schema compatibility.

Do not prematurely implement Phases 13–18.

Do not publish unfinished modules as fully operational.

Document their current backend foundation and outstanding requirements.

## 24. FRONTEND DATABASE INTEGRATION

Verify existing pages using the actual backend:

- Homepage.
- About Us.
- Products.
- Product details.
- Colour Gallery.
- Paint Calculator.
- Offers.
- Contact.

Ensure verified database data is displayed correctly.

Remove unnecessary production fixture dependencies.

Preserve isolated test fixtures for automated testing.

Keep the website usable during temporary database outages.

Do not replace missing live data with fabricated records.

## 25. DATABASE FAILURE RECOVERY

Test controlled database disconnection and reconnection in an isolated environment.

Verify:

- API liveness remains available.
- Readiness returns HTTP 503 during outage.
- Appropriate frontend error messages.
- Customer input preservation.
- Local calculator functionality.
- Illustrative Colour Gallery functionality.
- Connection recovery.
- Readiness returns HTTP 200 after recovery.

Do not interrupt a live production database without explicit authorization.

## 26. AUTOMATED DATABASE INTEGRATION TESTS

Create a dedicated integration testing configuration.

Use an isolated database distinct from the client database.

Add meaningful tests for:

- Database connection.
- Schema initialization.
- Migration tracking.
- Migration application.
- Safe repeated setup.
- Category persistence.
- Brand persistence.
- Product persistence.
- Colour persistence.
- Offer persistence.
- Customer enquiry persistence.
- Public settings.
- Authentication.
- Foreign key integrity.
- Transaction rollback.
- Connection recovery.
- API readiness.

Use controlled fixture records.

Clean up only test records in the isolated test database.

Never automatically reset the client database.

## 27. COMPLETE REGRESSION TESTING

Preserve all existing:

107 unit tests.

112 Playwright browser tests.

Run:

npm.cmd run test

npm.cmd run lint

npm.cmd run build

npm.cmd run test:e2e

npm.cmd run smoke:production

Run the new database integration tests separately if required.

Verify all existing route patterns.

Report actual test counts.

Do not skip failures.

Do not weaken existing behavioral assertions.

## 28. SERVER AND DATABASE VERIFICATION

Verify actual responses for:

Frontend:

http://localhost:5173/

Backend:

http://localhost:4000/api/health

Database readiness:

http://localhost:4000/api/health/ready

Reuse healthy existing frontend and backend processes.

Do not start duplicate servers.

Confirm:

- Frontend HTTP 200.
- API liveness HTTP 200.
- Database readiness HTTP 200 when genuinely connected.
- Actual MariaDB version.
- Migration status.
- Actual database-backed API results.

If readiness remains HTTP 503, identify the unresolved reason accurately.

## 29. RESPONSIVE REGRESSION

Verify that backend integration has not broken public page layouts.

Check:

320px

360px

390px

430px

768px

1024px

1440px

1920px

Preserve existing visual design and 3D features.

Do not redesign completed pages unnecessarily.

## 30. VERIFICATION EVIDENCE

Save appropriate sanitized evidence under:

docs/screenshots/phase-12/

Include:

- XAMPP MySQL running status, where available.
- API liveness response.
- Database readiness response.
- Database-backed catalogue.
- Verified category and brand responses.
- Contact enquiry success using isolated fixtures.
- Database unavailable fallback.
- Database integration test results.

Do not include passwords, tokens, connection strings or private customer information in screenshots.

Do not fabricate evidence.

## 31. DOCUMENTATION

Create:

docs/PHASE_12_REQUIREMENTS.md

docs/PHASE_12_REPORT.md

docs/DATABASE_INTEGRATION_GUIDE.md

docs/DATABASE_MIGRATION_GUIDE.md

docs/DATABASE_BACKUP_GUIDE.md

Update:

docs/API_DOCUMENTATION.md

docs/DATABASE_RELATIONSHIPS.md

docs/SETUP_GUIDE.md

docs/DEPLOYMENT_GUIDE.md

docs/DEVELOPMENT_ROADMAP.md

docs/QA_CHECKLIST.md

Document:

- Exact database connection issue.
- Implemented correction.
- Database architecture.
- Restricted account configuration.
- Migration status.
- Backup procedures.
- Backend endpoint verification.
- Actual persistence results.
- Security protections.
- Automated test results.
- Remaining business data requirements.

Never include real passwords or secrets.

# CONTINUOUS EXECUTION AUTHORIZATION

I authorize routine, non-destructive actions required to complete Phase 12 through the normal supported approval process.

Use the existing project:

D:\G K paints

If the standard command helper returns:

helper_unknown_error: setup refresh had errors

Use only officially supported execution and approval options.

Respect mandatory approval requirements and automatic reviewers.

Do not bypass security restrictions.

Do not recreate the project.

Do not reset Git.

Do not drop or truncate databases.

Do not delete existing customer or product records.

Do not expose credentials.

Do not fabricate database connectivity or test results.

If actual database credentials, service access or administrative permissions are unavailable, document the blocker and complete all independent implementation tasks.

Do not mark live database integration complete until actual connectivity and persistence have been verified.

# FINAL PHASE 12 REPORT

Provide:

1. Exact cause of database readiness HTTP 503.
2. Implemented database correction.
3. MariaDB connection status.
4. Database account security status.
5. Backup location.
6. Applied and pending migrations.
7. Database table verification.
8. Actual backend API results.
9. Customer enquiry persistence status.
10. Authentication verification.
11. Unit test results.
12. Database integration test results.
13. Playwright results.
14. ESLint and production build results.
15. Production smoke results.
16. API liveness.
17. Database readiness.
18. Remaining limitations.
19. Phase 13 readiness.

## Recovery addendum — 17 December 2026

- XAMPP MariaDB 10.4.32 was started through its supported `mysql_start.bat` wrapper and restricted to `127.0.0.1` in `my.ini`.
- A restricted `gk_app` runtime account was verified and configured in the ignored root `.env`. The `.env` ACL was narrowed to the owner, sandbox, Administrators and SYSTEM.
- A timestamped export was verified outside the repository before migrations. See [database backup guide](DATABASE_BACKUP_GUIDE.md) for its path, size, hash and export markers.
- The live client schema has 23 legacy tables but no `schema_migrations`; it conflicts with current migration assumptions, so no client migrations were applied.
- Existing `Berger`/`Indigo` names were changed to `Berger Paints`/`Indigo Paints` only after confirming zero products/brand links; IDs were preserved. Legacy category taxonomy still differs from the approved list and was not rewritten.
- The isolated `gk_test_*` database suite passed 7/7, including real API reads, enquiry persistence/idempotency, authentication, readiness and transaction rollback.
- Live readiness remains HTTP 503 and Phase 13 has not started.

## Final recovery verification — 17 December 2026

- The approved workspace was accessible through normal command execution. Node.js v24.21.0 and npm 11.19.0 ran successfully; existing Git work was preserved.
- MariaDB 10.4.32 is authenticated at `127.0.0.1:3306`. Exact row counts and object differences are in [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md).
- The verified external backup was restored successfully into a separate `gk_test_restore_20261217` schema. No restore or schema migration was applied to `gk_traders_paints`.
- Root inspection confirmed the live client has 23 legacy InnoDB/utf8mb4 tables and no `schema_migrations`. Migration statuses 001–006 remain unknown; no file was marked applied on the client.
- The live readiness failure is caused by the missing migration tracker and incompatible legacy columns/tables; the API also records `ER_BAD_FIELD_ERROR` and `ER_TABLEACCESS_DENIED_ERROR` for model queries. Liveness is HTTP 200, readiness HTTP 503, and database-backed categories/brands/products/colours/palettes/offers are HTTP 503. Settings are served in reference mode (HTTP 200).
- The three catalogue browser assertions were corrected to use approved display names. The three previously failing cases pass in the full suite. Full Playwright subsequently passed 112/112 with natural exit code 0.
- Unit tests 107/107, isolated DB tests 7/7, ESLint, build, and production smoke passed. Smoke reported liveness 200/readiness 503 with zero browser errors.
- A fresh verified backup was restored into `gk_test_liveverify_20261217_191935`; live and clone schema metadata and all 23 original table counts matched before the corrected adapter rehearsal.
- Corrected migration 007, checksum `FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0`, passed the isolated clone verifier, including populated product detail variant/document queries. This checksum supersedes the previously approved candidate and is awaiting review; no client DDL or customer write has run.
- Sanitized screenshots include liveness, readiness, category/brand unavailable responses, reference settings, homepage, Contact fallback and refreshed production smoke. No passwords or customer rows are included.
- Live readiness remains HTTP 503. Phase 12 remains incomplete until the corrected checksum is approved, client compatibility and runtime grants are applied safely, and live API/persistence acceptance passes. Phase 13 is not started.

## Final approved migration completion — 17 December 2026

This section supersedes the earlier recovery status above. The owner approved the corrected Migration 007 checksum, and the live operation is now complete.

- Migration 007 SHA-256 `FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0` was applied to `gk_traders_paints` after verifying the 31,792-byte external backup and exact 23-table baseline. Only the approved additive adapter was run; canonical migrations 001–006 remain unknown and unstamped.
- Post-migration validation initially stopped before recording the marker on MariaDB's nullable-column `DEFAULT NULL` representation. The check was corrected. A full comparison identified only automatic timestamp advances in six brands and twelve colours; those 18 `updated_at` values were restored from the verified backup under a write lock. Final original-column values, record counts, primary keys, indexes and constraints all match the pre-migration snapshot.
- The separate reconciliation marker now records the approved checksum. Restricted `gk_app` authentication and table-scoped API reads pass with no global DDL/account-management privileges.
- API liveness and genuine database readiness return HTTP 200. Categories (8), brands (6), empty products/colours/palettes/offers, unknown product-detail 404 and database settings were verified. Berger Paints/`berger` and Indigo Paints/`indigo` are verified. Enquiry persistence/idempotency, populated variant/document reads, successful temporary stored-user login and admin-session authorization were tested on the isolated restored clone; all fixtures were cleaned up.
- Final regression: 107/107 unit, 112/112 Playwright, 7/7 database integration, ESLint, production build and production smoke all passed. Smoke readiness was HTTP 200 with zero browser errors.
- Sanitized live evidence and responsive captures are in `docs/screenshots/phase-12/`; details are in [PHASE_12_REPORT.md](PHASE_12_REPORT.md) and [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md).
- Phase 12 acceptance is complete. Phase 13 has not started. Legacy category taxonomy, live product/business data, blog schema compatibility, and unknown historical 001–006 status remain disclosed constraints.

Stop after Phase 12.

Do not start Phase 13.
