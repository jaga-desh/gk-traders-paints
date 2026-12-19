# G.K. Traders Paints

A responsive paint-store website built with React, Vite, Express, MariaDB and Three.js. It includes a public product catalogue, colour tools, paint calculator, offers and enquiries, plus a role-protected administration workspace.

## Deployment status

[GitHub source](https://github.com/jaga-desh/gk-traders-paints) is private. The application schema is ready on TiDB Cloud. Vercel and Render sign-in and public verification are pending. See the [architecture](docs/ARCHITECTURE.md) and [deployment guide](docs/DEPLOYMENT_GUIDE.md).

## Run locally

Use Node.js 24 and npm 11. From this folder:

```powershell
npm.cmd ci
npm.cmd run env:init
npm.cmd run dev
```

The local storefront is [http://localhost:5173](http://localhost:5173). The API is at [http://localhost:4000](http://localhost:4000). API liveness is `/api/health`; database readiness is `/api/health/ready`. Keep database credentials in the ignored root `.env` file and use a restricted application account. See the [setup guide](docs/SETUP_GUIDE.md).

## Important routes

- Storefront: `/`
- Products: `/products`
- Colour gallery: `/colours`
- Paint calculator: `/calculator`
- Offers: `/offers`
- Painting guides: `/blog`
- Contact: `/contact`
- Admin login: `/admin/login`

Username and password authentication is implemented. Live Migration 009 is applied and the existing administrator is assigned username `gk_admin`; the operator confirmed the first owner as `GK` / `gk_owner`. First-owner creation and supervised login await private local password entry. No passwords are printed in this repository.

## Start the local demonstration

The current local site is already running at `http://localhost:5173`. To start it after a machine restart, open PowerShell in this folder, configure the ignored `.env` from `.env.example` if required, then run:

```powershell
npm.cmd run dev
```

For the approved first-owner setup, use a separate interactive PowerShell terminal and run `npm.cmd run db:owner:first`. Enter `GK`, `gk_owner`, confirm by typing `CREATE FIRST OWNER gk_owner`, and enter the strong password only at the hidden prompts. Verify the CLI target before confirming. See [the owner guide](docs/FIRST_OWNER_PROVISIONING_GUIDE.md).

## Verification

Latest acceptance evidence and the scope/limitations of the local build are in the [final project report](docs/FINAL_PROJECT_REPORT.md) and [final test report](docs/FINAL_TEST_REPORT.md). The current run completed 126 unit tests, 122 Playwright tests and 18 isolated database integration tests successfully; lint, production build, production smoke, database readiness and the production dependency audit also passed. See the test report for a note about the initial failed attempts and their corrections.

## Project documents

- [Project overview and known limitations](docs/FINAL_PROJECT_REPORT.md)
- [Test evidence](docs/FINAL_TEST_REPORT.md)
- [User manual](docs/USER_MANUAL.md)
- [Admin manual](docs/ADMIN_MANUAL.md)
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md)
- [Demonstration script](docs/PROJECT_DEMO_SCRIPT.md)
- [Submission checklist](docs/FINAL_SUBMISSION_CHECKLIST.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Database migration and recovery guides](docs/DATABASE_MIGRATION_GUIDE.md)

The clean deliverables are in `SUBMISSION/`. Its source ZIP excludes `.env`, dependencies, build output, uploads and database backup data.
