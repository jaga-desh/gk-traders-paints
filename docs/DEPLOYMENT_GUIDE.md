# Deployment and demonstration

> **Deployment-phase update, 20 December 2026:** Do not start or repair local MariaDB as part of this release. The independent TiDB Cloud test schema has passed Migration 010 and 32 database integration tests, and a local production-mode smoke against the restricted cloud runtime account returned health/readiness HTTP 200. The older local-start instructions below are historical demonstration guidance and are not the current deployment procedure. Production schema backup/restore, owner provisioning, source push and Render/Vercel deployments remain separately approval-controlled. See [release readiness](DEPLOYMENT_RELEASE_READINESS.md).

## Current status on 19 December 2026

The [private source repository](https://github.com/jaga-desh/gk-traders-paints) and the TiDB Cloud database are provisioned. Render and Vercel still require account sign-in. No public website, backend or dashboard URL has been verified. Use the local demonstration until the public checks below succeed.

## Start the existing installation

Start MySQL in XAMPP if the MariaDB service is stopped. In PowerShell, run the following only if the frontend and API are stopped.

```powershell
Set-Location 'D:\G K paints'
npm.cmd run dev
```

Open [the storefront](http://localhost:5173/), [admin sign-in](http://localhost:5173/admin/login), [API health](http://localhost:4000/api/health) and [database readiness](http://localhost:4000/api/health/ready). The current machine has Node 24, npm 11, installed packages and a private root configuration. For a fresh checkout, follow the [setup guide](SETUP_GUIDE.md).

## Hosting access and manual deployment

Render auto deploys and Vercel Git deployments are disabled in their project configuration. Local edits, GitHub pushes and account authentication cannot publish this website. Configure credentials only in the private host dashboards. Complete each cloud prerequisite below before approving a manual production deployment. Neither provider was contacted by this local review.

[Render monorepo build filters and root directory](https://render.com/docs/monorepo-support) must include `shared/**` because the Render native Node service builds the root npm workspace with the backend as root. [Vercel monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq) must include workspace files outside the `frontend` root because frontend imports `shared/**`. This repo has no approved public domain or verified service origin.

## Hosting access

Use the official Vercel and Render CLI login flows on the operator's computer. Ensure both services can access only the intended private GitHub repository. Use the free service tier. Stop if a paid upgrade is required.

```powershell
npx.cmd --yes vercel@69.5.1 login
& "$env:LOCALAPPDATA\GKTradersPaints\tools\render-2.45.0\render.exe" login
```

1. At an approved deployment, configure Vercel with root `frontend`, Vite, `npm run build` and output `dist`. Enable [build access outside the project root](https://vercel.com/docs/monorepos/monorepo-faq) so the workspace lockfile and `shared/` are available. Set `VITE_API_ORIGIN` to the approved HTTPS API origin. Set `VITE_PUBLIC_SITE_URL` only after the public site origin is approved.
2. Import the repository's `render.yaml` into Render. It selects the free native Node service in Singapore with root `backend`. The build runs `cd .. && npm ci --workspace @gk/backend --omit=dev` to use the root lockfile. The service runs `npm start` in the backend directory. Preserve access to the parent migrations for checksum verification.
3. Set `FRONTEND_URL` to Vercel's exact HTTPS production origin without a trailing slash. Use the private TiDB Cloud runtime values for `DB_HOST`, `DB_USER` and `DB_PASSWORD` only in Render's environment settings. Use the full cluster-prefixed runtime username ending in `.gk_app`. These values are encrypted for the operator's Windows account outside the repository. Never send the database password to the frontend. Render generates a unique `JWT_SECRET`. The API requires at least 43 characters. Confirm `NODE_ENV=production`, `DB_NAME=gk_traders_paints`, `DB_PORT=4000`, and `DB_TLS=true`. Render supplies `PORT` for HTTP. Use `DB_TLS_CA` only for a verified custom certificate chain.
4. Check the Render logs for successful startup and both health endpoints for HTTP 200. Use the actual HTTPS Render origin without an API path or trailing slash as `VITE_API_ORIGIN`. Redeploy Vercel. The build refuses a missing API origin. The SPA rewrite supports page refreshes.
5. Use [private owner setup](FIRST_OWNER_PROVISIONING_GUIDE.md). The local administrator is separate from cloud identities. Create the cloud administrator from the authorized owner session using a private password. Do not copy the local password database.
6. Verify HTTPS, CORS, the proxy IP used for rate limits, dashboard authorization, logout, and refreshes on both mobile and desktop. Check navigation, public data, images, downloads, WebGL and fallback behavior. Rehearse writes only in the isolated schema. Record the verified URLs and smoke evidence in the final test report.

A sleeping backend may delay an initial request. Open the readiness URL before demonstrating. Keep the local database on loopback. No customer data, uploads, system tables, local accounts or protected backup files were migrated.

## Hosting credentials

The Windows operator has encrypted runtime settings in the user-only credential store. Use those settings exclusively through an authorized private deployment process. The cloud setup account has been removed. Never use database administrator credentials for hosting. The operator can use the [Render CLI sign-in](https://render.com/docs/cli) and [Vercel CLI sign-in](https://vercel.com/docs/cli/login) before continuing deployment.

## Rollback

Retain the last healthy Render and Vercel deployments. If a release fails, stop new writes, return both services to their previous compatible versions, and check health, readiness and the origin setting. Preserve the cloud database. Rehearse any data recovery in an isolated schema after verifying its backup. Never run the initialization script over a populated schema or restore a cloud copy over the local installation.

See the [architecture and database notes](ARCHITECTURE.md), [Render monorepo documentation](https://render.com/docs/monorepo-support), [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite) and [TiDB Cloud limits](https://docs.pingcap.com/tidbcloud/manage-serverless-spend-limit/).
