# System architecture and TiDB Cloud verification

## Request path

| Layer | Local demonstration | Public release target |
| --- | --- | --- |
| Browser | Vite on localhost port 5173 | Vercel serves the React build from frontend/dist |
| API | Express on loopback port 4000 | Render runs Node on its assigned PORT and binds to 0.0.0.0 |
| Data | Existing MariaDB on loopback port 3306 | TiDB Cloud Starter in Singapore on port 4000 with verified TLS |
| Media | Protected files with database metadata | Media and metadata committed together in TiDB |
| Source | Original workspace | [Private GitHub repository](https://github.com/jaga-desh/gk-traders-paints) |

The public request path still requires authenticated hosting setup and a public smoke test. The local API and a production-mode Express test harness connected to TiDB were verified independently.

React Router renders the public and admin pages. Three.js scenes have HTML controls and reduced-motion fallbacks. The local Vite proxy serves /api. Public builds use a fixed HTTPS Render origin. Express validates the frontend origin, trusts one proxy hop in production, uses Helmet and applies per-IP rate limits. Confirm the proxy chain when deploying. Signed 15-minute bearer tokens are checked against persisted sessions and current role permissions. The server checks permissions again for every management request.

## Data model

A product belongs to a brand and a category. It can have variants, packaging, images and technical documents. Publication requires active references. Inventory adjustments record quantities and actors. An enquiry has a unique request key to prevent duplicate submissions. Users refer to roles, sessions refer to users, and audit rows record management activity. See [database relationships](DATABASE_RELATIONSHIPS.md).

## TiDB Cloud compatibility

The project uses one new Starter cluster with a monthly spending limit of zero. It contains separate application and test schemas. No local user records, password hashes, enquiries, uploads, database grants or system tables were transferred. Production initialization used only eight reference categories, six reference brands, nine roles, role permissions and schema markers. Products and promotions require approved content.

The schema export contains only the 43 post-009 application table definitions plus the cloud media table. JSON fields use native JSON. Unsupported ASCII collations were adapted to utf8mb4_general_ci for constrained fields. Usernames remain limited to ASCII by the application. Tables use utf8mb4_unicode_ci. Startup verification on TiDB 8.5.3 confirmed pessimistic transactions, foreign key enforcement and activated check constraints. The isolated tests verified constraint rejections, rollback, named locks, unique usernames, published content queries and persisted sessions.

| Structural check | Per schema |
| --- | ---: |
| Tables and primary keys | 44 each |
| Columns | 381 |
| Auto-increment columns | 33 |
| Foreign keys | 46 |
| Unique constraints | 35 |
| Check constraints in table definitions | 4 |
| Indexed column entries | 204 |

The initialization script compares the 44 normalized CREATE TABLE definitions, then seeds empty tables in a transaction. It records checksums for equivalent 007, 008 and 009 structures. These markers document a fresh baseline. Historical 001 through 006 were neither executed nor stamped. DDL may commit independently. Stop on a partial creation and inspect the schema before considering any further writes. The deployed database is already initialized.

TiDB rejected floating-point parameters in prepared LIMIT and OFFSET clauses. The cloud read helper renders only positive safe-integer limits and nonnegative safe-integer offsets. Search and filter values remain bound. The application uses separate restricted principals for each schema, each with 37 table grants and global USAGE only. Both denied reads of the other schema. The temporary setup account was removed. Local grants were unchanged.

Cloud images and PDFs are stored in one-MiB pieces keyed by asset and part number. Publication checks run before serving a public file. Downloads validate sequence, size, MIME type and SHA-256 against the stored metadata. An isolated reconnect test recovered the re-encoded WebP and a multipart PDF byte for byte. Durability through an actual Render redeployment remains unverified.

## External services

No booking, loyalty redemption or external AI service is connected. The application identifies those workflows as unavailable. Customer submissions and private administration require a working backend. Test fixtures are confined to the test database or explicitly labeled screenshots.
