# Loyalty Rewards Report

**Date:** 19 December 2026  
**Workspace:** `D:\G K paints`

## Implemented in the application

- Public membership enrollment and reward catalog view.
- New members begin with zero points; no points are awarded for unverified purchases.
- Unique membership identity and idempotent transaction request keys.
- Role-protected member, rule, reward, transaction and redemption management.
- Audited manual balance adjustments, nonnegative balance validation, reward redemption, fulfillment, cancellation/refund, and transaction history.
- Dashboard loyalty counts are feature-schema-gated and remain unavailable if the module schema is missing.
- Public API returns an explicit unavailable state while the feature schema is not configured; write operations fail closed.

## Verification

Unit tests cover validation, schema checks and applicable failure/security paths. Playwright uses isolated fixture APIs to verify enrollment UI and administrative adjustment/redemption flows. These results do not establish database persistence.

Migration 010 adds the loyalty rules, members, rewards, redemptions and transaction tables. The active database has none of the nine feature tables from that migration, and Migration 010 remains unapplied. The configured isolated database test identity previously failed authentication with `ER_ACCESS_DENIED_ERROR`; it was not retried. No loyalty member or reward transaction was inserted into the original database. MariaDB and TiDB persistence, uniqueness, rollback and duplicate transaction behavior remain to be verified on an authorized isolated schema.

## Screenshots

Fixture-backed UI screenshots (not real customer/member data):

- [Loyalty enrollment — desktop](screenshots/admin-modules/loyalty-enrollment-desktop-fixture.png)
- [Loyalty enrollment — mobile](screenshots/admin-modules/loyalty-enrollment-mobile-fixture.png)
- [Admin loyalty — desktop](screenshots/admin-modules/admin-loyalty-desktop-fixture.png)
- [Admin loyalty — mobile](screenshots/admin-modules/admin-loyalty-mobile-fixture.png)

## Acceptance

Application flows are implemented and fixture-verified. The module is not accepted for live persistence until isolated Migration 010 rehearsal, database transaction tests, and authorized MariaDB/TiDB compatibility verification pass. Purchase-earned points remain intentionally disabled until a trusted verified-purchase source is available.
