# G.K TRADERS PAINTS

# APPROVED — PHASE 13 ADVANCED SECURE ADMIN DASHBOARD

## 1. EXISTING PROJECT WORKSPACE

Continue development directly in:

D:\G K paints

Use the existing VS Code workspace.

Do not create another project, application or duplicate workspace.

Preserve all completed functionality from Phases 1–12.

## 2. CURRENT VERIFIED BASELINE

- Phases 1–12 completed locally.
- Unit tests: 107/107 passed.
- Playwright tests: 112/112 passed.
- Database integration tests: 7/7 passed.
- Total automated tests: 226/226 passed.
- ESLint passed.
- Production build passed.
- Production smoke passed.
- Zero browser errors during production smoke.
- MariaDB port: 3306.
- Frontend port: 5173.
- Backend port: 4000.
- Frontend HTTP 200.
- API liveness HTTP 200.
- Database readiness HTTP 200.
- Migration 007 applied and verified.
- Original 23 legacy tables and records preserved.
- Restricted gk_app database account configured.
- Eight database category records.
- Six database brand records.
- Live owner authentication remains unverified.
- Historical migration statuses 001–006 remain unknown and unstamped.
- Approved live product and promotional records remain unavailable.

Review the Phase 12 report and schema reconciliation documentation before making changes.

## 3. SAVE PHASE 13 REQUIREMENTS

Create:

docs/PHASE_13_REQUIREMENTS.md

Save all requirements from this prompt.

Use this document as the implementation and acceptance checklist.

## 4. DEVELOPMENT OBJECTIVE

Build a professional, secure and responsive administration portal that allows authorized G.K Traders Paints staff to manage website operations through an intuitive interface.

The admin portal must use actual backend APIs and MariaDB persistence.

Do not use simulated CRUD operations, fictional statistics or frontend-only authentication.

## 5. ADMIN ROUTE STRUCTURE

Inspect the existing admin routes and extend them appropriately.

Suggested routes:

/admin/login

/admin

/admin/products

/admin/products/new

/admin/products/:id/edit

/admin/categories

/admin/brands

/admin/colours

/admin/palettes

/admin/offers

/admin/enquiries

/admin/customers

/admin/inventory

/admin/media

/admin/users

/admin/settings

/admin/audit-logs

/admin/profile

Use nested protected routes where appropriate.

Preserve all existing public website routes.

Update route documentation and regression coverage.

## 6. PROFESSIONAL ADMIN DESIGN SYSTEM

Create a distinctive enterprise dashboard while retaining the G.K Traders Paints brand identity.

Primary colours:

- Charcoal: #252525
- Tangerine Orange: #FF781F
- Vanilla Cream: #FFF9ED
- White: #FFFFFF
- Soft Grey: #F4F6F8
- Mint Green: #78DFC0
- Sky Blue: #62C9F5
- Lavender: #A78BFA

Use existing Sora and Plus Jakarta Sans typography.

Design requirements:

- Premium sidebar navigation.
- Responsive top navigation.
- Breadcrumbs.
- Dashboard cards.
- Professional data tables.
- Search and filtering.
- Status indicators.
- Accessible dropdown menus.
- Confirmation dialogs.
- Loading skeletons.
- Toast notifications.
- Empty states.
- Error states.
- Responsive mobile navigation.

Keep the admin portal practical and efficient.

Avoid unnecessary 3D animation in data-management screens.

## 7. SECURE ADMIN LOGIN

Enhance the existing admin authentication system.

Login page requirements:

- G.K Traders Paints branding.
- Username or email according to the existing account architecture.
- Password.
- Show or hide password.
- Remember-me option only if securely supported.
- Loading state.
- Accessible validation.
- Generic authentication error messages.
- Secure session handling.

Do not reveal whether a particular user account exists.

Do not create hardcoded credentials.

Do not display demo passwords on the live login page.

Do not allow unrestricted public registration of administrators.

## 8. OWNER ACCOUNT PROVISIONING

Inspect the existing:

backend/scripts/create-admin.js

Existing users table.

Existing roles table.

Existing authentication middleware.

Provide a secure local owner-account provisioning process.

Requirements:

- Password entered securely by the authorized owner.
- Password hashing using the existing reviewed authentication architecture.
- Unique account validation.
- Appropriate administrative role.
- No plaintext password storage.
- No password logging.
- No default production credentials.

Do not overwrite an existing owner account.

Do not reset existing passwords without explicit authorization.

If owner credentials are unavailable, complete implementation using isolated test accounts and document live owner provisioning as pending.

## 9. AUTHENTICATION AND SESSION SECURITY

Verify and strengthen:

- Password hashing.
- JWT signature verification.
- Token expiration.
- Logout.
- Session expiration.
- Invalid token handling.
- Disabled account handling.
- Login rate limiting.
- Authentication middleware.
- Server-side authorization.

Use a documented secure token-storage strategy.

If using secure HTTP-only cookies, implement appropriate CSRF protection and cookie settings.

Avoid storing sensitive authentication credentials in persistent browser storage.

Do not rely solely on frontend route protection.

Every protected backend endpoint must independently verify authentication and permissions.

## 10. ROLE-BASED ACCESS CONTROL

Implement or enhance roles using the existing database architecture.

Suggested roles:

SUPER_ADMIN

STORE_ADMIN

PRODUCT_MANAGER

CUSTOMER_SUPPORT

CONTENT_MANAGER

READ_ONLY

Define a documented permission matrix.

Example permissions:

SUPER_ADMIN:

Full authorized system management.

STORE_ADMIN:

Business operations, products, offers, enquiries and inventory.

PRODUCT_MANAGER:

Products, categories, brands and stock.

CUSTOMER_SUPPORT:

Customer enquiries and approved customer information.

CONTENT_MANAGER:

Colours, palettes, promotional content and media.

READ_ONLY:

Authorized read-only dashboard access.

Prevent privilege escalation.

Do not allow ordinary users to grant themselves administrative roles.

Do not permit deletion or deactivation of the last authorized super administrator.

## 11. ADMIN DASHBOARD OVERVIEW

Create a premium overview dashboard.

Display genuine database-derived metrics:

- Total products.
- Published products.
- Draft products.
- Total categories.
- Total brands.
- Available verified colours.
- Active offers.
- Upcoming offers.
- Expired offers.
- New customer enquiries.
- Pending enquiries.
- Resolved enquiries.
- Low-stock products where stock tracking is enabled.
- Database connection status.

Support appropriate charts:

- Product distribution by category.
- Enquiries over time.
- Enquiries by type.
- Product publication status.
- Offer status distribution.
- Inventory status.

Use actual data.

If no records are available, display zero values or meaningful empty states.

Do not fabricate sales, revenue, customers or website traffic.

## 12. PRODUCT MANAGEMENT

Implement complete product administration.

Allow authorized users to:

- Create products.
- Edit products.
- View products.
- Search products.
- Filter products.
- Save drafts.
- Publish products.
- Unpublish products.
- Archive products.

Use permanent deletion only where explicitly supported and separately authorized.

Product fields should reuse the verified schema and support applicable:

- Product name.
- Unique slug.
- SKU.
- Category.
- Brand.
- Product description.
- Short description.
- Surface type.
- Paint type.
- Finish.
- Coverage.
- Drying time.
- Application method.
- Number of recommended coats.
- Available packaging.
- Product price.
- Stock quantity.
- Product images.
- Product documents.
- Product variants.
- Publication status.
- Featured status.

Validate all required fields.

Preserve stable product identifiers and public URLs.

Do not manufacture missing product specifications.

## 13. PRODUCT VARIANT MANAGEMENT

Use the product_variants table introduced through the approved Migration 007 reconciliation.

Support applicable:

- Variant name.
- SKU.
- Packaging quantity.
- Packaging unit.
- Colour.
- Finish.
- Price.
- Stock quantity.
- Availability.
- Publication status.

Prevent duplicate SKU values.

Use decimal-safe currency and quantity handling.

Ensure variant changes are reflected correctly on public product pages.

Do not automatically publish incomplete variants.

## 14. PRODUCT IMAGE MANAGEMENT

Implement secure product image management.

Allow authorized users to:

- Upload images.
- Preview images.
- Reorder images.
- Set a primary product image.
- Edit alternative text.
- Remove image associations.

Support appropriate raster image formats.

Validate actual file contents, not only filename extensions.

Enforce file-size limits.

Generate safe server-side filenames.

Prevent path traversal, executable uploads and unauthorized file access.

Do not accept arbitrary HTML or SVG uploads without a reviewed sanitization process.

Do not delete shared media files while other products reference them.

## 15. PRODUCT DOCUMENT MANAGEMENT

Use the product_documents table.

Support approved documents such as:

- Technical data sheets.
- Safety data sheets.
- Manufacturer brochures.
- Application instructions.

Validate file formats and sizes.

Provide secure upload and download behavior.

Do not fabricate manufacturer certificates or documentation.

Ensure unpublished product documents are not unintentionally exposed.

## 16. CATEGORY MANAGEMENT

Implement category administration using the actual database.

Support:

- Add category.
- Edit category.
- Category description.
- Category image.
- Display order.
- Publication status.

Inspect the eight existing legacy category records.

Compare them against the approved reference taxonomy:

Interior Paints.

Exterior Paints.

Waterproofing.

Wood Coatings.

Metal Paints.

Putty.

Primer.

Brushes and Tools.

Document naming differences.

Do not automatically rename or replace legacy categories in a way that breaks identifiers, slugs or product relationships.

Prevent deletion of categories with dependent products.

## 17. BRAND MANAGEMENT

Implement brand administration.

Preserve existing brand identifiers and stable slugs.

Approved brand display names include:

Asian Paints.

Berger Paints.

Nerolac.

Indigo Paints.

Birla White.

Dr. Fixit.

Allow authorized users to manage:

- Brand name.
- Brand description.
- Brand logo.
- Website URL.
- Display order.
- Publication status.

Do not invent authorized dealership or manufacturer partnership claims.

Prevent unsafe deletion of referenced brands.

## 18. COLOUR MANAGEMENT

Integrate the verified Colour Gallery database structures.

Support:

- Colour name.
- Manufacturer shade code.
- HEX value.
- RGB representation.
- Colour family.
- Brand association.
- Colour description.
- Finish compatibility.
- Related products.
- Publication status.

Validate HEX and colour values.

Keep the existing 130 illustrative digital colours separate from verified manufacturer shades.

Do not convert illustrative colours into claimed manufacturer products automatically.

## 19. COLOUR PALETTE MANAGEMENT

Allow authorized users to:

- Create palettes.
- Edit palettes.
- Add and remove colours.
- Reorder colours.
- Set palette name.
- Add description.
- Save drafts.
- Publish palettes.
- Archive palettes.

Preserve customer-saved local palettes independently.

Do not modify customers' browser-local palette data through administrative operations.

## 20. OFFER MANAGEMENT

Create an advanced promotional management interface.

Support applicable:

- Offer title.
- Unique slug.
- Description.
- Offer type.
- Percentage discount.
- Fixed amount discount.
- Coupon code.
- Start date and time.
- End date and time.
- Minimum purchase value.
- Maximum discount value.
- Applicable products.
- Applicable brands.
- Applicable categories.
- Terms and conditions.
- Featured status.
- Draft status.
- Publication status.
- Disabled status.

Validate:

- Date ranges.
- Discount values.
- Coupon uniqueness where required.
- Product eligibility.
- Publication requirements.

Support an offer preview before publishing.

Use Asia/Kolkata as the documented default timezone.

Do not allow expired offers to be redeemed.

Ensure public offer pages update according to actual published data.

## 21. CUSTOMER ENQUIRY MANAGEMENT

Implement a secure enquiry inbox.

Support:

- Search enquiries.
- Filter enquiries.
- Filter by date.
- Filter by enquiry type.
- Filter by status.
- View complete enquiry context.
- Assign enquiries to authorized staff.
- Update enquiry status.
- Add internal notes.

Supported statuses:

New.

In progress.

Resolved.

Closed.

Display applicable context:

- Customer name.
- Contact information.
- Product enquiry.
- Selected colour.
- Paint calculator estimate.
- Offer enquiry.
- Project notes.
- Creation date.

Protect customer personal information.

Only authorized staff may access customer enquiries.

Do not automatically send emails or WhatsApp messages.

Provide explicit contact actions using verified information.

## 22. CUSTOMER MANAGEMENT

Inspect the existing customers table.

Implement authorized customer directory functionality where schema compatibility supports it.

Support:

- Customer search.
- Customer profile.
- Related enquiries.
- Contact preferences.
- Relevant customer history.

Collect and expose only necessary information.

Do not invent purchase histories.

Do not automatically convert every enquiry into a marketing contact.

Do not provide unrestricted customer data exports.

Any export feature must enforce permissions, data minimization and appropriate audit logging.

## 23. INVENTORY MANAGEMENT

Implement a practical stock-management foundation based on actual supported database fields.

Support:

- Product stock.
- Variant stock.
- Available quantity.
- Low-stock threshold.
- In-stock status.
- Out-of-stock status.
- Stock adjustment history.

Where additional schema is required, prepare an additive migration for separate review.

Use transactions for stock adjustments.

Prevent invalid negative inventory.

Record the authorized user responsible for each adjustment.

Do not fabricate inventory quantities.

Distinguish unconfigured stock from confirmed zero stock.

Do not implement a full billing or sales system unless separately requested.

## 24. MEDIA LIBRARY

Create a reusable administrative media library.

Support:

- Product images.
- Category images.
- Brand logos.
- Offer artwork.
- Approved documents.

Provide:

- Upload.
- Preview.
- Search.
- File-type filtering.
- File metadata.
- Alternative text.
- Reference usage information.

Apply appropriate file security and access controls.

Do not expose server filesystem paths publicly.

## 25. BUSINESS SETTINGS MANAGEMENT

Connect the admin portal to the centralized business settings architecture.

Allow authorized staff to manage:

- Business name.
- Verified store address.
- Telephone number.
- WhatsApp number.
- Email address.
- Business hours.
- Weekly holidays.
- Special opening hours.
- Google Maps URL.
- Google Maps embed URL.
- Approved social media URLs.
- Public website settings.

Validate all fields.

Preview changes before publishing where appropriate.

Ensure updated public information appears consistently across the website.

Never expose environment secrets or internal application settings through public APIs.

## 26. USER AND STAFF MANAGEMENT

Allow only appropriately authorized administrators to:

- View staff accounts.
- Create staff accounts.
- Assign approved roles.
- Disable accounts.
- Re-enable accounts.
- Initiate secure password reset procedures.
- Review relevant account activity.

Prevent unauthorized role changes.

Prevent self-escalation.

Never expose password hashes.

Never display passwords in staff tables, logs or API responses.

Require appropriate authorization for sensitive operations.

## 27. ADMIN PROFILE

Implement a secure personal profile interface.

Support:

- Current user information.
- Assigned role.
- Update permitted profile fields.
- Change password.
- Logout.
- Session information where supported.

Require current-password verification for password changes.

Do not expose other users' authentication secrets.

## 28. AUDIT LOGGING

Reuse the existing audit_logs architecture.

Record meaningful administrative events:

- Successful and failed login events.
- Product creation and modification.
- Product publication changes.
- Category changes.
- Brand changes.
- Colour changes.
- Offer changes.
- Inventory adjustments.
- Enquiry status changes.
- Business settings changes.
- Staff role changes.
- Account deactivation.

Record applicable:

- Actor identifier.
- Action.
- Entity type.
- Entity identifier.
- Timestamp.
- Sanitized change information.

Do not log passwords, tokens or unnecessary customer personal information.

Prevent ordinary staff from modifying audit history.

## 29. ADVANCED DATA TABLES

Develop reusable administrative table components.

Support:

- Search.
- Sorting.
- Pagination.
- Filter chips.
- Status badges.
- Column visibility where appropriate.
- Responsive layouts.
- Row selection.
- Safe bulk actions where authorized.
- Loading states.
- Empty states.
- Error states.

Use server-side pagination for large datasets.

Validate all query parameters.

Do not execute destructive bulk actions without explicit confirmation and authorization.

## 30. FORM AND CRUD EXPERIENCE

Develop reusable administrative form components.

Support:

- Field validation.
- Required indicators.
- Unsaved-change warnings.
- Save draft.
- Save changes.
- Preview.
- Submission loading.
- Duplicate submission prevention.
- Success notification.
- Error notification.
- Cancel action.

Never display successful database updates until the backend confirms persistence.

Preserve form values when a network or database request fails.

Handle concurrent modifications safely where appropriate.

## 31. ADMIN BACKEND APIs

Inspect existing admin routes and controllers.

Complete applicable authenticated endpoints under:

/api/admin

Provide appropriate management endpoints for:

- Dashboard statistics.
- Products.
- Product variants.
- Product images.
- Product documents.
- Categories.
- Brands.
- Colours.
- Palettes.
- Offers.
- Enquiries.
- Customers.
- Inventory.
- Media.
- Business settings.
- Users.
- Audit logs.

Use the existing API conventions.

Implement server-side authentication and permission checks.

Use parameterized SQL queries.

Validate request bodies, identifiers and query parameters.

Return controlled errors.

Do not expose private records through public APIs.

## 32. DATABASE MIGRATION SAFETY

Migration 007 has already been applied and verified.

Preserve its approved checksum and reconciliation marker.

Historical migrations 001–006 remain unknown and unstamped.

Do not blindly apply or mark those migrations.

Inspect actual live schema compatibility before adding new tables or columns.

If additional structures are required, prepare an additive migration, such as:

database/migrations/008_admin_management.sql

Create it only when genuinely necessary.

Test it on an isolated restored database.

Verify:

- Existing record preservation.
- Schema compatibility.
- Indexes and constraints.
- Migration checksum.
- Repeat-run behavior.
- Recovery procedure.

Obtain separate approval for any new client database migration after the exact SQL and checksum have been reviewed.

Do not reset, drop or truncate the client database.

## 33. DATABASE ACCOUNT PERMISSIONS

The application currently uses the restricted gk_app account.

Inspect its existing table-scoped permissions.

Grant additional permissions only when required and separately authorized.

Do not give the runtime account global administrative privileges.

Keep schema migration privileges separate from normal runtime access.

Do not use root as the normal application account.

Document the required permission matrix.

## 34. ADMIN SECURITY REQUIREMENTS

Protect against:

- Unauthorized API access.
- Broken access control.
- SQL injection.
- Cross-site scripting.
- CSRF where applicable.
- Session theft.
- Brute-force login attempts.
- Privilege escalation.
- Insecure direct object references.
- Mass assignment.
- Malicious file uploads.
- Path traversal.
- Exposure of unpublished content.
- Customer information disclosure.

Preserve:

- Helmet security headers.
- CORS restrictions.
- API rate limits.
- Independent liveness rate limits.
- Enquiry submission protection.
- Existing authentication and validation middleware.

Do not weaken security checks to obtain passing tests.

## 35. PUBLIC WEBSITE INTEGRATION

Verify that authorized administrative changes are reflected in the appropriate public modules.

Examples:

Published products appear in the catalogue.

Published product variants appear on product details.

Published colours appear in the verified Colour Gallery.

Published palettes appear in palette browsing.

Active published offers appear on the Offers page.

Updated business settings appear in Contact, navigation and footer.

Draft and archived content must not appear publicly.

Use isolated fixtures to verify publication behavior.

Do not publish fictional products or promotions in the client database.

## 36. DATABASE FAILURE HANDLING

If MariaDB becomes unavailable:

- Admin login must fail safely where authentication cannot be verified.
- Existing sessions must not permit unverified writes.
- Display accurate database-unavailable messages.
- Preserve unsaved form inputs where appropriate.
- Do not simulate successful changes.
- Do not queue sensitive customer information in unsecured browser storage.

API liveness must remain independent.

Readiness must report HTTP 503 during genuine database unavailability.

## 37. RESPONSIVE ADMIN DESIGN

Verify the admin portal at:

320px.

360px.

390px.

430px.

768px.

1024px.

1440px.

1920px.

Verify:

- Login page.
- Sidebar.
- Dashboard cards.
- Charts.
- Data tables.
- Forms.
- Image uploads.
- Enquiry details.
- Confirmation dialogs.
- User management.
- Settings.

Use appropriate mobile table overflow or card layouts.

Prevent page-level horizontal overflow and inaccessible controls.

## 38. ACCESSIBILITY

Implement:

- Semantic HTML.
- Visible keyboard focus.
- Accessible form labels.
- Accessible table headings.
- Dialog focus management.
- Keyboard navigation.
- Screen-reader-friendly validation.
- Accessible status notifications.
- Reduced-motion support.
- Appropriate colour contrast.

Administrative functionality must not depend only on mouse interaction.

## 39. FUTURE MODULE BOUNDARIES

Do not prematurely implement:

Phase 14 — AI Room Colour Visualizer.

Phase 15 — AI Colour Recommendations.

Phase 16 — Painter Booking.

Phase 17 — Loyalty Rewards.

Phase 18 — Blog and Digital Catalogue.

Where useful, provide clearly identified navigation foundations for future management modules.

Do not advertise unfinished functionality as operational.

Document the unavailable legacy blog feed for Phase 18 reconciliation.

## 40. AUTOMATED UNIT TESTING

Preserve all existing 107 unit tests.

Add meaningful tests covering:

- Admin login validation.
- Password security.
- Session expiration.
- Invalid authentication tokens.
- Role permissions.
- Unauthorized access.
- Product validation.
- Product publication.
- Variant validation.
- Category dependencies.
- Brand dependencies.
- Colour validation.
- Palette validation.
- Offer date validation.
- Enquiry status transitions.
- Inventory adjustments.
- Business settings validation.
- User role restrictions.
- Audit log sanitization.
- Upload validation.
- Database failure handling.

## 41. DATABASE INTEGRATION TESTING

Preserve all seven existing database integration tests.

Add isolated integration tests for applicable:

- Admin authentication.
- Successful temporary-user login.
- Role-based permissions.
- Product creation and updates.
- Product publication.
- Product variants.
- Product documents.
- Category management.
- Brand management.
- Colour management.
- Palette management.
- Offer management.
- Enquiry updates.
- Inventory transactions.
- Business settings updates.
- Audit logging.
- Transaction rollback.

Use only guarded isolated gk_test_* databases.

Clean up isolated test fixtures.

Do not insert fictional catalogue records, staff accounts or enquiries into the client database.

## 42. PLAYWRIGHT BROWSER TESTING

Preserve all existing 112 Playwright tests.

Create:

tests/e2e/phase13.spec.js

Add meaningful tests for:

- Admin login page.
- Protected routes.
- Successful isolated admin login.
- Failed login.
- Session expiration.
- Logout.
- Dashboard rendering.
- Actual dashboard metrics.
- Product creation.
- Product editing.
- Draft and publish behavior.
- Product variants.
- Category management.
- Brand management.
- Colour management.
- Palette management.
- Offer management.
- Enquiry management.
- Inventory management.
- Media uploads.
- User permissions.
- Business settings.
- Audit logs.
- Unauthorized actions.
- Database failure states.
- Keyboard accessibility.
- All eight responsive widths.

Use isolated test fixtures and secure temporary credentials.

Do not test destructive operations against client data.

## 43. COMPLETE REGRESSION VERIFICATION

Run:

npm.cmd run test

npm.cmd run lint

npm.cmd run build

npm.cmd run test:e2e

npm.cmd run smoke:production

Run the existing dedicated database integration test command.

Preserve the verified baseline:

- 107 unit tests.
- 112 Playwright tests.
- 7 database integration tests.
- 226 total automated tests.

Add new tests for Phase 13 functionality.

Capture actual final exit codes.

Ensure all test runners terminate correctly.

Verify frontend HTTP 200.

Verify API liveness HTTP 200.

Verify database readiness HTTP 200.

Reuse existing healthy development servers.

Do not start duplicate processes.

## 44. SCREENSHOT VERIFICATION

Capture actual screenshots under:

docs/screenshots/phase-13/

Required screenshots:

- Admin login.
- Desktop dashboard.
- Mobile dashboard.
- Dashboard statistics.
- Product management.
- Create product form.
- Edit product form.
- Product variants.
- Product documents.
- Categories.
- Brands.
- Colours.
- Palettes.
- Offers.
- Customer enquiries.
- Customer directory.
- Inventory.
- Media library.
- User management.
- Business settings.
- Audit logs.
- Permission-denied state.
- Database-unavailable state.

Capture responsive screenshots at all eight required widths.

Clearly label screenshots containing test fixtures.

Do not expose passwords, session tokens or actual private customer information.

Inspect screenshots and correct visual defects.

## 45. DOCUMENTATION

Create:

docs/PHASE_13_REQUIREMENTS.md

docs/PHASE_13_REPORT.md

docs/ADMIN_DASHBOARD_GUIDE.md

docs/ADMIN_AUTHENTICATION_GUIDE.md

docs/ADMIN_PERMISSIONS_MATRIX.md

docs/ADMIN_PRODUCT_MANAGEMENT_GUIDE.md

docs/ADMIN_SECURITY_GUIDE.md

Update:

docs/API_DOCUMENTATION.md

docs/DATABASE_RELATIONSHIPS.md

docs/DATABASE_MIGRATION_GUIDE.md

docs/SETUP_GUIDE.md

docs/DEPLOYMENT_GUIDE.md

docs/DESIGN_SYSTEM.md

docs/DEVELOPMENT_ROADMAP.md

docs/QA_CHECKLIST.md

Document actual implemented functionality, configuration requirements, permissions, test results and remaining limitations.

# CONTINUOUS EXECUTION AUTHORIZATION

I authorize routine, non-destructive implementation, diagnostics, workspace edits, local command execution, isolated database testing, automated testing, screenshot capture and documentation through the normal supported approval process.

Continue using:

D:\G K paints

Preserve all completed Phases 1–12.

Respect mandatory approvals and security restrictions.

Do not bypass sandbox protections.

Do not recreate the project.

Do not reset Git.

Do not delete existing records.

Do not blindly apply database migrations.

Do not expose credentials.

Do not create default production passwords.

Do not grant unrestricted administrative database permissions.

Do not fabricate products, prices, stock, customer records, statistics or verification results.

Prepare any genuinely required new migration for review before applying it to the client database.

If live owner credentials are unavailable, document that limitation and verify authentication using isolated temporary accounts.

# FINAL PHASE 13 ACCEPTANCE REPORT

Provide:

1. Completed admin modules.
2. Created and modified files.
3. Admin authentication verification.
4. Owner account provisioning status.
5. Role and permission verification.
6. Product management verification.
7. Category and brand management verification.
8. Colour and palette management verification.
9. Offer management verification.
10. Enquiry management verification.
11. Inventory management verification.
12. Media upload security verification.
13. Business settings verification.
14. Audit logging verification.
15. Database migration status.
16. Runtime account permission status.
17. Actual unit test results.
18. Actual database integration test results.
19. Actual Playwright results.
20. ESLint and production build results.
21. Production smoke results.
22. Responsive verification.
23. Screenshot locations.
24. API liveness.
25. Database readiness.
26. Remaining blockers.
27. Phase 14 readiness.

Stop after Phase 13.

Do not start Phase 14.

## Phase 13B approved completion requirements

# G.K TRADERS PAINTS

# APPROVED — PHASE 13B COMPLETE ADMIN MANAGEMENT FUNCTIONALITY

## 1. EXISTING WORKSPACE

Continue development directly in:

D:\G K paints

Use my original VS Code workspace.

Do not create another project, application or workspace.

Preserve all completed Phases 1–12 and existing Phase 13 development.

## 2. CURRENT VERIFIED BASELINE

- Unit tests: 109/109 passed.
- Playwright tests: 118/118 passed.
- Database integration tests: 7/7 passed.
- Total automated tests: 234/234 passed.
- ESLint passed.
- Production build passed.
- Production smoke passed.
- Zero browser errors.
- 32 Phase 13 screenshots captured.
- Frontend HTTP 200.
- API liveness HTTP 200.
- Database readiness HTTP 200.
- Admin login interface implemented.
- Role-based access checks implemented.
- Database-backed read views implemented.
- Migration 008 rehearsed on an isolated database.
- Migration 008 has not been applied to the client database.
- Live owner authentication remains unverified.

Current Phase 13 implementation is read-only.

Do not mark Phase 13 complete until the required administrative write operations have been implemented and verified.

## 3. REVIEW EXISTING IMPLEMENTATION

Read:

docs/PHASE_13_REQUIREMENTS.md

docs/PHASE_13_REPORT.md

docs/ADMIN_DASHBOARD_GUIDE.md

docs/ADMIN_AUTHENTICATION_GUIDE.md

docs/ADMIN_PERMISSIONS_MATRIX.md

docs/ADMIN_SECURITY_GUIDE.md

Inspect the existing frontend admin components, backend controllers, routes, models, validation modules and authentication middleware.

Reuse existing components.

Do not rebuild the dashboard from scratch.

## 4. MIGRATION 008 REVIEW

Inspect the existing candidate:

database/migrations/008_admin_management.sql

Previously reported SHA-256:

98C443FB9E5C6D48F8AF879996B6DAB50C6DF9CEC5D768CA845035E4A3EA5DB6

Verify the actual migration filename and checksum.

Inspect whether this migration supports all remaining Phase 13 functionality.

Prepare additional additive changes only when genuinely required.

If Migration 008 needs modification, calculate its revised checksum and document the changes.

Do not apply Migration 008 to the live client database without separate checksum-specific approval.

Preserve Migration 007 and its reconciliation marker.

Historical migrations 001–006 remain unknown and unstamped.

Do not blindly execute or mark them applied.

## 5. COMPLETE PRODUCT CRUD

Implement actual database-backed product management.

Allow authorized administrators to:

- Create products.
- Edit products.
- Save draft products.
- Preview products.
- Publish products.
- Unpublish products.
- Archive products.
- Search products.
- Filter products.
- Sort products.
- Manage featured status.

Support applicable fields:

- Product name.
- Slug.
- SKU.
- Brand.
- Category.
- Description.
- Short description.
- Paint type.
- Surface type.
- Finish.
- Coverage.
- Recommended coats.
- Drying time.
- Application method.
- Packaging.
- Price.
- Stock quantity.
- Product specifications.
- Images.
- Documents.
- Variants.

Validate all inputs on both frontend and backend.

Use parameterized database queries.

Preserve existing identifiers and slugs.

Do not fabricate product data.

Do not display success until persistence is confirmed.

## 6. PRODUCT VARIANT MANAGEMENT

Implement complete variant management.

Allow authorized users to:

- Add variants.
- Edit variants.
- Archive variants.
- Configure packaging.
- Configure variant prices.
- Configure stock.
- Configure colour and finish.
- Manage variant SKU.
- Manage publication status.

Use decimal-safe calculations for monetary values and quantities.

Prevent duplicate SKU values where required.

Ensure published variants are reflected correctly on public product pages.

## 7. CATEGORY AND BRAND MANAGEMENT

Implement actual create and edit workflows for categories and brands.

Support:

- Name.
- Description.
- Image or logo.
- Display order.
- Publication status where supported.

Prevent unsafe deletion of referenced records.

Preserve existing category and brand relationships.

Maintain the stable berger and indigo slugs.

Preserve the approved Berger Paints and Indigo Paints display names.

Do not automatically replace existing legacy category records.

## 8. VERIFIED COLOUR MANAGEMENT

Implement:

- Create verified shade.
- Edit shade.
- Save draft.
- Publish shade.
- Unpublish shade.
- Archive shade.
- Associate brand.
- Associate products.

Validate:

- Colour name.
- Manufacturer shade code.
- HEX value.
- Colour family.
- Brand relationship.
- Applicable finish.

Keep manufacturer-verified colours separate from the existing 130 illustrative digital colours.

Do not publish illustrative colours as confirmed manufacturer shades.

## 9. COLOUR PALETTE MANAGEMENT

Implement:

- Create palette.
- Edit palette.
- Add verified colours.
- Remove colours.
- Reorder colours.
- Save drafts.
- Publish palettes.
- Unpublish palettes.
- Archive palettes.

Preserve browser-local customer palettes independently.

Ensure database-backed published palettes appear correctly in the public Colour Gallery.

## 10. COMPLETE OFFER CRUD

Implement:

- Create promotional offer.
- Edit offer.
- Save draft.
- Preview offer.
- Publish offer.
- Disable offer.
- Archive offer.

Support:

- Offer title.
- Description.
- Discount type.
- Percentage discount.
- Fixed discount.
- Coupon code.
- Validity dates.
- Eligible products.
- Eligible categories.
- Eligible brands.
- Minimum purchase.
- Maximum discount.
- Terms and conditions.
- Featured status.

Validate all offer conditions.

Preserve Asia/Kolkata timezone handling.

Prevent publication of invalid offers.

Do not publish fictional promotions into the client database.

## 11. CUSTOMER ENQUIRY MANAGEMENT

Complete the secure enquiry inbox.

Implement:

- View enquiry.
- Assign enquiry to authorized staff.
- Update status.
- Add internal notes.
- Filter by enquiry type.
- Filter by status.
- Filter by date.
- View related product, colour, calculator and offer information.

Supported statuses:

New.

In progress.

Resolved.

Closed.

Protect customer personal information.

Record authorized enquiry changes in the audit log.

Do not send automatic external messages.

## 12. CUSTOMER DIRECTORY

Complete applicable customer management functionality supported by the actual database.

Allow authorized staff to:

- View customer details.
- Search customers.
- Edit permitted customer information.
- Review related enquiries.
- Manage contact preferences where supported.

Do not fabricate purchase histories.

Do not automatically register customers for marketing.

Enforce strict customer-data permissions.

## 13. INVENTORY MANAGEMENT

Implement actual stock-management functionality.

Allow authorized staff to:

- View product stock.
- View variant stock.
- Increase stock.
- Decrease stock.
- Set low-stock thresholds.
- View stock adjustment history.

Requirements:

- Use database transactions.
- Prevent negative inventory.
- Handle concurrent stock updates safely.
- Record adjustment reasons.
- Record authorized actor.
- Record timestamps.
- Generate corresponding audit events.

Distinguish unknown stock from confirmed zero stock.

Do not invent existing inventory quantities.

## 14. SECURE MEDIA MANAGEMENT

Complete administrative image and document upload functionality.

Support:

- Product images.
- Category images.
- Brand logos.
- Offer images.
- Manufacturer documents.

Implement:

- Upload.
- Preview.
- Metadata.
- Alternative text.
- Primary image selection.
- Image ordering.
- Product and variant associations.
- Safe association removal.

Security requirements:

- Validate actual file signatures.
- Restrict file types.
- Enforce file-size limits.
- Generate safe filenames.
- Prevent path traversal.
- Prevent executable uploads.
- Prevent unauthorized file access.
- Prevent unpublished document exposure.

Do not delete shared media files while references remain.

Do not accept arbitrary executable content or unsanitized SVG uploads.

## 15. BUSINESS SETTINGS MANAGEMENT

Implement database-backed settings editing.

Support:

- Business name.
- Store address.
- Telephone.
- WhatsApp.
- Email.
- Google Maps URL.
- Google Maps embed URL.
- Business hours.
- Weekly holidays.
- Special hours.
- Social media links.

Validate all values.

Use the existing centralized business settings service.

After successful persistence, verify updates appear in:

- Homepage.
- Contact page.
- Navigation.
- Footer.
- WhatsApp component.
- Map section.

Do not invent actual store information.

Do not expose environment secrets.

## 16. STAFF AND USER MANAGEMENT

Implement authorized staff management.

Support:

- Create staff account.
- Edit permitted profile information.
- Assign roles.
- Disable account.
- Enable account.
- Secure password reset process.
- Review account activity.

Prevent:

- Unauthorized role assignment.
- Self-escalation.
- Deactivation of the last super administrator.
- Exposure of password hashes.
- Creation of default production passwords.

Use temporary isolated accounts for automated verification.

Do not create real client staff accounts without approved account details.

## 17. SERVER-SIDE SESSION REVOCATION

Complete secure session management.

Implement a reviewed session revocation strategy compatible with the existing authentication architecture.

Support:

- Logout invalidation.
- Expired session rejection.
- Revocation after account deactivation.
- Revocation after password change.
- Revocation after security-sensitive role changes.

Ensure revoked credentials cannot continue accessing protected APIs.

Do not rely only on deleting browser-local authentication data.

Use an additive database migration if genuinely required, subject to separate approval.

## 18. ADMIN PROFILE

Implement:

- View current account.
- Display assigned role.
- Update permitted profile fields.
- Change password.
- Verify current password.
- Logout.
- Session management where supported.

Never expose plaintext passwords or tokens.

## 19. COMPLETE AUDIT LOGGING

Every meaningful administrative mutation must generate an appropriate audit event.

Include:

- Actor.
- Action.
- Entity type.
- Entity identifier.
- Timestamp.
- Sanitized change information.

Cover:

- Product creation.
- Product editing.
- Product publication.
- Variant changes.
- Category changes.
- Brand changes.
- Colour changes.
- Palette changes.
- Offer changes.
- Enquiry status changes.
- Inventory adjustments.
- Media associations.
- Business settings changes.
- Staff changes.
- Role changes.
- Authentication events.

Use transactions where necessary so required audit events and successful mutations remain consistent.

Never log passwords, authentication tokens or unnecessary personal information.

## 20. ROLE-BASED WRITE AUTHORIZATION

Complete server-side write permission checks.

Review the existing permission matrix.

Every mutation endpoint must verify:

- Authenticated user.
- Valid session.
- Active account.
- Required role.
- Required action permission.
- Valid target resource.

Frontend button visibility is not sufficient authorization.

Test direct unauthorized API requests.

Prevent mass assignment and privilege escalation.

## 21. COMPLETE ADMIN FORM EXPERIENCE

Use reusable forms and components.

Provide:

- Clear labels.
- Required indicators.
- Input validation.
- Unsaved-change warnings.
- Save draft.
- Save changes.
- Preview.
- Cancel.
- Loading states.
- Error states.
- Confirmation dialogs.
- Accessible status notifications.

Preserve entered values after failed requests.

Prevent duplicate submissions.

Do not simulate successful persistence.

## 22. CONCURRENT UPDATE PROTECTION

Implement appropriate protection for concurrent administrative changes.

Where suitable, use:

- Updated timestamps.
- Version identifiers.
- Database transactions.
- Conditional updates.
- Row-level locking for inventory.

Detect conflicting modifications.

Do not silently overwrite newer administrative changes.

## 23. PUBLIC WEBSITE INTEGRATION

Using an isolated database, verify that:

- Published products appear in the catalogue.
- Published variants appear in product details.
- Published colours appear in the verified Colour Gallery.
- Published palettes appear in palette browsing.
- Active published offers appear on the Offers page.
- Approved business settings appear consistently across the website.
- Draft and archived content remains hidden.

Do not insert test products or promotions into the live client database.

## 24. ISOLATED DATABASE MIGRATION TESTING

Restore an appropriate verified backup into a separate guarded gk_test_* database.

Apply the final Phase 13 migration candidate only to the isolated database.

Verify:

- Required tables and columns.
- Constraints.
- Indexes.
- Existing data preservation.
- Existing identifiers.
- Existing relationships.
- Session revocation structures.
- Audit logging structures.
- Inventory structures.
- Media structures.
- Safe repeat-run behavior.
- Migration checksum.

Compare original data values, not only row counts.

Do not modify the live client schema at this stage.

## 25. DATABASE PERMISSION REVIEW

Inspect the existing restricted gk_app permissions.

Prepare an exact table-scoped permission change plan covering genuinely required administrative writes.

Do not grant global privileges.

Do not grant unrestricted schema-wide privileges.

Do not use root as the normal runtime database account.

Test the required permission set in an isolated environment.

Prepare any required live permission changes for separate approval.

## 26. OWNER AUTHENTICATION

Verify the complete login and session flow using temporary isolated accounts.

Test:

- Successful login.
- Failed login.
- Incorrect password.
- Expired session.
- Logout.
- Revoked session.
- Disabled account.
- Role permission changes.

Inspect the existing owner provisioning script.

Provide secure local instructions for provisioning or recovering the actual owner account.

Do not overwrite existing owner credentials.

Do not request that real passwords be pasted into the chat.

Keep live owner authentication explicitly pending until securely verified.

## 27. AUTOMATED UNIT TESTS

Preserve all existing 109 unit tests.

Add meaningful tests covering:

- Product creation validation.
- Product editing.
- Publication rules.
- Variant validation.
- Category management.
- Brand management.
- Colour validation.
- Palette updates.
- Offer validation.
- Enquiry status transitions.
- Inventory calculations.
- Concurrent stock adjustments.
- Upload validation.
- Business settings validation.
- Staff permissions.
- Password changes.
- Session revocation.
- Audit logging.
- Unauthorized mutations.
- Database errors.

Do not weaken existing security assertions.

## 28. DATABASE INTEGRATION TESTS

Preserve all seven existing database integration tests.

Add actual isolated database integration tests for:

- Product creation.
- Product updates.
- Product publishing.
- Product archiving.
- Variant persistence.
- Category persistence.
- Brand persistence.
- Colour persistence.
- Palette persistence.
- Offer persistence.
- Enquiry updates.
- Inventory transactions.
- Media associations.
- Settings updates.
- Staff management.
- Session revocation.
- Audit-producing mutations.
- Transaction rollback.
- Unauthorized operations.

Use guarded isolated databases.

Do not run mutation tests against client records.

## 29. PLAYWRIGHT TESTING

Preserve all existing 118 browser tests.

Extend Phase 13 browser coverage to include:

- Create product.
- Edit product.
- Save draft.
- Publish product.
- Archive product.
- Product variants.
- Category management.
- Brand management.
- Colour management.
- Palette management.
- Offer management.
- Enquiry status update.
- Inventory adjustment.
- Media upload.
- Business settings update.
- Staff management.
- Permission-denied actions.
- Audit log updates.
- Logout.
- Revoked sessions.
- Database errors.
- Responsive administrative forms.

Verify actual isolated persistence independently of displayed success messages.

Do not test only mocked successful responses.

## 30. COMPLETE REGRESSION TESTING

Run:

npm.cmd run test

npm.cmd run lint

npm.cmd run build

npm.cmd run test:e2e

npm.cmd run smoke:production

Run the dedicated database integration tests.

Preserve the existing baseline:

- 109 unit tests.
- 118 Playwright tests.
- 7 database integration tests.
- 234 total automated tests.

Add new coverage for completed Phase 13B functionality.

Capture actual exit codes.

Do not skip tests.

Do not fabricate results.

Reuse existing healthy servers.

## 31. RESPONSIVE SCREENSHOTS

Capture updated screenshots at:

320px.

360px.

390px.

430px.

768px.

1024px.

1440px.

1920px.

Save evidence under:

docs/screenshots/phase-13/

Capture all completed management workflows, including:

- Create product.
- Edit product.
- Publish product.
- Product variants.
- Colour editor.
- Palette editor.
- Offer editor.
- Enquiry status management.
- Inventory adjustment.
- Media upload.
- Staff management.
- Settings editor.
- Audit logs.
- Permission-denied states.

Clearly label isolated test fixtures.

Do not expose real customer information, passwords or tokens.

## 32. DOCUMENTATION

Update:

docs/PHASE_13_REQUIREMENTS.md

docs/PHASE_13_REPORT.md

docs/ADMIN_DASHBOARD_GUIDE.md

docs/ADMIN_AUTHENTICATION_GUIDE.md

docs/ADMIN_PERMISSIONS_MATRIX.md

docs/ADMIN_PRODUCT_MANAGEMENT_GUIDE.md

docs/ADMIN_SECURITY_GUIDE.md

docs/API_DOCUMENTATION.md

docs/DATABASE_MIGRATION_GUIDE.md

docs/DATABASE_RELATIONSHIPS.md

docs/QA_CHECKLIST.md

docs/DEVELOPMENT_ROADMAP.md

Document all implemented administrative operations, permissions, verification results and remaining limitations.

## 33. MIGRATION APPROVAL PACKAGE

Before requesting approval for live Migration 008, provide:

1. Final migration filename.
2. Final SHA-256 checksum.
3. Exact schema changes.
4. Affected tables and columns.
5. Data preservation results.
6. Isolated migration results.
7. Repeat-run verification.
8. Required runtime permission changes.
9. Session revocation verification.
10. Backup and recovery procedure.
11. Remaining migration risks.
12. Actual automated test results.

Do not apply the migration to the client database before the required separate approval.

# CONTINUOUS EXECUTION AUTHORIZATION

I authorize routine, non-destructive implementation, debugging, diagnostics, workspace edits, local command execution, isolated database changes, automated testing, screenshot capture and documentation through the normal supported approval process.

Use the original workspace:

D:\G K paints

Preserve all completed development.

Respect mandatory approvals and security restrictions.

Do not recreate the project.

Do not reset Git.

Do not delete existing database records.

Do not expose credentials.

Do not create fictional client products or staff accounts.

Do not grant unrestricted database privileges.

Do not apply an unapproved live database migration.

Complete all independent Phase 13B implementation and isolated verification before requesting approval for the final migration.

Do not stop after implementing read-only interfaces.

Do not start Phase 14.

# FINAL PHASE 13B REPORT

Provide:

1. Completed administrative write workflows.
2. Completed CRUD operations.
3. Server-side authorization results.
4. Session revocation results.
5. Audit logging results.
6. Inventory transaction results.
7. Media upload security results.
8. Isolated database persistence results.
9. Final Migration 008 checksum.
10. Required database permission changes.
11. Data preservation results.
12. Actual unit test results.
13. Actual database integration test results.
14. Actual Playwright results.
15. ESLint and build results.
16. Production smoke results.
17. Responsive verification.
18. Screenshot locations.
19. Owner provisioning status.
20. Remaining live migration approval requirements.

Stop before applying Migration 008 to the live client database.

Do not start Phase 14.