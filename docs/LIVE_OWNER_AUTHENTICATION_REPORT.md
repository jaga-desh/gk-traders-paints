# Live owner authentication report

## Current status — 19 December 2026

Migration 009 is applied to the original database and readiness is HTTP 200. The operator confirmed `gk_admin` and `gk_owner` together. A guarded local CLI assigned `gk_admin` to the admin account and recorded an audit event; its existing password hash, role and other records were preserved. A later read-only aggregate shows one active admin and one active owner, and the audit log records first-owner provisioning. Password-based login for either account has not been supervised in this task. Account presence is not authentication verification. Do not expose credentials in chat.

The remainder of this document records the historical pre-Migration 009 read-only assessment.

**19 December 2026 · Original local MariaDB**

The approved read-only account inventory found one active `admin` role user and no `owner` or `super_admin` role users. The active admin account has a non-empty password hash; the value was never queried into report output. No login attempt was made because Phase 13J directs Codex to stop when the owner account is absent and request separate provisioning authorization. No credentials were requested or changed.

The local login page is **http://localhost:5173/admin/login**. It returned HTTP 200. API liveness and database readiness returned HTTP 200; an unauthenticated request to `/api/admin/dashboard` returned HTTP 401.

Source review confirmed bcrypt password verification, a dummy hash for unknown users, a 15-minute HS256 token with issuer/audience restrictions, persistent active-session checks, role permission checks on the server, transactional session creation and audit logging, logout revocation, and login request rate limiting. These are code findings; owner authentication and its database effects have not been exercised live.

**Outcome:** live authentication is pending owner identity confirmation and separate live execution approval. The approved [first-owner CLI](FIRST_OWNER_PROVISIONING_GUIDE.md) has passed its isolated tests; it has not been run against the original database. Do not provide a password in chat.
