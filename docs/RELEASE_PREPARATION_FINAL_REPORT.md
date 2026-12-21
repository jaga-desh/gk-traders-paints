# Final release preparation report

**Date:** 21 December 2026  
**Decision:** **NO-GO** for production Migration 010, GitHub push, or public deployment. This report consolidates verified work and the remaining gates. It does not authorize production changes.

## TiDB integration status

The user reports the latest complete isolated TiDB run as **5/5 test files and 32/32 integration tests passed, 0 failed, 0 skipped, 132.72 seconds**. This supersedes earlier connectivity-failure evidence. The connectivity blocker is closed. This result was supplied by the user in this continuation and was not rerun here. No additional integration attempt was made.

## GitHub release preparation

Git currently reports **590 paths: 29 staged and 561 untracked**. The eleven staged-only entries were restored from their indexed blobs to absent worktree paths, then un-staged without deleting their files. They are preserved as untracked and excluded from the release candidate because inspection found them obsolete/unreferenced or unsafe legacy implementations. The exact paths and rationale are recorded in GITHUB_RELEASE_FILE_REVIEW.csv. The local `submission-release` branch points to the reviewed `origin/main` base `0f65f133df4a8c24b83c231be53c5812b9595384`; no commit or push occurred. The selective comparison remains 321 candidate paths (217 additions, 104 modifications, zero deletions) and is not blanket approval to release them.

The existing .gitignore excludes real environment files, DPAPI profiles, key/certificate files, database dumps/backups, logs, build/test output and screenshots. A pattern scan covered current text files and staged blobs for private-key headers, common cloud/GitHub/Slack token prefixes, credential-bearing URLs, and populated assignments to common secret variable names. It found one heuristic hit in backend/scripts/init-env.js; inspection confirmed this code generates a fresh JWT secret with randomBytes and contains no literal secret. Gitleaks and TruffleHog are not installed. A full scanner and manual review of the exact proposed tree and Git history remain required before push.

## Migration 010 preparation

- Migration: database/tidb-migrations/010_booking_loyalty_banners.sql.
- SHA-256: 636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285.
- Privileged production inventory matched all 44 tables and records with zero discrepancies; no 010 marker was present. Recovery verifier passed 61/61 on the separate recovery instance. Neither evidence authorizes production DDL.
- The production launcher remains pinned, TLS-verified, and does not automatically retry after a DDL attempt. Its local PowerShell self-test passed.
- Minimum planned grants: schema-scoped SELECT, INSERT, CREATE, ALTER, INDEX and REFERENCES; DROP only on legacy tables bookings and loyalty_transactions. Unit checks reject schema-wide DROP, unrelated table scope, global rights and GRANT OPTION. No production identity or grant was created or modified.
- A fresh near-cutover recovery point, approved production migration identity, cloud preflight and explicit owner approval are still required.

## Hosting readiness

Render configuration now keeps repository root as service root because the backend workspace depends on shared code and migrations outside backend. It builds and starts the backend workspace. Git auto-deploy remains disabled. Vercel retains Vite output, SPA routing, security headers and disabled Git auto-deploy; the project must include files outside frontend root to access shared code.

No Render or Vercel services, URLs, environment secrets, domain, or deployment were created. The config still selects Render Free to avoid unapproved costs. Free plans are not suitable for this business release: Render says Free web services are not for production and sleep after idle periods; Vercel Hobby terms allow personal/non-commercial use only. Choose commercially permitted plans or approved alternatives and separately approve any cost. See [Render Free limitations](https://render.com/docs/free), [Vercel terms](https://vercel.com/legal/terms), and [Vercel monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq).

No public domain is approved. Configure FRONTEND_URL, VITE_API_ORIGIN and VITE_PUBLIC_SITE_URL only after real HTTPS service/domain origins exist. The first-owner CLI remains prepared for username gk_owner and display name GK, but no owner was provisioned. A separate approval and private masked password entry are required.

## Fresh local checks in this continuation

| Check | Result |
|---|---:|
| Focused deployment, migration guard, identity and connection tests | 20/20 passed |
| Full unit suite | 250/250 passed across 39 files |
| ESLint | Passed |
| Production frontend build | Passed |
| Production dependency audit | 0 vulnerabilities |
| Production migration PowerShell self-test | Passed; no prompt or cloud connection |
| Playwright | Not rerun: no UI code changed; the prior 151/151 fixture-based run remains historical evidence |
| TiDB integration | 32/32 passed; 5/5 files; 0 failed, 0 skipped; user-reported latest run, not rerun here |
| Production DDL, GitHub push, hosting deployment | Not run |

## Single ordered manual checklist

1. Select production-suitable Render and commercially permitted Vercel plans, or approve alternate hosts. No free-plan business launch.
2. Reconcile the eleven staged-only additions and establish a real release branch/base. Review the CSV and exact diff; scan the proposed tree and history with an approved secret scanner.
3. After TiDB gateway handshakes are stable, run the guarded integration suite once and require zero failures and zero skips. Stop for provider/network resolution if transport errors persist.
4. Separately approve the fresh production recovery point and migration-account setup; run guarded read-only preflight. Then separately approve Migration 010 naming production instance 10442833085657937003, schema gk_traders_paints, checksum above, and the maintenance window.
5. Separately approve first-owner provisioning; enter the password only in the local masked prompt, then verify login, permissions and logout.
6. Approve a selective GitHub push. Approve Render service setup/deployment and record its real HTTPS URL; configure Vercel from that origin and approved public origin, then separately approve its deployment.
7. Verify production HTTPS/CORS, genuine health/readiness, owner dashboard, public workflows/media, mobile layouts and database persistence before acceptance.

Production Migration 010 remains **NO-GO** until steps 1-5 pass. Public deployment remains **NO-GO** until all seven steps pass.

The isolated-index comparison against origin/main now records 321 current delta paths (217 additions, 104 modifications, no deletions) in docs/GITHUB_RELEASE_REMOTE_DELTA.csv. This comparison used a temporary index and did not change the real Git index. The 11 staged additions absent from the worktree are listed separately and remain held. Current expanded status is 590 entries (40 staged, 550 untracked); counts from the previously reported 335 describe a different snapshot/basis.

## Final gate update — 21 December 2026

Latest owner-reported isolated TiDB result: **32/32 passed**, 5/5 files, 0 failed, 0 skipped, 132.72 seconds. This closes the connectivity blocker. It was not rerun here. Fresh local checks in this pass: unit tests 250/250 (39 files); ESLint passed after removing one unused import from a preserved legacy file; production build passed; production dependency audit found 0 vulnerabilities; near-cutover backup and production-migration PowerShell self-tests passed without network access or credential prompts.

The 11 staged-only paths now remain present as untracked local files and are deliberately excluded from the candidate release. The branch `submission-release` is prepared at `origin/main` commit `0f65f133df4a8c24b83c231be53c5812b9595384`. The selective remote delta report contains 321 paths (217 additions, 104 modifications, no deletions). No commit, push, or deploy occurred.

A custom sanitized secret-pattern scan covered all 321 candidate paths and all reachable Git history. Nine heuristic matches map to runtime secret generation and test fixtures; review found no production credential literal. No secret value was written to output. `gitleaks` and `trufflehog` are not installed, so final push still requires an approved scanner or equivalent manual review of the exact final commit.

A fresh near-cutover backup was prepared but not created. Existing protected backup remains untouched. Production Migration 010 and owner provisioning remain unexecuted. No live account/grant change, production write, local MariaDB action, GitHub push, or deployment occurred.

## Hosting choices and launch approvals

Render Free is unsuitable for this business production service: Render says free web services are not for production, sleep after 15 idle minutes, and have ephemeral filesystems. Vercel Hobby is restricted to personal/non-commercial use. Netlify Free is a commercially permitted alternative for a static frontend within its current 300-credit monthly limit; it does not by itself replace this Express/TiDB backend, so a production-suitable backend host and persistent media/session design remain necessary. Sources: [Render Free limits](https://render.com/docs/free), [Vercel terms](https://vercel.com/legal/terms), [Netlify commercial-use and credit FAQ](https://www.netlify.com/solutions/web-applications/), [Netlify plans](https://www.netlify.com/pricing/).

### Remaining ordered manual approvals

1. Select an approved production host/plan for the Express backend, and choose Vercel paid or Netlify Free for the commercial frontend. Netlify Free frontend is the only verified zero-cost commercial option in this review; no full-stack zero-cost architecture is approved or verified.
2. At cutover, enter production admin credentials privately and create a new timestamped near-cutover backup using the prepared launcher; validate manifest, data files and recovery route. Keep the existing backup intact.
3. Separately approve creation of the restricted production Migration 010 account and exact schema/table grants; verify them through the guarded read-only preflight.
4. Separately approve production Migration 010 for instance `10442833085657937003`, schema `gk_traders_paints`, exact SHA-256 `636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285`, and the maintenance window.
5. Separately approve first-owner provisioning for `gk_owner` / `GK`; enter the password only in the CLI's private prompt, then verify login, authorization, session revocation, and logout.
6. Review and approve the exact 321-path source selection, complete an approved secret scan/manual diff review, then authorize the GitHub push.
7. Approve creation/configuration and deployment of Render and Vercel (or approved replacements); record actual HTTPS URLs and complete the public smoke/acceptance checklist.

**Decision remains NO-GO** for production DDL, owner provisioning, GitHub push, and public deployment until the corresponding approvals and cutover evidence above are complete.

## Git delta count correction — latest disposable-index comparison

A current isolated-index comparison against `origin/main` counted **322 changed paths: 218 additions, 104 modifications, 0 deletions**. The approval CSV `GITHUB_RELEASE_REMOTE_DELTA.csv` now records all 322 with per-path decisions: **316 candidate-manual-review** and **6 held for asset provenance/rights review**. The 11 preserved legacy files are excluded from this delta. No `backend/uploads/.gitkeep` path is in the delta. The earlier 321-path/217-addition figure is superseded. The report CSV itself is included as a candidate documentation path; no real index was replaced or committed.

## Secret scan refresh — latest candidate tree

A final custom regex pass covered all 322 candidate paths and every reachable Git history ref. It returned seven unique heuristic path/rule matches, all in test fixtures or runtime secret-generation code; sanitized review found no literal production credential. This pass prints only file path and rule category, not matched content. Gitleaks/TruffleHog remain unavailable. The 322-path manifest includes six assets pending provenance confirmation; 316 remain proposed for review. A clean third-party scan and human review of the 316-path diff remain release approvals.

## Trusted scanner and asset provenance update — 21 December 2026

The six assets have verified sources. Three Colour Carnival images are project-generated artwork documented in `docs/ARTWORK.md` (the 960-pixel file is the responsive derivative). The Visualizer examples are `living.jpg` = Living room, `lounge.jpg` = Sunlit lounge, and `studio.jpg` = Reading nook, with exact Unsplash source URLs in `docs/AI_ROOM_VISUALIZER_REPORT.md`. Unsplash's license permits commercial and non-commercial use without attribution; no redistribution as a standalone stock image/service is proposed. All six remain marked `await-owner-visual-approval`, not because licensing is unresolved. The local preview sheet is `docs/screenshots/release-assets-review/asset-contact-sheet.png` and is ignored by Git.

Gitleaks 8.30.1 was fetched from the official project release and the binary archive matched its published SHA-256. Redacted Gitleaks scans of the exact 322-path tree and all reachable history refs found five tree and three history `generic-api-key` matches. Manual review found only variable-name loops, test fixture request keys, a marker query, and a local-storage key; **zero confirmed secrets**. Details are in `GITHUB_RELEASE_FILE_REVIEW.md`. No actual customer records or protected backup/dump paths are in the candidate file list.

## Final approval packet status — 21 December 2026

Gitleaks 8.30.1's official Windows x64 release archive SHA-256 was verified before execution. The redacted exact-tree scan (322 candidate paths) found five generic-api-key pattern matches, and the all-reachable-history scan found three. All eight were reviewed and classified as test fixtures, environment-name loops, a schema-marker query, or a local-storage key. No confirmed secret was found. Path review found no protected dump/backup, customer-data, private key, log, or non-example environment file in the candidate set. All candidate files exist. Full test evidence remains 32/32 isolated TiDB (owner-provided latest), 250/250 unit, ESLint/build passed, and zero production dependency vulnerabilities.

All six held images now have documented provenance and usage. They are marked `await-owner-visual-approval` in the release CSV, so they will not be committed until the owner approves them. The release branch pointer is `submission-release` at the reviewed remote base; no release commit exists yet. The candidate manifest is the exact proposed commit file set, not an instruction to stage or push.

No zero-cost plan reviewed is a production-ready drop-in for the current full-stack architecture. Vercel Hobby is non-commercial; Render Free is explicitly not for production. Netlify Free permits commercial use within its monthly credits and is suitable for a static frontend, but the existing Express backend still needs a commercially permitted production host. With additional costs disallowed, deployment is **NO-GO** until an existing suitable backend host or no-cost service is approved and validated.

## Cutover and release authorization checkpoint — 21 December 2026

### Verified release candidate

- Owner visual approval: six reviewed assets. Room photographs remain in the dedicated Visualizer.
- Candidate tree: 322 paths total, including 316 non-image paths; 218 additions and 104 modifications against `origin/main`, with zero deletions.
- Preserved but excluded: 11 legacy paths, all retained locally.
- Previously reported database/recovery: TiDB integration 32/32 with 0 skipped; recovery verifier 61/61; production read-only inventory 44 tables matched, zero discrepancies. These were not rerun for documentation-only release inventory changes.
- Remaining validation: rescan the exact final candidate tree and reachable history with verified Gitleaks 8.30.1 after the CSV approval update; then prepare/verify a local release commit. No push/deploy is included.

### Production cutover sequence (approval required at each external/state-changing gate)

1. Resolve commercial hosting under the $0 ceiling. Render Free is unsuitable for production, and Vercel Hobby excludes commercial use. No service has been created.
2. Confirm domain/origin and production environment variable values privately in provider dashboards. Keep Git auto-deploy disabled.
3. Approve the exact local release commit, then separately approve pushing it to the existing private GitHub repository.
4. Near cutover, run `Set-Location 'D:\G K paints'; .\backend\scripts\create-tidb-production-admin-backup.ps1`; authenticate privately. Confirm a new backup manifest and hashes before proceeding. Preserve all old backups.
5. Separately approve the production-scoped migration account and exact schema/table grants in `docs/PRODUCTION_MIGRATION_010_RUNBOOK.md`; use a private credential prompt and no global privileges.
6. Review production Migration 010 target identity/checksum/preflight; provide separate explicit approval before production DDL. Do not run if any guard, backup, account scope, or verification fails.
7. Run the read-only post-migration verifier and confirm all original records, expected tables, marker/checksum, constraints and no orphan rows. Stop on any discrepancy; follow documented recovery without automatic DDL retry.
8. Separately approve first-owner provisioning (`GK`, `gk_owner`) through the local masked-password CLI. Preserve existing admins; never put the password in chat or Git.
9. Separately approve Render/Vercel service creation/deployment. Configure HTTPS/CORS, health/readiness, durable media, owner access and SEO only after real URLs are known.
10. Complete supervised public acceptance and only then enable any automated Git deployment.

### Approval checkpoint

Prepared for approval: local release commit and its exact 322-path contents. Not authorized: GitHub push, production account/grant creation, production Migration 010, first-owner creation, paid-plan selection, or any public deployment. Estimated maintenance time remains dependent on provider/database execution timing; use a planned maintenance window covering backup, migration, read-only verification and rollback decision, and never promise a fixed outage until a measured production-like rehearsal supports it.

### Final tree scan and commit checkpoint

After image approval was recorded, a verified Gitleaks 8.30.1 redacted scan of the exact 322-file candidate reported five reviewed tree matches and three reviewed reachable-history matches; all were known non-credential `generic-api-key` detections. No real credential/customer data was found. The candidate contains 322 paths (316 non-image paths and six approved images), with no deletions. The local commit preparation command was rejected by the automatic execution policy before changing the branch/index; `submission-release` still equals `origin/main` at `0f65f133df4a8c24b83c231be53c5812b9595384`. No push or deployment occurred.

### Zero-cost alternatives considered

OCI Always Free compute may host the unchanged Node backend but is self-managed and can reclaim idle instances. Cloudflare Workers can run Express and document MySQL drivers, but this app needs a runtime adapter and durable media treatment; its free limits include 10 ms CPU and 100,000 daily requests. Cloud Run has a usage-based free allowance, not a strict no-charge cap. None was provisioned. Under a strict $0 and production-reliability requirement, keep launch at NO-GO pending owner selection; OCI is the closest unchanged-code candidate but needs acceptance of reclaim and operations risks.
