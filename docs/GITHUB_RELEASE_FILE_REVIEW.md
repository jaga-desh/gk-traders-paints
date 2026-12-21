# GitHub release file review

Review date: 21 December 2026. No files were staged, unstaged, committed, pushed, removed, or deployed as part of this review.

## Inventory and release recommendation

The live workspace reports **590 paths including current inventories and final report**: 40 staged and 550 untracked (the initial user-supplied count of 335 does not match the workspace). Eleven staged additions are missing from the worktree. Their staged object IDs must be reviewed and reconciled deliberately before a release commit. This review does not replace the index or worktree.

[`GITHUB_RELEASE_FILE_REVIEW.csv`](GITHUB_RELEASE_FILE_REVIEW.csv) records each path, Git status, worktree presence, category, and recommendation. The list is a candidate inventory, not blanket approval to commit every path. Recommended release content is limited to application source, verified migrations, tests, required runtime/build configuration, and current operator/user documentation. Exclude local credentials, customer data, backups, logs, generated test/build output, screenshots unless explicitly selected as public product assets, and unrelated historical artifacts. Six binary assets need a use/licence check. Eleven index/worktree mismatches remain held.

## Secret and ignore review

- Existing `.gitignore` excludes real `.env` files, DPAPI profiles, key/certificate material, dumps/backups, ZIPs, uploads, screenshots, local build/test output and hosting-local directories. Blank `.env.example` files are tracked candidates and contain no values in the credential fields checked.
- No tracked live environment file or backup/credential artifact path was found in the candidate inventory.
- A local text-pattern scan of the current worktree and staged blobs checked private-key headers, common cloud/GitHub/Slack token prefixes, credential-bearing URLs and populated assignments to the common production secret variable names. The single heuristic hit is `backend/scripts/init-env.js`; it constructs a new JWT secret at runtime with `randomBytes` and contains no literal credential. This is pattern-based scanning, not a third-party scanner or a full human review of every diff.
- `gitleaks` and `trufflehog` are not installed locally. No scanner was downloaded or run.
- Since the local `main` branch has no `HEAD`, the current index cannot safely serve as the release base. `origin/main` exists at `0f65f133df4a8c24b83c231be53c5812b9595384`; compare/review against that commit using a separate release branch or disposable index before preparing a commit. Do not use `git add -A` against the current index.

## Service configuration review

`render.yaml` now uses the repository root because the backend workspace imports `shared/` and uses migrations outside `backend/`. Its build/start commands target the backend npm workspace. The config leaves Git auto-deploy disabled. `frontend/vercel.json` also disables Git auto-deploy and provides SPA routing; the Vercel project must enable inclusion of source files outside `frontend/` for the shared package.

Free-plan gate: Render says its Free web services are not intended for production, sleep after 15 idle minutes, and have ephemeral filesystems. Vercel Hobby terms allow personal or non-commercial use only. This is a commercial business website. Select a commercially permitted Vercel plan and production-suitable Render plan (or approved alternatives) before release; no plan or cost was authorized or changed. [Render Free](https://render.com/docs/free), [Vercel terms](https://vercel.com/legal/terms), [Vercel monorepo source setting](https://vercel.com/docs/monorepos/monorepo-faq).

## Approval gates

1. Reconcile the 11 staged additions missing from the worktree and establish a real release base/branch.
2. Review the recommended release candidate list in the CSV and every staged diff.
3. Run a full secret scan on the exact proposed tree/commit (including current Git history) and manually review source/config changes.
4. Approve and configure hosting plans, real HTTPS origins, database account secrets, and production account/migration operations.
5. Present the commit summary and exact file list for approval before push. No push or deployment is authorized here.

A separate temporary Git index based on origin/main generated GITHUB_RELEASE_REMOTE_DELTA.csv: 321 candidate paths (217 additions and 104 modifications, no deletions) relative to remote commit 0f65f133df4a8c24b83c231be53c5812b9595384. The 11 staged additions missing from the worktree are listed separately in GITHUB_RELEASE_FILE_REVIEW.csv. No real Git index or branch was changed.

## Superseding reconciliation — 21 December 2026

The eleven prior staged-only paths were restored into the worktree, then removed from the index with `git update-index --force-remove`; all 11 files remain present and untracked. Their CSV decisions are `exclude-preserved-legacy`. The 321-path delta report (217 additions, 104 modifications, no deletions) remains the selective release candidate; the 11 preserved legacy paths are excluded. The local `submission-release` branch exists at `origin/main` commit `0f65f133df4a8c24b83c231be53c5812b9595384`. No release commit or push was made.

A custom regex scan of candidate paths and all reachable history yielded nine heuristic hits in runtime secret generation and tests. After sanitized review these were classified as non-credential runtime/test patterns; no production credential literal was found. This scanner is not a replacement for a full approved secret-scanning product and human review. The 32/32, 0-skip TiDB integration result is the latest owner-reported result (5/5 files, 132.72s); it was not rerun in this pass.

## Latest selective delta correction

Current disposable-index comparison: 322 paths (218 additions, 104 modifications, zero deletions), recorded in `GITHUB_RELEASE_REMOTE_DELTA.csv`. The CSV flags 316 paths for final human diff review and holds six raster assets for provenance/rights confirmation. The 11 restored legacy files are preserved but omitted. The delta CSV is documentation and itself appears in the candidate list. No source release commit has been made.

Final custom regex scan of the 322-path candidate delta and all reachable history produced seven unique heuristic matches, all in test fixtures or runtime secret generation. Sanitized review found no production credential literal. Gitleaks and TruffleHog were unavailable. This does not remove the requirement for final human diff review and an approved scanner before push.

## Held asset source and approval sheet — 21 December 2026

A local six-image contact sheet is at `docs/screenshots/release-assets-review/asset-contact-sheet.png` (ignored by Git and not a release file). The originals are unmodified.

| File | Role and use | Source / provenance | Rights / release status |
|---|---|---|---|
| `frontend/public/images/categories.webp` | Eight-category sprite used by the homepage, category navigation/cards and About page. | Original generated artwork; documented prompt and provenance in `docs/ARTWORK.md`. | No third-party photo/brand asset. Owner visual approval requested. |
| `frontend/public/images/colour-carnival.webp` | Main Colour Carnival paint-can hero, procedural-scene fallback and social share art. | Original generated artwork; prompt in `docs/ARTWORK.md`. | No third-party photo asset. The can carries the business name as an illustration; owner visual/brand approval requested. |
| `frontend/public/images/colour-carnival-960.webp` | Responsive 960-pixel rendition of the same hero artwork. | Optimized derivative of the generated hero, recorded in `docs/PERFORMANCE_OPTIMIZATION_REPORT.md`. | Same provenance as the hero. Owner visual approval requested. |
| `frontend/public/images/visualizer/living.jpg` | “Living room” example inside the dedicated Room Visualizer; also used as a Colour Studio test fixture. | [Unsplash photo 1616486338812](https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1280&h=840&fit=crop&q=86&fm=jpg). | Unsplash permits commercial and non-commercial use; attribution is appreciated but not required. Owner visual approval requested. |
| `frontend/public/images/visualizer/lounge.jpg` | “Sunlit lounge” example inside the dedicated Room Visualizer and browser/performance tests. | [Unsplash photo 1600210492486](https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1280&h=840&fit=crop&q=86&fm=jpg). | Same Unsplash license terms. Owner visual approval requested. |
| `frontend/public/images/visualizer/studio.jpg` | “Reading nook” example inside the dedicated Room Visualizer. | [Unsplash photo 1586023492125](https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1280&h=840&fit=crop&q=86&fm=jpg). | Same Unsplash license terms. Owner visual approval requested. |

The three room images are only exposed as Visualizer examples; no room/furniture image is added to the homepage. Unsplash's current license allows commercial use without permission or attribution, with restrictions against selling unmodified images or compiling them into a competing image service: [official Unsplash license](https://unsplash.com/license). The only remaining asset gate is owner approval of the visible artwork/photos for this business site. The release delta marks these six rows `await-owner-visual-approval`.

### Verified local SHA-256

| File | SHA-256 |
|---|---|
| `categories.webp` | `63e434e63af17212792a5209a4c1478ab1dfbcd731c0910af5634f17313eb3f8` |
| `colour-carnival-960.webp` | `e6d40b7e5bc51cec91e98fc2cbc6a38cb47620ea6616b62326e5737cee6c40ef` |
| `colour-carnival.webp` | `ab784fbbf36368d9b36ce977aa7081843545129b43494c7229767b7bd5ca5aff` |
| `living.jpg` | `7647a78ebbb8cbcf17b41a228ed02329cae61772bfa2d7a6adb93c2c10498a82` |
| `lounge.jpg` | `c648376310bb3dccc1570d097e06c9cd0550259e15ef6d231e22685099375f7c` |
| `studio.jpg` | `d61327afe7b305c7d36722e7181e6e13fbeefeaf0d9364cfc864da2db64de057` |

## Trusted secret scanner results

Gitleaks 8.30.1 was downloaded from the official `gitleaks/gitleaks` GitHub release and checked against that release's checksum file; the Windows x64 ZIP SHA-256 matched `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e`. Its redacted tree scan covered the 322-path release candidate, and its history scan covered all reachable refs. It reported five tree findings and three history findings, all rule `generic-api-key`:

- Tree: `backend/scripts/setup-tidb-test-after-diagnostic.ps1:43`, `backend/scripts/start-isolated-tidb-rehearsal.ps1:39` (variable-name cleanup loops, no credential literal); `backend/tests/feature-management.test.js:7,13` and `backend/tests/enquiries.test.js:9` (synthetic request-key test fixtures).
- History: `backend/tests/enquiries.test.js:9` (same fixture), `backend/scripts/verify-live-clone-integrity.js:35` (migration-marker SQL), and `frontend/src/pages/Offers/offerUtils.js:43` (local-storage key).

The matches were reviewed without printing matched values; no actual credential or customer record was found. Scanner reports remain in the system temporary directory, not the workspace. No passwords, token values, report secrets or customer records were added to Git.

This Gitleaks 8.30.1 run supersedes the earlier note that Gitleaks was unavailable. The binary ran from the system temporary directory and was not added to project dependencies or the release tree.

## Final owner release approval — 21 December 2026

The owner approved all six reviewed raster assets for release. Their exact source/use/provenance and SHA-256 values are listed above; the three room photos remain confined to the Room Visualizer. The six asset rows now appear as `approved-owner-asset` in both release inventories. The remote delta contains 322 paths total (316 non-image paths and six approved images), with no deletions. The 11 preserved legacy paths remain outside the candidate.

The candidate-path check covers all 316 non-image paths and six approved images: paths are present, no database dump/backup/log/private environment file or screenshot artifact is included, and `git diff --check` is clean. Application, migration, hosting configuration, and operator documentation remain in the exact candidate tree. This is a release content/security review; it does not authorize production database changes, owner creation, push, or deployment.

A redacted Gitleaks 8.30.1 scan is required after the approval-status manifest update. Results for the exact finalized candidate and reachable history are recorded in the final release addendum after that scan. The six approved images were not edited.

## Zero-cost hosting review

No verified $0 backend option is a safe drop-in for this Express/TiDB production architecture. Render explicitly says not to use its Free web services for production; services sleep after 15 idle minutes, and their filesystem is ephemeral, which conflicts with dependable API availability and local media persistence. Vercel Hobby terms limit use to personal or non-commercial projects, so it is not suitable for this business website. The existing Render/Vercel choices therefore need commercially permitted production plans, which are blocked by the no-additional-cost requirement.

Cloudflare Workers Free is a possible redesign candidate, not a drop-in: it supports MySQL through TCP drivers such as `mysql2`, but has a 10 ms CPU limit and 100,000 requests/day; this application uses Express and local upload paths, so moving it requires runtime/API adaptation and durable media design, then a full compatibility/security test. Cloudflare's docs describe the connection model and limits: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [SQL database connections](https://developers.cloudflare.com/workers/databases/connecting-to-databases/). This does not change the selected architecture or establish suitability. No hosting account or service was created.

**Decision:** keep GitHub + TiDB Cloud + Render + Vercel as preferred. Production deployment is **NO-GO under the current $0 constraint** until a commercially permitted backend/frontend plan or an approved compatible architecture is selected. No paid plan is recommended without owner approval.

## Final-tree rescan result — 21 December 2026

After the owner-approval status update, the exact 322-path candidate was copied to a temporary scan tree and scanned with checksum-verified Gitleaks 8.30.1 using redaction. Result: five tree matches and three reachable-history matches. All eight matched `generic-api-key` and were individually reviewed as the previously identified non-secret strings (two environment-cleanup loops, synthetic request-key fixtures, migration-marker SQL, and a local-storage key); no credential value was revealed or found. The scan reports and candidate copy remain outside the repository. Candidate files are present; only `.env.example` templates matched the environment-name path check; no actual secret-bearing `.env`, dump, backup, log, screenshot, upload, dependency, or build-output path is in the candidate. `git diff --check` returned clean (Git emitted only line-ending normalization warnings).

A local release-commit construction command was rejected by the automatic execution policy before it changed the branch or index. The `submission-release` branch still points to `origin/main` (`0f65f133df4a8c24b83c231be53c5812b9595384`); the worktree's existing 29 staged paths remain untouched. No release commit, push, production migration, account change, or deployment occurred. The 322-path candidate and exact path inventory are ready for the next release authorization step.

### Additional zero-cost backend candidates checked

| Candidate | Fit for this codebase | Cost and commercial caveat | Decision |
|---|---|---|---|
| Oracle Cloud Infrastructure Always Free Compute VM | Can run the current Node/Express process and keep uploads on attached VM storage; self-managed OS, TLS proxy, patching, monitoring, backups and incident response. | Oracle documents Always Free VM resources for the life of an account and does not label them hobby-only on the cited resource page. Idle instances can be reclaimed; free-shape availability depends on home region/capacity. Verify the current account/service agreement before business use. | Closest zero-cost no-code-architecture alternative, but not a dependable production recommendation without owner acceptance of reclaim risk and operations burden. [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) |
| Cloudflare Workers Free | Official tutorial supports Express with `nodejs_compat`; MySQL drivers including `mysql2` are documented. Porting the entry point/runtime and replacing local uploads with external durable storage are required. | $0 plan currently lists 100,000 requests/day and 10 ms CPU/request. No hobby-only restriction is stated on its pricing page; review applicable account/service terms. | Technically possible, but a compatibility project, not a drop-in. [Express on Workers](https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [MySQL driver support](https://developers.cloudflare.com/workers/databases/connecting-to-databases/). |
| Google Cloud Run | Runs the existing containerized Node backend. | Free usage is an allowance, not a hard $0 cap: usage beyond free limits, networking, builds and artifact storage can be billed. Google’s docs say total bill is charged after free-tier application. | Not acceptable under a strict no-cost requirement unless billing is safely capped and charges are separately approved. [Cloud Run pricing](https://cloud.google.com/run/pricing). |

No alternative is being selected or provisioned. Preferred Render/Vercel configuration remains unchanged; its free tiers are not suitable for this commercial production launch. OCI is the most direct zero-cost candidate if the owner accepts its reliability and operations trade-offs; otherwise the release remains blocked by the no-additional-cost requirement.
