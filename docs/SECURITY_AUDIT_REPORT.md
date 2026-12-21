# Security audit report

**Review date:** 20 December 2026  
**Scope:** source review and local automated verification. No penetration test or cloud review was performed.

## Controls observed

- Express disables X-Powered-By and applies Helmet.
- CORS checks the configured frontend origin for browser requests.
- API responses default to Cache-Control: no-store.
- Login and sensitive public actions have route-level limits, alongside an API-wide limiter.
- Administration uses signed bearer sessions, server-side active-session checks and permission middleware.
- Session invalidation and expiration have unit and browser coverage.
- Reviewed SQL uses mysql2 execute parameters; sort fields and management resources are allow-listed.
- Image uploads enforce JPEG, PNG or WebP, a 5 MB cap, image decode and pixel limits, resize/re-encode and generated storage names. PDF uploads have a separate 15 MB limit.
- Customer exports are authorization-gated and CSV formula handling has dedicated coverage.
- Audit writes and transaction-based management operations are present.
- Dependency audits reported zero known vulnerabilities at high severity.

## Verification executed

- Unit tests: 167 passed.
- Database integration: 18 passed, 11 skipped. These are guarded owner tests requiring a named disposable clone on port 43322 that is unavailable in this workspace.
- ESLint, production build, smoke and dependency audit passed.
- Smoke returned HTTP 200 for API liveness and readiness with zero browser page errors.
- Playwright: 148 passed in the full local run.

## Limitations and release work

- Browser API authorization uses bearer tokens instead of ambient cookie credentials, reducing CSRF exposure. No dedicated adversarial CSRF suite ran.
- CORS is not an authentication control. Verify the exact production origin after the public hostname is chosen.
- Cookie attributes do not apply to the primary bearer-token flow. Review any proxy or hosting session cookie introduced later.
- No live owner/admin credential was entered or tested. Do not place credentials in chat, screenshots or reports.
- Migration 010 remains unapplied according to the project roadmap. Live booking/loyalty persistence is not accepted.
- No authorized TiDB Cloud endpoint was tested.
- No static secret scanner was available as a project script. This review did not print or collect secret values.
- No exploitation, external network scan or penetration test was performed.

No database schema, account, grant, credential or client record was changed.

## Release-blocker continuation — 20 December 2026

Fresh local checks passed: 167 unit tests, 150 Playwright tests, 18 database integration tests (335 passed total, 0 failed); 11 isolated owner integration tests were skipped by the exact-clone guard. ESLint, production build and high-severity dependency audit passed. Production smoke returned API health/readiness HTTP 200 and reported zero browser errors.

A credential-free, read-only inventory against `gk_traders_paints` on port 3306 found one active owner and one active admin. No password hash or secret was read. Neither account’s password login was exercised. The clone-only owner suite still lacks its port-43322 listener. Migration 010 remains unrecorded and its nine tables are absent in the live schema; no migration was run.

SEO infrastructure now sets admin/API/private paths to `noindex,nofollow,noarchive` and disallows those paths in generated robots policy. Domain-specific canonical URLs, sitemap and homepage Store JSON-LD are withheld until an approved HTTPS origin is provided. This avoids exposing an invented deployment domain. No production domain/hosting security test has been made.

Screenshots in `docs/screenshots/owner-acceptance/` show public pages and the unauthenticated admin login at local sizes. They contain no authenticated customer or owner data. The actual interactive owner sign-in remains for supervised owner acceptance.
