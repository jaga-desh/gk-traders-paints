# Private GitHub release source review — 20 December 2026

## Repository state

The configured private `origin/main` was fetched read-only at `0f65f13` (19 December 2026, deployment-preparation commit). Local `main` has no `HEAD` commit, while its index contains pre-existing staged entries and many files remain untracked. No reset, merge, local commit or push was performed.

A disposable alternate Git index was populated from `origin/main` and the current working files, then removed. This produced a reliable proposed-delta inventory without changing the actual index: **262 changed paths: 160 additions, 102 modifications, zero deletions**, with 14,280 inserted and 524 removed lines. It does not include ignored local screenshots or credentials. The largest changed groups are frontend source (71 paths), backend scripts (45), backend source (20) and browser tests (17). This is a broad release, not a narrow hotfix.

## Automated hygiene checks

- 532 candidate tracked/untracked paths were enumerated. No environment file other than `.env.example` and `frontend/.env.example` was a candidate; their secret fields are blank.
- Text content scanning found zero private-key blocks, password-bearing MySQL/TiDB URLs, populated common secret assignments or common GitHub/OpenAI token patterns. This pattern scan cannot prove the absence of every possible secret.
- Ignore rules exclude `.env*` except examples, DPAPI profiles, certificate/private-key formats, database dumps, backup files, ZIPs, uploads, screenshots and custom test output.
- The candidate file size review found the largest entries are the required local AI model shards (two 4 MiB files). No database dump, customer export or credential profile appeared among candidates.
- The AI Room Visualizer report identifies the three bundled sample photos as Unsplash-licensed and links each source. The local DeepLab model directory includes its Apache 2.0 license and source notice; all four graph/weight SHA-256 values matched its README. This verifies local attribution and file integrity, not every third-party asset license in the project.
- The comparison contains no file deletions. Git reported whitespace findings in older Markdown hard-break lines and one whitespace-only line. ESLint, source syntax and production build passed.

## Release preparation still required

Before a commit, review the 262-path delta by functional area, validate the required AI model and image licenses, confirm all documentation intended for release, and check the final staged tree again for secrets and artifacts. Because local `main` has no commit and the actual index has prior staged entries, do not blindly stage or commit it. Preserve the working files and current index until a reviewed Git alignment/commit procedure is chosen. Show the final commit summary to the owner and obtain approval before pushing.

Render and Vercel automatic Git deployments remain disabled. The read-only fetch did not publish or deploy anything.

## Final release review update — 20 December 2026

The current worktree still contains a broad staged/untracked change set; no commit or push was created. Fresh tests passed 234 unit, 151 Playwright and 32 isolated TiDB integration cases. ESLint/build passed and production dependency audit found zero vulnerabilities. The database verifiers and wrappers added in this continuation are `backend/scripts/verify-migration010-rehearsal.js`, its masked PowerShell launcher, and a read-only backup-drift comparator plus protected-profile launcher. Evidence contains table names, counts and comparison booleans only, no record values or credentials. Perform a fresh secret-content review and selective staging before any commit. Do not use `git add -A`; no GitHub push has occurred.

## Final source and hosting preparation — 21 December 2026

The local release tree contains 330 changed paths (40 staged, 290 untracked). A broad pattern scan of 548 candidate source files found no common private-key blocks, password-bearing database URLs or common access-token patterns; it is not a complete manual content approval. `git diff --check` and `git diff --cached --check` returned no whitespace errors. Do not stage or push the broad tree without selective review and a final secret scan of the proposed commit. `render.yaml` still specifies Node 24, TiDB TLS, a health endpoint, private environment variables and disabled automatic deployment. `frontend/vercel.json` still defines Vite output, SPA routing, security headers and disabled Git deployment. Actual Render/Vercel origins and production secrets are absent; no hosting service was created here.

## Latest release-tree scan - 21 December 2026

The worktree now has 335 changed paths (40 previously staged, 295 untracked), including the new production migration guard, launcher and runbook. A final repository-candidate scan inspected 586 paths; 575 files existed. No credential file, SQL dump, archive, private key or customer export was eligible for release. Three content-pattern hits were inspected without printing values and were variable assignments in isolated setup/test code, not embedded credentials. This scan is a release hygiene check, not a complete manual approval of every source change. No commit or push was made. Selective staging, proposed-commit diff review and an exact staged-tree secret scan are still required before requesting push approval.
