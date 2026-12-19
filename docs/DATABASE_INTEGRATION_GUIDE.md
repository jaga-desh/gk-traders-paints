# Database integration guide

## Current local status — 17 December 2026

The API uses a shared `mysql2/promise` pool configured in `backend/src/config/database.js`. Pool limits are eight connections and a queue of 32, with a three-second connection timeout, UTF-8, UTC handling and multi-statement execution disabled. SQL in the models uses bound parameters and allowlisted sort fragments. `closeDatabase()` is called during graceful API shutdown.

The local `.env` targets `127.0.0.1:3306` and schema `gk_traders_paints`. XAMPP MariaDB 10.4.32 is running through its supported `mysql_start.bat` wrapper and binds only to `127.0.0.1`. The private root `.env` uses the restricted `gk_app` runtime account; its rotated credential authenticated successfully. It has table-scoped privileges, no global DDL/account-management rights, and SELECT/INSERT on `enquiries`. The approved legacy reconciliation is recorded separately from canonical migration history. The live API returns database readiness HTTP 200.

Run the read-only diagnostic after starting MariaDB and configuring credentials:

```powershell
npm.cmd run db:diagnose -w backend
```

It reports the endpoint, TCP result, authentication result, server version and migration markers/checksums. It does not print usernames or secrets, inspect customer rows, or write to the database. A failed command is expected while the server or restricted credentials are unavailable.

## Account separation

- **Database administrator:** human-managed local account for schema/user administration. Do not put it in application `.env`.
- **Migration account:** set `DB_MIGRATION_USER` and `DB_MIGRATION_PASSWORD` only for the migration command. It needs schema-scoped DDL rights for reviewed migrations and DML rights for migration tracking and reference seeds. Do not persist these credentials in the running API environment.
- **Runtime account:** set `DB_USER` and `DB_PASSWORD` in the private root `.env` or secret manager. The application rejects blank credentials and `root`. Grant only the reads required by public catalogue/colour/offer/settings APIs and authentication, plus narrowly scoped enquiry insertion/readback and required audit writes. Remove DDL and account-management grants.

Create accounts only after confirming the schema name and access through an authorized local database administrator. Use a unique generated password and grant only on `gk_traders_paints` (or the approved schema), never `*.*`. Do not put secrets in command arguments, Git, screenshots, reports or chat. Keep `.env` excluded from Git. Rotate credentials through the secure local configuration process.

The runtime account was authenticated and its grants were reviewed after migration. It has no global privileges beyond account usage and no access to `customers`, legacy `admins`, bookings, loyalty or audit records. SELECT was added only to required canonical reads such as migration/reconciliation status, users/roles, product variants/documents, palettes, offer links and business settings. Existing categories, brands, products, colours and offers reads remain table scoped; enquiry insertion remains limited to the enquiries table. A pre-existing `gk_traders_api` account has schema-wide DML privileges; it is not configured in `.env` and was left unchanged because its use by other local software is unknown. Do not grant remote access for this local XAMPP setup.

## Readiness and data behavior

`GET /api/health` measures API liveness independently of MySQL. `GET /api/health/ready` requires database queries and either canonical migration markers 002–006 or the completed 007 legacy reconciliation marker; it returns 503 on missing credentials, connection failure, missing markers or incomplete schema. Public data APIs never invent live records when unavailable. Enquiry references are returned only after database persistence. The 130 illustrative Colour Gallery colours and local calculator remain usable independently of verified database records.

See [API documentation](API_DOCUMENTATION.md), [migration guide](DATABASE_MIGRATION_GUIDE.md), [backup guide](DATABASE_BACKUP_GUIDE.md), and [database relationships](DATABASE_RELATIONSHIPS.md).

## Isolated integration checks

The normal isolated integration suite verifies the canonical 001–006 migration track. The separately guarded 007 adapter was tested against the restored legacy profile before checksum-specific approval, then applied to the live legacy schema. The clone verifier checked readiness, category/brand queries, empty unpublished product/colour/palette/offer results, database settings, populated product-detail variant/document reads, enquiry persistence/idempotency, successful temporary stored-user login and admin-session authorization. It removed all enquiry, product and authentication fixtures. The live schema was then checked independently for data preservation, grants, readiness and database-backed API reads. See [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md).

`npm.cmd run db:test` runs `tests/integration/database.test.js` using only `DB_INTEGRATION_*` settings. It refuses to connect unless `DB_INTEGRATION_ACK=I_CONFIRM_ISOLATED_TEST_DATABASE`, the schema name has the `gk_test_` prefix, it differs from the root `.env` database, and credentials use a non-root account. It checks connection/version, migration history and checksums, required tables/reference categories and brands, live category/brand/catalogue/colour/offer/settings API responses, enquiry persistence and idempotency, isolated admin authentication, and transaction rollback using a temporary table. Test enquiry and admin rows are deleted by cleanup hooks. It does not reset the schema or alter client records.

The isolated suite passed **7/7** against `gk_test_phase12_20261217`. Migration setup was repeated successfully in that canonical isolated schema: eight categories and six brands remained, while products remained empty. Separately, the required backup restore rehearsal copied the verified client export only into `gk_test_restore_20261217`; that schema has the legacy 23-table shape and is not used by the application or integration suite. The runtime account has no grants on the restore clone.

The live database exposes `Berger Paints` with slug `berger` and `Indigo Paints` with slug `indigo`; their existing IDs are retained. Existing category names and identifiers were not rewritten and do not fully match the approved reference taxonomy; review a separate safe mapping before any change. The live product, colour, palette and offer APIs return accurate empty published results because no approved store records are present. Exact counts, migration status, backup restore evidence and API results are recorded in [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md).
