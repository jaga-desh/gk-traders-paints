# Migration 008 isolated rehearsal

This rehearsal supported the approved live execution on 19 December. The original matched the rehearsal metadata and preserved all 64 original client rows before the live tracker was recorded. See the [live execution report](MIGRATION_008_LIVE_EXECUTION_REPORT.md). The separate disposable account and schema from this rehearsal remain isolated from the original.

**19 December 2026 · Passed on MariaDB 10.4.32**

The immutable input `database/migrations/008_admin_management.sql` matched SHA-256 `343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857` before and after the run. Its purpose is to persist administrative permissions, inventory, media associations, sessions, enquiry notes and change tracking.

## Isolation and source

- The offline snapshot `D:\MariaDB_Backup_2026_12_18\full-offline-20261218-20261218-225216` passed all 628 manifest checks. The working copy matched the 627 data files and 130,536,670 bytes before startup. The archived server configuration with original paths was never used to start the clone.
- The working root was `D:\MariaDB_Backup_2026_12_19\phase13i-20261219-012000\clone`. A dedicated `--defaults-file` set the data directory, InnoDB and Aria paths, temporary storage, logs, socket, exports and PID there. No linked tablespace files were found. Events and replication startup were disabled. A private startup file secured the clone's legacy root entries. The original server kept its own hardened authentication.
- The listener and PID file agreed on PID 16936, `127.0.0.1:43320`. SQL confirmed the version, mode, data directory, binding and 12 path settings. Each database-writing helper checked the clone identity first. The original kept PID 11956 on port 3306.
- The client source was a fresh protected logical export from the running original. Each new utf8mb4_unicode_ci schema passed metadata, 36/36 extended checksum, row count and integrity comparisons before use. The original 007 reconciliation checksum was `fcbbeab97f73232cd42304b2c17636768f1e08334b1aa707fd3384c338a012a0`.

| Isolated schema | Import time | Purpose |
|---|---:|---|
| `gk_test_phase13i_20261219` | 1.887 s | Guarded migration, permissions and database-backed application checks |
| `gk_test_phase13i_rollback` | 2.029 s | Separate restoration after the migration, original 007 schema and 64 rows recovered without overwriting anything |
| `gk_test_phase13i_cli` | 2.200 s | Rehearse the actual MariaDB client command and stop between the SQL body and marker |

## Migration and schema comparison

The project runner `backend/scripts/reconcile-admin-test.js` rejected an invalid acknowledgement before DDL. The acknowledged run completed in **1.886 seconds** including process startup. The migration identity had SELECT, INSERT, CREATE and ALTER on the escaped test schema only. The application identity had SELECT, INSERT, UPDATE and DELETE only. Both had zero global privileges and no table grants beyond those schema scopes. Both were denied reads of `mysql.db` and the other client schema. The migration user was denied UPDATE and DELETE and the application user was denied CREATE. All seven negative probes produced error 1142.

| Metadata | Restored 007 | Migrated 008 |
|---|---:|---:|
| Base tables | 36 | 43 |
| Columns | 307 | 377 |
| Distinct table indexes | 116 | 140 |
| Constraints including keys | 107 | 131 |
| Foreign keys | 34 | 45 |
| Check constraints | 7 | 9 |

No original table, key, index or constraint disappeared. Across 11 targeted existing tables, 26 fields were added. The three status expansions retained existing values and defaults. The other 44 added fields belong to the seven new tables. The protected `rehearsal/migration.json` records every type, length, nullability, default, index order, key target and rule.

| Existing table | Actual change or preserved definition |
|---|---|
| `roles` | Add `permissions_version`, unsigned small integer default 1 |
| `products` | Add `featured`, `paint_type`, `recommended_coats`, `application_method`, `stock_tracking_enabled`, `stock_quantity` and `low_stock_threshold`. The last two use DECIMAL(12,3) |
| `product_variants` | Add `updated_at`, `sku`, `packaging_quantity`, `packaging_unit`, `finish` and the three stock fields. Unique nullable SKU. Status now admits `archived` |
| `product_documents` | Add millisecond `updated_at` and allow `archived` |
| `categories` and `brands` | Add category `image_path`. Both existing `sort_order` integers remain unchanged |
| `colours` and `colour_palettes` | Add nullable text `description` |
| `offers` | Add `is_disabled` and `terms_conditions` |
| `enquiries` | Add `assigned_to`, allow `closed` and index `(status,created_at,id)` |
| `users` | Add `display_name`, `last_login_at` and `created_by` |

Four `IF NOT EXISTS` clauses retained existing columns. Product `short_description` and `drying_time` remain VARCHAR(300) and VARCHAR(100), matching the API limits in `backend/src/validators/admin-management.js`. The two retained INT sort fields support the validated range 0–65535. A migration that needs wider text fields would require separate review.

| New table | Keys and dependencies |
|---|---|
| `admin_role_permissions` | Composite primary key on role and permission, FK to roles |
| `inventory_adjustments` | Product, variant and actor FKs, two chronological indexes, exactly one inventory target and nonnegative quantity checks |
| `media_assets` | Unique filename and storage path, media type and creation index, uploader FK to users |
| `admin_sessions` | Token primary key, user FK and user/revocation/expiry index |
| `enquiry_internal_notes` | Enquiry and author FKs, enquiry and creation index |
| `media_asset_links` | Asset FK, unique entity/order/asset key and primary-media lookup index |
| `phase13_admin_migrations` | Version primary key, checksum, applied time and source profile |

The remaining two foreign keys link `enquiries.assigned_to` and `users.created_by` to `users.id`. All 11 added FKs target local IDs. The 24 added indexes, including automatic supporting indexes, are listed with column order and uniqueness in `rehearsal/preserved.json`. The migrated schema passed 43/43 extended checks.

## Data, tracking and failure handling

Every one of the **64 original rows** matched across all original columns, counting duplicates. Six roles, 95 permission mappings and one marker brought the total to 166. Admin, owner and super admin each received 18 mappings, store admin 17, product manager seven, content manager six, staff and customer support four each, and read only three. Review these effective privileges before enabling live administration.

The project runner wrote one `008_admin_management.sql` marker with the approved source hash and `restored-legacy-profile-007`. It left 007 intact and `schema_migrations` empty. A second invocation returned without executing SQL in 1.159 seconds. Metadata, counts and extended checksums stayed unchanged.

The separate CLI rehearsal ran the 33-statement body in **0.979 seconds** with two session lock limits. Like the project runner, it verified the two named FKs were absent before removing only their unsupported `IF NOT EXISTS` modifiers in the working input. It returned exactly four duplicate-column notes (1060) for the existing definitions above. The canonical file stayed unchanged.

The pre-marker comparison paused on a different `roles` checksum. A column-by-column comparison found only `created_at` on the six newly inserted roles differed across the two rehearsal times. All 64 original rows matched, including the original role timestamps. With the tracker still empty, the guarded runner refused to replay and the schema and contents stayed unchanged. After the full comparison, a clone-only verifier with SELECT on both trackers and INSERT on the new tracker recorded one marker. The next invocation recognized it and ran no SQL. This isolated check gives no authority to stamp an incomplete live migration.

## Application verification and shutdown

- The authentication script created and removed three temporary users. Login, database readiness, the dashboard, all admin read modules, role denials and a disabled account recheck passed.
- All 13 management groups passed. They covered stored sessions, access and input rejection, product and packaging data, publication and concurrent edits, variants, inventory and rollback, image handling, manufacturer PDFs, staff and roles, enquiries and notes, revocation, audit history and logout. After cleanup all 43 table counts and checksums matched the post-migration state.
- A separate public test identity reproduced the 27 live table grants. The initial name check rejected the digits in `phase12_schema_reconciliations` before account creation. Confirming the exact table in the inventory resolved that check. Twelve public API requests returned HTTP 200. The optional blog feed retained its existing unavailable state. Access to the new admin marker was denied, so the original runtime grants alone cannot enable administration.
- A final check verified both private manifests, the restored 007 copy, the migrated copy and the unchanged client schema in the physical clone. The disposable server shut down normally, exited 0 and released port 43320. The original API remained healthy.

The [execution checklist](MIGRATION_008_EXECUTION_CHECKLIST.md) describes the supervised live procedure and the [rollback plan](ROLLBACK_PLAN.md) covers partial completion. Approval A subsequently created and restored a fresh full offline original backup. No live migration or live account change took place.
## Approval A result, 19 December 2026

The protected full offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` was hash verified across 634 files. Its isolated restoration on port 43321 matched 259/259 table checksums, 289/289 integrity checks and all 649 records, then shut down cleanly. The original returned to HTTP 200 liveness and readiness with its 007 marker and original grants. See [Phase 13I](PHASE_13I_REPORT.md#approval-a-offline-backup-19-december-2026) for the maintenance timing, recovery evidence and remaining approvals.

