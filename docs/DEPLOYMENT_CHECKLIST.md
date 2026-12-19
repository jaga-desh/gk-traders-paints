# Deployment checklist

## Before selecting a host

- [x] Verify protected local MariaDB administrator access, phpMyAdmin cookie login, rejection of invalid credentials and protected routes after logout. See [Phase 13H](PHASE_13H_REPORT.md).

- [ ] Select private managed database or private server architecture; approve budget, region and data handling.
- [ ] Define domain, HTTPS certificate, reverse proxy, API routing, CORS origin and trusted proxy settings.
- [ ] Keep MariaDB off public interfaces. Require TLS/private networking from application to database.
- [ ] Configure production `NODE_ENV`, strong JWT secret, DB runtime identity, and external API keys through the host secret manager.
- [ ] Keep migration identity separate from runtime credentials; never commit secrets.

## Before production data

- [ ] Keep database administration private. Verify trusted TLS, off-host access denial and HTTPS-only access in production. Provision an independent private cookie key and session directory for the actual web server identity.
- [ ] Review/approve live Migration 008, scoped grants and downtime. Preserve unknown migration history 001–006.
- [ ] Verify authorized owner login, role access and session revocation.
- [ ] Configure durable protected media/document storage, retention and backup.
- [ ] Run a full backup restore drill and verify account/grant recovery.
- [ ] Configure structured redacted logs, alerts, health checks, request limits and dependency scanning.

## Release gate

- [ ] Build and run unit, Playwright, DB integration, admin persistence, lint, smoke and responsive checks.
- [ ] Test HTTPS, CORS, cookies/headers, uploads, unauthorized access and database least privilege in the deployed environment.
- [ ] Verify empty/public content accurately; approve store content and owner credentials securely.
- [ ] Prepare application and database rollback; define handling for writes during rollback.
- [ ] Obtain separate approval for public deployment. No production service was provisioned in Phase 13G.
