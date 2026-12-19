# Production readiness review

**19 December 2026 · Local Migration 008 and reviewed runtime grants applied · No public deployment**

**Current Approval D state:** The runtime account has the exact 36 table-grant entries required by the reviewed [matrix](RUNTIME_DATABASE_PERMISSION_MATRIX.md), with zero schema and global privileges. Isolated admin management persistence passed 13/13 groups, and the original account reads the 008 tracker. Original client data and schema are unchanged by the grant operation. Live owner authentication and authorized admin writes still need separate approval and verification. The historical text below records earlier approval checkpoints and must not be read as the current grant state. See [verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md).

Fresh Approval D regression passed **123 unit, 120 Playwright and seven guarded database integration tests**, 250/250 total with zero failed or skipped. ESLint, production build, production smoke and the production dependency audit passed. Final HTTP checks returned 200 for frontend, API health/readiness and public feeds, and 401 for unauthenticated admin dashboard access. The protected grant evidence showed 266/266 unchanged table checksums and 296/296 table integrity checks. The separate [owner verification proposal](PHASE_13J_OWNER_AUTHENTICATION_PROPOSAL.md) and [blog correction proposal](BLOG_COMPATIBILITY_PROPOSAL.md) have not been executed.

Phase 13J inspection found one active admin account and no owner or super-admin account. The approved owner login therefore stopped before credential entry. Live admin reads are not accepted until an intended owner account is designated or provisioned with separate authorization. See [Phase 13J](PHASE_13J_REPORT.md).

The application schema is on the approved 008 marker. Public API readiness remains HTTP 200. The runtime permissions in the [matrix](RUNTIME_DATABASE_PERMISSION_MATRIX.md) have been granted and verified. Owner authentication, live admin write verification and deployment remain separate gates. The temporary migration account has been removed.

> Local MariaDB root protection, phpMyAdmin cookie authentication and live Migration 008 are in place. Owner authentication, private infrastructure, HTTPS, storage, secrets and release approval remain outstanding. See [Phase 13I](PHASE_13I_REPORT.md).

## Current local state

MariaDB 10.4.32, API 4000, Vite 5173 and Apache are active locally. MariaDB binds to `127.0.0.1`; the three existing root host entries require the password kept in the user's password manager and DPAPI-protected local store. API liveness/readiness and frontend return HTTP 200. Fresh Phase 13H regression: 123 unit, 120 Playwright and 7 database integration tests passed; lint, build, smoke and `npm audit --omit=dev` passed.

The [cookie verification](PHASE_13H_REPORT.md#website-regression-after-the-cookie-change) includes the earlier About timeout and the successful full rerun. Phase 13H is accepted with 258/259 historical checksums, including 36/36 client matches. The owner retained the automatic preference timestamp.

The earlier Phase 13I preparation passed 250 tests and 13 additional management groups. Approval C applied 008 to the original, and Approval D added the exact table-level runtime permissions. The runtime now reads the admin tracker. The optional legacy blog feed remains unavailable. Public health and readiness alone cannot validate owner authorization or live management writes.

The full offline backup, restoration proof and supervised [live migration](MIGRATION_008_LIVE_EXECUTION_REPORT.md) are complete. Runtime grants were approved and verified under Approval D. Owner authentication requires separate authorization.

## Ready in code

- Frontend production build and route fallback; backend API health/readiness.
- Configurable API origin, exact CORS origin, Helmet security headers and production checks for HTTPS and a strong JWT secret.
- Restricted database runtime account, connection pool, parameterized database queries.
- Hashed local media, uploaded-file validation and admin role/session controls.
- Health checks and migration/backup guides.

## Deployment blockers

- Local XAMPP MariaDB must not be exposed publicly. Select a supported managed/private database architecture with TLS and private network access.
- No production domain/origin or deployment host was supplied. HTTPS, certificate renewal, reverse proxy routing, trusted proxy configuration, CSP review and production CORS values remain unverified.
- Local production owner authentication and live admin mutation verification are unverified. The restricted runtime account now has the reviewed table permissions, but no authorized owner session has been used to verify the original management workflows.
- phpMyAdmin is a local administration tool. Its private key and sessions depend on the current Apache Windows identity. Keep the administration endpoint private. Enforce trusted HTTPS, validate proxy scheme handling and verify external denial before any production use. The local HTTPS browser check accepted the development certificate.
- Uploads currently use workspace-local `backend/uploads`; production requires durable private storage, backup, access control, malware/content review and a tested restore process.
- Production secrets, restricted migration identity, key rotation, logging/alerting, rate-limit behavior behind proxy, backup retention and recovery objectives need deployment-specific values.
- Appointment management is not verified as implemented.

## Architecture options

1. **Managed application plus private managed MariaDB/MySQL:** recommended for operational burden and backups; require private connectivity, TLS, migration window, region/data-retention review and cost approval.
2. **Private VM/container plus managed database:** more control over Node, Apache/reverse proxy and media process; requires patching, monitoring and deployment automation.
3. **Self-hosted private server and database:** maximum control, highest operational burden; requires tested off-host backups, firewall, TLS, monitoring, failover planning and staffed maintenance.

No services were purchased or provisioned. Do not point a public service at the local XAMPP port.

## Acceptance path

Verify owner login under separate authorization, provision production infrastructure and secrets, configure durable storage and backups, then run regression, smoke, accessibility and recovery checks before requesting public release. See the [deployment checklist](DEPLOYMENT_CHECKLIST.md).
## Phase 13I Approval B

Approval B created the temporary migration identity with four tested privileges, and Approval C removed it after verified live execution. The offline backup predates that identity and Migration 008. Website and database readiness returned HTTP 200 after migration. Runtime grants, deployment and owner authentication remain separate decisions.
# Username authentication readiness update — 19 December 2026

Username authentication implementation and Migration 009 rehearsal passed on a disposable MariaDB clone. The original schema was not migrated and original accounts still have no newly assigned usernames. Do not treat the local clone result as production readiness: before a release, separately approve and apply Migration 009, assign confirmed usernames to existing accounts, verify admin and owner authentication, rerun production smoke and regression, and review backups and rollback. Live owner provisioning and deployment remain separate gates. Current regression counts are in [USERNAME_AUTHENTICATION_TEST_REPORT.md](USERNAME_AUTHENTICATION_TEST_REPORT.md).

## Username migration readiness update — 19 December 2026

Original schema 008 remains healthy and read-only runtime authentication passed. Migration 009 is absent; the admin table has no username column and the one observed active admin account has no confirmed username assignment. The source has a pre-009 email compatibility fallback, but the delivered login UI is username-first. Do not claim live admin username login or first-owner provisioning is ready. Keep the current app/schema combination until a new protected current-008 backup, fresh isolated rehearsal and separately approved coordinated migration/assignment/deployment complete.

Fresh unit and Playwright suites passed 123/123 and 120/120. Lint/build/smoke passed; smoke health/readiness were 200 and browser errors zero. Fresh DB integration was not run because the old test clone is retired. Live administration and owner verification remain blockers.
