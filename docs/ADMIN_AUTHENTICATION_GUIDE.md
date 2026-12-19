> Phase 13B update (18 December 2026): administrative writes are being implemented. See [the current Phase 13B checkpoint](PHASE_13B_REPORT.md) for implemented routes, verification and remaining work. Earlier read-only descriptions and the old Migration 008 checksum below describe the foundation release, not the current candidate. Live Migration 008 and its runtime grants remain unapproved.

# Admin authentication guide

## Current implementation

The login form posts email/password to `POST /api/auth/login`. The backend uses bcrypt comparison, a timing-resistant dummy hash for unknown users, a generic invalid-credentials message, and a six-attempt per 15-minute login limit. Only active users with a recognized admin role receive a signed HS256 JWT with issuer `gk-api`, audience `gk-admin` and 15-minute expiry. Protected requests re-read the account and role, so a disabled or demoted account is rejected on the next request.

The browser keeps the token in React memory only. It is not written to localStorage/sessionStorage/cookies; reload closes the browser session. Sign out clears local state. There is no server-side token revocation endpoint, so a copied token expires within 15 minutes. This bearer-token transport is not an HTTP-only cookie design; deploy only behind HTTPS and protect against XSS with the documented CSP and dependency/update controls.

## Owner provisioning

Use the existing interactive `npm.cmd run db:admin` process only after a verified backup and database authorization. It requires schema-scoped insert/read grants and does not set a default password. Do not place passwords in shell history or environment files. Owner account existence and live owner login were not tested in this Phase 13 work; no credentials were provided.

## Operational requirements

Set a unique strong JWT signing key through secret injection. Keep root/migration credentials separate from the runtime account. Configure HTTPS, exact CORS origin, reverse proxy and rate-limit storage appropriate to the deployment. Verify liveness and database readiness separately. Do not use demo credentials or unrestricted registration.