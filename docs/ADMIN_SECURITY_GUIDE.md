> Phase 13C recovery (18 December 2026): MariaDB was restarted using the existing loopback-only XAMPP config; live runtime authentication and HTTP readiness now pass. Migration administrator credentials are not configured, and the isolated test account lacks access to its gk_test schema. See [Phase 13C report](PHASE_13C_REPORT.md). Manufacturer PDF workflows are implemented but await isolated persistence verification.

> Phase 13B continuation (18 December 2026): see [the current checkpoint](PHASE_13B_REPORT.md). Product image association and protected preview routes have been added locally. Migration 008 remains unapplied and its current checksum requires isolated rehearsal. Database integration remains blocked by isolated-account access denial and migration-account authentication failure.

> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Admin security guide

## Implemented controls

- JWT signature/issuer/audience/algorithm/subject validation and 15-minute expiry.
- bcrypt password comparison with dummy-hash work for unknown identities.
- Generic credential failures and login rate limiting.
- Account, active status and role re-read on every protected API request.
- Server-side permission guards, strict list query validation, parameterized filters and allowlisted sort columns.
- Explicit selected database columns; no password hashes, private media storage paths or internal settings are returned by admin reads.
- Existing Express security headers, CORS and rate limits remain in place.
- No persistent browser token storage and no administrator self-registration endpoint.

## Limits before production acceptance

- Browser sign-out only clears the in-memory token; JWT revocation is not implemented.
- HTTPS/CSP/proxy deployment configuration must be verified in the actual production topology.
- Mutation APIs and corresponding validation/audit/transaction coverage are not implemented.
- Full malicious file-content testing, authorization matrix on every mutation, IDOR testing, CSRF review if cookie auth is adopted, and last-super-admin safeguards remain outstanding.
- Live owner provisioning/authentication is unverified.
- Phase 13 Migration 008 and any runtime grant expansion are not live-applied. The read-only test clone is not evidence of live schema deployment.

Never put credentials, private customer rows, tokens or raw database dumps in docs, screenshots or logs. The database runtime user must remain least-privilege and distinct from migration/root users.