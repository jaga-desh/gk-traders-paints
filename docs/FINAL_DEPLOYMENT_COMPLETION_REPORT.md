# Final deployment completion report

**Assessment date:** 21 December 2026  
**Decision:** **NO-GO for production cutover and public deployment.** The reviewed source release is published to the private repository, but production database and hosting gates remain open.

## Release state

| Item | Verified status |
|---|---|
| Approved release commit | `048f0e50b3eb3831e1c52405eea29d6b46eb5148` |
| Release branch | `submission-release` |
| Commit contents | 322 paths: 218 additions, 104 modifications, zero deletions |
| Remote release branch | Points to the approved commit |
| Remote `main` | Remains at `0f65f133df4a8c24b83c231be53c5812b9595384` |
| Automatic deployment | Disabled in the checked-in Render and Vercel configuration |
| Public site/API URLs | None verified; no hosting service was deployed |

The exact approved commit was pushed without force. The push did not move `main`, and the checked-in configurations disable automatic deployment. The commit's six reviewed image assets remain as approved; the Visualizer room photographs are not placed on the homepage. No further Git change or push was made in this continuation.

## Hosting assessment

The preferred Render Free plus Vercel Hobby combination is not suitable for this commercial production website under a zero-cost constraint. Render says Free web services are not for production, sleep after 15 idle minutes and have an ephemeral filesystem. Vercel's current terms limit Hobby to personal or non-commercial use.

Netlify is the closest zero-cash alternative that can preserve this React, Express and TiDB architecture. Its Free plan permits commercial use within a 300-credit monthly hard limit. When credits run out, projects pause; no paid overage is needed, but the public site can become unavailable. Netlify Server can run Express and requires Node.js 24 or later, matching the repository's Node 24 target. It remains in Early Access until 7 January 2027, is limited to one instance on Free, scales to zero after five idle minutes, and its current limits/behavior may change. This is technically plausible for low-volume launch evaluation, but it does not provide a dependable production availability guarantee. A Netlify site and server adapter have not been created or deployed; the provider account and billing state were not accessible in this session.

Cloudflare Workers would require adapting the Express server and validating the database driver, file handling, and session behavior in the Workers runtime. Oracle Cloud Always Free would preserve a conventional Node server more directly but requires self-managed host security/operations and account/region capacity checks. Neither was configured or verified as a lower-risk replacement.

### Provider sources checked

- [Render Free service limitations](https://render.com/docs/free)
- [Vercel Terms of Service](https://vercel.com/legal/terms)
- [Netlify Server](https://docs.netlify.com/build/server/)
- [Netlify Server configuration and Node.js requirement](https://docs.netlify.com/build/server/configuration/)
- [Netlify Server limits](https://docs.netlify.com/build/server/limits/)
- [Netlify credit plans and hard limit](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- [Netlify project pause behavior](https://docs.netlify.com/manage/billing/resume-paused-projects/)
- [Oracle Cloud Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)

## Production database and owner state

Migration 010 was **not** run on production. The temporary production migration account was not created. The first owner was not provisioned. Production records, schema, accounts and grants were not changed, and local MariaDB was not touched.

The production migration command is guarded by a verified backup manifest/recovery point, the reviewed restricted migration account, target identity checks and operator confirmation. The project's near-cutover backup helper uses a masked administrator prompt and writes to a new timestamped directory outside the repository. A fresh backup was not created here because the prompt requires a maintenance window and prevention of concurrent writes, neither of which has been established. No production database password was requested or handled.

The approved production migration target remains instance `10442833085657937003`, schema `gk_traders_paints`, Migration 010 SHA-256 `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`. The previously successful isolated rehearsal is evidence for the isolated target only, not production readiness.

First-owner provisioning remains unexecuted. The approved owner identity is display name `GK`, username `gk_owner`; the password must be entered only through the local masked provisioning prompt after the production database is ready. Existing administrators must remain intact.

## Verification evidence and scope

The latest supplied historical results are 250 unit tests, 151 Playwright tests and 32 TiDB integration tests passing, plus 61/61 isolated recovery checks. These results were not rerun here because no application or database code changed. They do not establish public hosting, production migration, or live owner acceptance.

The production configuration templates were inspected: `render.yaml` targets Node 24 and TiDB TLS, and disables auto-deploy; `frontend/vercel.json` contains SPA routing/security headers and disables Git deployments. Their provider services, private variables, HTTPS origins, CORS values, image persistence, readiness and public browser behavior have not been configured or verified.

## Remaining gates, in order

1. **Hosting decision and access:** confirm access to an existing Netlify account (or another commercially permitted zero-cost provider), disable any automatic recharge/paid overage, and accept or reject the Early Access / credit-cap availability tradeoff. Provider credentials must be entered through the provider's private login flow, never chat.
2. **Production maintenance window:** identify the affected production application, prevent writes, and confirm the window before running the masked fresh-backup helper. Verify the new manifest, every table file, restore viability, and protected destination.
3. **Migration principal:** after backup/preflight approval, privately authenticate as production administrator, create only the reviewed restricted principal and verify the exact schema-scoped grants. No global privilege or `GRANT OPTION`.
4. **Production migration:** run the read-only preflight, then the guarded Migration 010 command only after its backup, identity, integrity, and maintenance checks pass. Stop on any unexpected DDL result; verify all postconditions and revoke temporary privileges.
5. **Owner provisioning:** run the existing masked first-owner workflow once, then supervise owner login, authorization, session, and logout checks.
6. **Hosting setup:** authenticate privately, configure runtime secrets and approved origins, deploy the backend and frontend, and verify actual URLs, readiness, persistence, security, and desktop/mobile behavior. Do not enable paid auto-recharge.

## Final disposition

**Release source:** ready at the approved private Git branch.  
**Production migration:** not authorized by technical preconditions yet; no execution occurred.  
**Public deployment:** not ready. Provider account access and production operations are unresolved.  
**Costs:** no provider service was created and no new hosting cost was incurred in this continuation.

No successful public deployment, production migration, owner login, fresh backup, or hosting cost is claimed.

## Superseding Netlify execution update — 21 December 2026

Netlify CLI authentication now succeeds. A read-only account check verified the account is Free, has 300 credits/month with 0 used at the time checked, `auto_topup_enabled=false`, no payment method, an active state, and the `netlify_server` capability enabled. The account creation timestamp is before 16 December 2026, so Server usage is free during Early Access; the plan still pauses projects at the hard credit limit. The current account inventory has no matching G.K. Traders Paints Netlify site. No site was created.

The local workspace now contains an uncommitted Netlify adapter/configuration and a database pool idle timeout of 45 seconds, below Netlify's documented 60-second outbound connection idle cutoff. Targeted ESLint passed, the frontend production build passed, and the two new adapter tests passed. Netlify CLI's offline build completed the frontend build. A local `netlify dev` request to `/api/health` returned HTTP 502 because the Vite integration proxied `/api` to the local Express port instead of starting Netlify Server. Netlify's documentation says its Vite integration does not yet run the Netlify Server, so local CLI verification does not prove deployed Server behavior. A private isolated cloud preview is required to validate the actual server and TiDB connection.

The production database was not contacted. No maintenance window/write freeze has been confirmed, so no near-cutover backup, migration account, Migration 010, or owner provisioning was attempted. The original approved Git commit remains the remote `submission-release` tip; the new Netlify adapter, pool change, and tests are not in that commit and have not been pushed.

An important network check remains: Netlify documents outbound TCP connections, while TiDB Cloud public endpoints apply IP access lists. The Netlify Server docs reviewed do not provide a stable egress IP range. Do not widen the TiDB access list to all addresses. Verify the current production/rehearsal firewall rule and test access from an isolated Netlify deployment before production work.

Oracle publishes Always Free compute that can run a conventional Node backend and can use a stable VM public IP for a narrow TiDB allowlist, but capacity depends on the tenancy/home region and idle Always Free VMs may be reclaimed. This remains a second-choice self-managed option; OCI account access, billing guardrails, available capacity, server hardening, and the exact static-IP plan have not been verified. No cloud instance was created.

### Current blockers

1. The Netlify adapter changes need a reviewed follow-up release commit before they can be deployed from the approved GitHub branch. No approval to push a different commit SHA has been used.
2. Netlify Server behavior and TiDB connectivity have not been verified in an isolated cloud preview; local Netlify dev does not run the server with the Vite project.
3. The TiDB egress allowlist compatibility is unknown; resolving it must not weaken the current firewall.
4. A production maintenance window and confirmed write-stop procedure are required before the fresh backup.
5. Production Migration 010 and first-owner provisioning remain conditional on a verified fresh recovery point and all guarded checks.

## Latest local regression update — 21 December 2026

After the adapter and pool changes, the full local unit suite passed **252/252** (40 files). Full ESLint passed after adding the missing explicit Node `Buffer` import to the existing image-review helper. The frontend production build and Netlify offline build passed. The new hosting-focused tests passed **2/2**. No integration suite or Playwright run was repeated; there was no frontend feature change and no isolated remote Netlify preview.
