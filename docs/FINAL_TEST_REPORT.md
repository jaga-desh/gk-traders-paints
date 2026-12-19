# Final Test and Verification Report

**Date:** 19 December 2026  
**Workspace:** `D:\G K paints`

## Local regression results

| Check | Result |
| --- | ---: |
| Unit tests (`npm.cmd test`) | 126 passed, 0 failed |
| Playwright (`npm.cmd run test:e2e`) | 122 passed, 0 failed |
| Isolated database integration | 18 passed, 0 failed, 0 skipped |
| Automated test total | **266 passed, 0 failed, 0 skipped** |
| ESLint | Passed with `--max-warnings 0` |
| Production frontend build | Passed |
| Production smoke | Passed; API liveness 200, readiness 200, browser errors 0 |
| Production dependency audit (`npm.cmd audit --omit=dev`) | 0 vulnerabilities |
| Local API liveness | HTTP 200 |
| Local database readiness | HTTP 200 |

The 18 database tests ran against a fresh `gk_test_submission_20261219_1589251077` schema on the disposable loopback clone at port 43322. Its 43 base tables and 45 foreign-key columns were copied and checksum-checked from the restored clone. A temporary test user had only SELECT/INSERT/UPDATE/DELETE on that test schema; access to the source schema was denied. The test user was dropped after the run. No tests wrote to live client records.

The database suite covered migration tracking, actual API persistence, enquiry idempotency, authentication, owner and admin setup, audit behavior, duplicate and concurrent provisioning, rollback, session revocation and role authorization. The MariaDB owner-flow suite used only the isolated clone copy; no owner account was created in the original database.

## Corrections made during verification

The first Playwright pass was 111/122. Eight responsive failures came from an old expectation that the confirmed business information strip should be absent. One blog admin failure exposed a missing “New Blog guide” action, and one route test still treated the implemented blog pages as placeholders. The touch test attempted a gesture below the viewport. These were corrected without removing assertions; targeted checks passed and the subsequent complete run passed 122/122.

The first database integration attempt used the existing canonical `gk_test_phase12_20261217` schema. Seven tests passed, but owner tests could not start because that schema lacks the Phase 13 owner role, leaving 11 tests skipped and the suite setup failed. That schema was not used for owner provisioning tests. The full 18-test suite then passed on the separate post-009 clone copy described above.

## Live Migration 009 evidence

- Approved migration SHA-256 matched: `8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c`.
- Migration 009 marker and checksum are present in the original database.
- Username is nullable `VARCHAR(32)` with `ascii_general_ci` and a unique index; email is nullable.
- At migration verification, user rows and account data matched the restored clone before the separately approved username assignment. The subsequent audited assignment changed only the existing admin's nullable username to `gk_admin`; password hash and role were preserved.
- All 42 non-tracker application table checksums matched the restored clone and all 43 original tables, including the migration tracker, passed `CHECK TABLE`.
- Live and clone account counts and global/schema/table/column grant rows match after excluding grants confined to the clone-only test schema. The temporary live migration account is absent.
- The initial composite post-migration script stopped on one comparison before printing its detailed check vector. Independent read-only verification then confirmed the migration marker, schema metadata, user data, all non-tracker table checksums, table checks and grant inventory against the restored clone. No rollback or retry was performed.

The expected `schema_migrations` difference is the single new Migration 009 marker. Historical migrations 001–006 remain unrecorded/unknown and were not stamped.

## Admin username transition

The operator confirmed `gk_admin` / `gk_owner`. The new local assignment CLI was included in the post-change lint and unit-test runs and executed against the guarded original target. It found one active admin with a null username, required the exact account-specific confirmation, changed the username to `gk_admin`, wrote an audit event, and exited successfully. Its SQL changed only the username field; existing password hash and role were not updated. Fresh username/password login was not tested because the existing password must be entered by the operator locally.

## Deployment verification on 19 December

The original loopback API returned 200 for health and readiness. The production frontend smoke test ran locally against a separate preview process, with zero console or page errors reported. A second build tested the Vercel settings with a temporary Render-format origin. The generated JavaScript included that origin and no hardcoded localhost API endpoint. The Render build command passed an npm workspace dry run. Neither check establishes a public deployment.

The retained MariaDB test copy differed from the source clone. Its checksum guard stopped execution. New isolated runs use unique schema names, check all source table checksums and foreign keys, and remove the temporary test account. The final run passed 18 tests with zero skips. The original database remained on loopback. The original local runtime has read-only access to blog_posts. No privileges were broadened.

Three intermediate browser runs each passed 121 of 122 tests. One saw the guide feed unavailable, another sent Tab before React mounted the skip link, and a third observed an HTTP 429 in the homepage 3D check. The suite now waits for the link to exist and reads the shared rate-limit window before heavy route batches. The actual API rate limiter, keyboard assertions and browser error checks remain enabled. The complete final run passed all 122 tests with zero failures or skips. The test runner observed a window with 33 requests left and waited before continuing.

## TiDB Cloud checks

All 12 isolated check groups passed against the restricted test account. These checks are additional to the 266-test regression baseline.

1. Verified TLS, database identity, table grants and denial of access to the other schema.
2. Concurrent first-owner setup produced one account. Repeated attempts were rejected.
3. Owner login and dashboard access succeeded. Anonymous access was denied.
4. Created an isolated administrator, authenticated and rejected unauthorized role elevation.
5. Published a test product, searched for it and retrieved the detail.
6. Verified invalid foreign key and check constraint rejection and created a valid variant.
7. Rejected an increase without an opening balance, set the balance and verified its history.
8. Checked unpublished access, image association, PDF publication and byte integrity after reconnecting.
9. Published and retrieved a test blog guide.
10. Persisted an enquiry and confirmed duplicate submission returned the same reference.
11. Retrieved all 13 protected management lists.
12. Checked the audit trail, session logout and subsequent access denial.

A separate transaction probe verified zero matching rows after rollback. The initial TiDB search failed on prepared pagination parameters. Validated integer pagination resolved it without interpolating user search terms. The opening stock test was corrected to perform the mandatory set operation before increasing stock. A separate read-only production-mode test against the application schema returned 200 for health, readiness, settings, categories, brands, products, search, colours, palettes, blog, offers and the three homepage feeds. Anonymous dashboard requests returned 401 and disallowed origins returned 403. The local API harness used a test HTTPS origin. See [architecture](ARCHITECTURE.md).

## Desktop and mobile cross-origin integration

The packed frontend was exercised at 390 and 1440 pixels using local browser routing for two simulated HTTPS origins. Playwright served the built static assets and passed API requests to the real Express application with production settings. The restricted production TiDB account handled the read-only queries. No host was published by this check.

The ten routes were the homepage, About, product search, the primer category, colours, calculator, offers, contact, blog and protected admin entry. Across 20 visits, all 44 API responses succeeded. The browser reported no script or console errors, missing images, mixed-content asset links or horizontal overflow. The admin entry redirected to login. This exercise excluded live credentials and writes, actual hosting proxies, public TLS termination and provider deployment behavior.

## Remaining verification gates

Private first-owner setup, live owner and administrator sign-in, public Render and Vercel smoke tests and redeployment persistence remain unverified. No credentials or client accounts were exported. The cloud instance contains no local account copies. External AI, booking and loyalty services remain unavailable.
