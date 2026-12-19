# Phase 13J owner authentication proposal

**Proposal only · 19 December 2026**

The original MariaDB has Migration 008 and the exact reviewed runtime table permissions. Isolated authentication and management persistence passed, but no authorized owner login or live admin write has been attempted. A separate owner approval is required before using a real owner session.

## Requested authorization

Authorize a supervised local owner authentication verification on the original `127.0.0.1:3306` instance. First identify the intended existing owner account and role by a read-only, sanitized query and confirm the account with the owner. Use a private password-manager handoff or an interactive local credential entry; never put the secret in chat, source, logs or screenshots. Do not create, reset or rotate an owner credential without a further explicit instruction.

With that account, test the real login, runtime-backed session and logout, expiry/revocation, role permission checks, denial of an unauthorized account, and audit persistence. For any live management write, obtain an explicit small fixture scope and a reviewed cleanup or reversal before execution. Preserve existing client records and compare counts and checksums around the exercise. Verify API readiness, frontend, security logs and regression afterward. Document exact observed outcomes and remaining deployment gates.

This proposal excludes new database grants, schema migration, phpMyAdmin changes, production deployment and Phase 14. If the intended owner account is absent or its credential cannot be provided privately, stop after the read-only inventory and present a separate provisioning decision.
