# Phase 13 final acceptance report

**19 December 2026 · Local implementation status**

## Accepted work

Live Migration 008 and the approved restricted `gk_app@127.0.0.1` table grants are verified. The current database inventory is nine accounts, seven schema grants, 55 table grants, 43 client tables, 377 columns, 140 indexes, 45 foreign keys and nine check constraints. The runtime account has 36 exact table-grant entries, no schema-wide or global grants, and no grant option. The final Approval D comparison matched all 266 captured table counts/checksums and passed 296/296 table integrity checks. The migration 008 checksum is correct. Earlier isolated management rehearsal passed 13/13 auth checks, 13/13 management groups and 12/12 prohibited-operation denials.

Phase 13J owner verification is **pending live provisioning**. The owner approved and the project implemented a first-owner CLI; its isolated database suite passed 7/7. A sanitized live inventory found one active `admin` and no `owner` or `super_admin`. No original account change or login occurred. Live provisioning needs confirmed display name/email and separate execution approval. See [owner report](LIVE_OWNER_AUTHENTICATION_REPORT.md), [provisioning guide](FIRST_OWNER_PROVISIONING_GUIDE.md) and [live admin report](LIVE_ADMIN_VERIFICATION_REPORT.md).

## Regression results

Fresh implementation regression:

| Check | Result |
|---|---:|
| Unit | 123/123 passed |
| Database integration | 7/7 passed |
| First-owner isolated database suite | 7/7 passed on disposable MariaDB clone |
| Playwright | 119 passed; one transient skip-link focus failure passed on isolated retry |
| ESLint | Passed |
| Production build | Passed |
| Production dependency audit | 0 vulnerabilities |
| Production smoke | Passed; zero browser errors |

For this change, unit 123/123, the seven standard database integration tests, and the seven additional isolated owner cases passed; the standard db:test command appropriately skips the clone-only suite outside its dedicated profile. The Playwright run had 119 pass and one intermittent skip-link focus failure. An isolated rerun of that unchanged case passed, so all 120 browser cases have passed at least once; record the transient failure for follow-up. ESLint, build, production smoke, and production audit passed. Frontend and login route, API liveness/readiness, and public endpoints returned HTTP 200. Unauthenticated admin dashboard access returned HTTP 401. Live owner dashboard, section reads and live writes were not tested.

## Other limits

The optional homepage blog feed still queries `blog_posts.status`, while the live legacy table uses `is_published`. The fallback remains in place. The [application-only correction proposal](BLOG_COMPATIBILITY_PROPOSAL.md) identifies the affected API and regression cases and requests separate approval. No blog code or database schema was changed.

Local implementation acceptance remains conditional on supervised owner authentication and live read-only admin review. Production deployment is not accepted; private hosting, HTTPS, durable media storage, secrets recovery, monitoring and production backup/recovery still need deployment-specific verification. Phase 14 has not started.

## Requested decisions

1. Confirm the owner display name and login email, then separately approve running the first-owner CLI against the original application database.
2. Separately approve the isolated-tested application-only blog predicate correction before implementation.
