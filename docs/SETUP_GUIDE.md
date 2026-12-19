# Development setup

## Existing installation

Use npm.cmd run dev from the workspace root only when the services are stopped. The existing database has migrations 007, 008 and 009 recorded. Do not run schema setup or account setup on an existing installation as part of startup. See the [private owner guide](FIRST_OWNER_PROVISIONING_GUIDE.md) and [cloud deployment](DEPLOYMENT_GUIDE.md).

## Fresh local checkout

Use the workspace root directly. PowerShell can run npm.cmd even when policy prevents npm.ps1.

```powershell
Set-Location -LiteralPath 'D:\G K paints'
node --version
npm.cmd --version
npm.cmd ci
npm.cmd run env:init
npm.cmd run dev
```

Use npm ci for a fresh checkout. The current workspace already has installed packages and an ignored .env. The initializer creates a random 48-byte signing secret only if .env does not exist. For existing installations use a secret manager to provision a unique secret of comparable strength. Never put credentials in frontend variables, commits, screenshots or chat.

Open [Home](http://localhost:5173/) and [API health](http://localhost:4000/api/health). The browser proxy reads PORT from the root configuration when Vite starts. Restart both processes after changing settings. Strict port selection prevents a second instance from silently switching ports. Stop a previous development session with Ctrl+C before starting a new one.

## Connect a store database

1. Have the database administrator identify and confirm the intended utf8mb4 schema. Preserve existing schemas and records; do not replace a populated client schema with an empty one. Use a dedicated non-root account scoped to that schema and the local application host.
2. Set DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD in the private root .env. The current reads need SELECT on schema_migrations, categories, brands, users and roles. Limit privileges to the selected schema. Configure a UTC server clock and strict SQL mode.
3. For setup, use a separate, non-root migration account with CREATE, REFERENCES, SELECT and INSERT on that schema. Supply DB_MIGRATION_USER and DB_MIGRATION_PASSWORD only to the setup process via secure environment injection. Without these variables the runner uses DB_USER. Keep DDL privileges out of the running API.
4. First run the read-only diagnostic; it checks TCP, authentication, server version, and migration history without changing data.

```powershell
npm.cmd run db:diagnose
```

Create and verify a backup outside the repository using [DATABASE_BACKUP_GUIDE.md](DATABASE_BACKUP_GUIDE.md). Inspect the actual existing schema and migration history before proceeding. Only then run setup from the repository root.

```powershell
npm.cmd run db:setup
```

The runner takes a database-specific advisory lock, checks version history, applies canonical migrations 001–006 in order, verifies prior checksums and inserts missing reference data. It excludes the profile-specific 007 and 008 migrations. The full management schema requires separate verification. It refuses an unrecognized populated schema. Avoid importing schema.sql separately. The runner owns canonical migration history. A partially applied DDL change requires inspection. Never drop, truncate or overwrite an existing database without explicit client confirmation.

5. Check [readiness](http://localhost:4000/api/health/ready). Require HTTP 200 before testing database features. Missing credentials, a stopped service, missing canonical migration markers or a missing completed legacy-reconciliation marker produce 503.
6. When the client authorizes real administrator setup, use a separate provisioning session with DB_USER granted SELECT on schema_migrations and roles and INSERT on users and audit_logs. Run the interactive command below. Supply a unique username, optional contact email and a password of at least 14 characters within bcrypt's 72-byte limit. Duplicate accounts cannot overwrite existing users.

```powershell
npm.cmd run db:admin
```

The database diagnostic is read-only. Isolated integration checks use a separate `gk_test_*` schema and explicit acknowledgement; see [DATABASE_INTEGRATION_GUIDE.md](DATABASE_INTEGRATION_GUIDE.md). Never run database integration checks against the client schema.

Visit [Admin login](http://localhost:5173/admin/login) using the normal API account for the running service. A page refresh ends the in-memory browser session.

## Phase 11 business contact and enquiry setup


The optional business, Maps, public URL and AI keys may remain empty. When verified business details become available, configure them as described in [Business Settings Guide](BUSINESS_SETTINGS_GUIDE.md). Leave unverified phone, email, hours, address and Google Maps values empty. A configured map iframe loads only when the customer reaches the location section; no geolocation permission is requested automatically. WhatsApp opens only after the customer selects the link.

The canonical migration runner applies `006_enquiries.sql` after 002–005 on a new canonical database. Its status on the live legacy schema remains unknown and it was not run there. The separately approved 007 adapter retains `enquiries.phone` as `varchar(32)` and makes it nullable; its checksum is recorded independently. The running API account has scoped INSERT and SELECT on `enquiries` and required reference tables. Enquiry persistence/idempotency was verified on the isolated restored clone; no fabricated client enquiry was created. No SMTP or other notification provider is configured; email notification remains pending.

## Phase 12 verified local database status

XAMPP MariaDB 10.4.32 is started with `mysql_start.bat` and bound to `127.0.0.1`. The root `.env` uses a generated restricted `gk_app` account; its ACL excludes `Authenticated Users` and `Users`. A verified backup is stored outside this repository; see [DATABASE_BACKUP_GUIDE.md](DATABASE_BACKUP_GUIDE.md).

The current `gk_traders_paints` database has the reconciled legacy 23-table profile plus additive canonical structures from approved Migration 007. The 31,792-byte verified pre-migration backup was restore-tested in `gk_test_liveverify_20261217_191935`. Migration 007 is checksum-recorded in its separate tracker; canonical migrations 001–006 remain unknown and unstamped. Genuine API readiness is HTTP 200 and database-backed APIs return approved legacy records or accurate empty states. Do not run canonical `db:setup` against this populated legacy schema. Isolated tests and the live object/data comparison are documented in [DATABASE_INTEGRATION_GUIDE.md](DATABASE_INTEGRATION_GUIDE.md) and [DATABASE_SCHEMA_RECONCILIATION.md](DATABASE_SCHEMA_RECONCILIATION.md).

## Verification

```powershell
npm.cmd run lint
npm.cmd run test
npm.cmd run build
npm.cmd run test:e2e
```

Playwright uses Chrome from the standard Windows Program Files location if present. For other environments install the Playwright Chromium browser with npx.cmd playwright install chromium, or set PW_CHANNEL to an installed browser channel. End-to-end tests can start both servers on their default ports or reuse running development instances. Screenshots are written to test-results.

The optional business, Maps, public URL and AI keys may remain empty for this phase. No external service calls depend on them.

## Administration status

The dashboard uses authenticated API calls and enforces role permissions. The existing local account is gk_admin. Local blog publishing needs additional database permissions and is unavailable with the current read-only blog grant. Do not broaden local permissions for this demonstration. Verification of the existing administrator and first owner requires private interactive login. See the [test report](FINAL_TEST_REPORT.md).
