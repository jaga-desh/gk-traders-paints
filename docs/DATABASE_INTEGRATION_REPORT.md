# Database Integration Report

**Date:** 19 December 2026  
**Workspace:** `D:\G K paints`  
**Scope:** Read-only inspection of the active MariaDB installation and code/schema readiness for the new booking, loyalty and banner modules.

## Result

The local runtime still connects to the original MariaDB database and the API reports healthy liveness/readiness. The new feature migration is additive and present in the repository, but it has not been applied. Its nine feature tables are absent from the active schema. Booking, loyalty, banner, and associated dashboard persistence therefore remain unverified against a database.

No client records, existing accounts, grants, or live schema were modified. No cloud database was changed.

## Local MariaDB verification

Fresh read-only `npm.cmd run db:diagnose` confirmed loopback connectivity to MariaDB 10.4.32 at `127.0.0.1:3306` using the configured restricted runtime identity. The diagnostic reported the existing 007 reconciliation tracker, 008 administrative marker, and 009 username migration state. Canonical migration history 001–006 remains unknown/unrecorded. Migration 010 was absent and 0 of its 9 expected feature tables existed.

A second read-only `information_schema` comparison confirmed that all nine feature tables are absent: `booking_schedule_mutex`, `bookings`, `booking_events`, `loyalty_members`, `loyalty_rewards`, `loyalty_redemptions`, `loyalty_transactions`, `loyalty_rules`, and `homepage_banners`. Therefore, every column, primary/unique key, secondary index, check constraint and foreign-key relationship defined for those tables in Migration 010 is missing from the active schema. The existing media kind enum is exactly `product-image`, `category-image`, `brand-logo`, `offer-artwork`, `document`; it lacks `homepage-banner`. The existing referenced key types (`users.id`, `media_assets.id`) are non-null `BIGINT UNSIGNED` primary keys, matching the planned foreign-key columns. Existing media indexes were inspected and left unchanged. The feature tables and media enum change remain unapplied.

The current API health/readiness and production smoke check are reported separately in the admin completion report. This verifies runtime connectivity, not the new feature persistence.

The fresh `npm.cmd run db:diagnose` completed successfully. `npm.cmd run db:test` was not run because the existing test identity's prior access-denied failure is known and repeated authentication was avoided. Thus no DB integration tests were executed for the current feature work.

## Isolated database authentication blocker

The existing project integration-test configuration targets `gk_test_phase12_20261217` on loopback port 3306. Prior project diagnostics recorded `ER_ACCESS_DENIED_ERROR` for that test identity. This task did not repeat the failing login. As a result, the seven guarded database integration tests were not executed and are not counted as passing. A successful restricted test-account authentication and disposable schema are prerequisites to a migration rehearsal.

The active environment did not provide an authorized TiDB Cloud test connection, so no fresh TiDB schema or persistence check was possible. The existing TiDB DDL and adapter remain available for a later authorized isolated compatibility run.

## Proposed migration 010

`database/migrations/010_booking_loyalty_banners.sql` is a versioned, additive migration. SHA-256:

`1F1DE7816A3876E7EDEB50DCD9F3EBFEC009AEDDC5AC4835A2ADB4CEAC8ED09E`

It introduces the booking/appointment and event history model, a booking schedule mutex for conflict serialization, loyalty member/rule/reward/redemption/transaction storage, homepage banners, and the `homepage-banner` media kind. It contains no fabricated customer, product, offer, or booking records; the sole rule row is a disabled/default configuration. The migration is deliberately excluded from the ordinary historical baseline setup.

Before any rehearsal or application, verify the target is a disposable schema, make and verify a backup of that schema, check the migration checksum, then apply with a schema-scoped migration account. Compare tables, columns, indexes, foreign keys and constraints before and after. Repeat/failure behavior and preservation of existing rows must be proven on the disposable schema first. No Migration 010 execution has occurred in this task.

No new database backup was created for this continuation because no database DDL or records were changed. The pre-migration backup gate is still outstanding and must be completed before a future isolated rehearsal.

## Migration history summary

| Migration | Current evidence | Action taken |
| --- | --- | --- |
| 001–006 | Canonical history unknown/unrecorded | No stamping or execution |
| 007 | Separate reconciliation tracker checksum verified by diagnostic | No change |
| 008 | Existing admin marker checksum verified by diagnostic | No change |
| 009 | Username migration recorded | No change |
| 010 | Repository migration checksum known; 0/9 feature tables found | Not applied |

Migration 010's planned object inventory (all feature table objects below are **missing** in the live schema):

| Table | Planned columns / constraints and indexes |
| --- | --- |
| `booking_schedule_mutex` | Columns: `id`; PK and singleton check; migration initializes row `id=1` for serialized scheduling |
| `bookings` | Columns: `id`, `booking_reference`, `request_key`, `customer_name`, `customer_phone`, `customer_email`, `service_type`, `scheduled_at`, `duration_minutes`, `status`, `customer_note`, `created_at`, `updated_at`, `version`; unique reference/request key; schedule/status and phone/created indexes; duration check |
| `booking_events` | Columns: `id`, `booking_id`, `actor_id`, `action_name`, `old_status`, `new_status`, `old_scheduled_at`, `new_scheduled_at`, `note`, `created_at`; booking and nullable actor FKs; booking-history index |
| `loyalty_members` | Columns: `id`, `membership_code`, `full_name`, `phone`, `email`, `points_balance`, `status`, `created_at`, `updated_at`; unique membership code and phone; status/created index |
| `loyalty_rewards` | Columns: `id`, `name`, `description`, `points_cost`, `status`, `created_at`, `updated_at`; status/cost index; positive-cost check |
| `loyalty_redemptions` | Columns: `id`, `member_id`, `reward_id`, `request_key`, `points_spent`, `status`, `created_by`, `fulfilled_by`, `created_at`, `updated_at`; member/reward/creator/fulfiller FKs; unique request key; member-history index; positive-spend check |
| `loyalty_transactions` | Columns: `id`, `member_id`, `redemption_id`, `request_key`, `kind`, `points_delta`, `verified_purchase_ref`, `actor_id`, `reason`, `created_at`; member/redemption/actor FKs; unique request key and optional verified purchase reference; member-history index; nonzero-delta check |
| `loyalty_rules` | Columns: `id`, `points_per_1000_inr`, `minimum_purchase_inr`, `enabled`, `requires_verified_purchase`, `updated_by`, `updated_at`; updater FK; nonnegative values/singleton check; disabled by default |
| `homepage_banners` | Columns: `id`, `heading`, `description`, `cta_label`, `cta_path`, `media_asset_id`, `is_enabled`, `sort_order`, `starts_at`, `ends_at`, `created_by`, `updated_by`, `created_at`, `updated_at`, `version`; media/creator/updater FKs; public visibility index; valid-date-range check |

## Next database gate

Provision or repair the isolated test identity under the authorized database administrator procedure, without changing production credentials or grants. Then create/verify a disposable schema backup, rehearse 010 and persistence/integrity tests there. Obtain separate authorization before any cloud or production schema change. Until this gate passes, feature dashboard metrics must remain unavailable rather than be rendered as fabricated zeroes.
