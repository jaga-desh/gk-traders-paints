# Username authentication test report

**Test scope:** username/password login and first-owner implementation on 19 December 2026.

## Results

| Suite | Executed | Passed | Failed | Skipped | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Unit | 123 | 123 | 0 | 0 | Passed |
| Isolated database integration | 18 | 18 | 0 | 0 | Passed |
| Playwright | 120 | 120 | 0 | 0 | Passed after username UI and responsive capture updates |
| ESLint | — | — | 0 | — | Passed after source fixes |
| Production build | — | — | 0 | — | Passed |
| Production smoke | — | — | 0 | — | Passed; API 200/200 and zero browser errors |
| Production dependency audit | — | — | 0 | — | Passed; 0 vulnerabilities |

The executed automated test total is **261 passed, 0 failed, 0 skipped** across the unit, browser and isolated database suites.

The 18 isolated database tests are the seven existing integration tests and eleven first-owner, username, admin setup and persistence tests. They ran against the restored disposable clone and restricted app account, not the original client database. Test fixtures were removed through clone-only cleanup after verification.

## Covered behavior

- Required username validation and server normalization.
- Username login and case-insensitive matching.
- Invalid and unknown identifier handling and incorrect password rejection.
- Unique username and duplicate contact email rejection.
- Concurrent first-owner attempts yield one owner.
- Owner role assignment, bcrypt hashing, audit row, persistence and repeat rejection.
- Existing admin record preservation and explicit username assignment rehearsal.
- Staff role authorization, logout revocation and session checks.
- Database readiness, data-backed category/brand/catalogue responses, enquiry persistence and transaction rollback.
- Migration 009 exact checksum, repeat execution, schema compatibility and existing account-row preservation.

The responsive login, dashboard, staff-list and staff-editor screenshots are captured by `tests/e2e/phase13.spec.js` at widths 320, 360, 390, 430, 768, 1024, 1440 and 1920 pixels under `docs/screenshots/phase-13/`.

## Known limits

The original database was not migrated and no usernames were assigned to original accounts. Live username authentication, live owner creation, live admin writes and public deployment remain separate approval gates. Historical migration tracking before 009 remains unknown on the clone. The earlier diagnostic emitted the disposable migration account's authentication hash in command output; it is not repeated here, and the grant verifier now reports only sanitized scope booleans. No original credential was displayed or modified.

## Fresh execution update — 19 December 2026

| Check | Fresh result |
| --- | --- |
| Unit suite | 123 passed, 0 failed |
| Playwright final full rerun | 120 passed, 0 failed |
| Playwright initial full run | 119 passed, 1 focus assertion failed; independent test and complete rerun passed |
| ESLint | Passed |
| Production build | Passed |
| Production smoke | Passed; liveness/readiness HTTP 200, browser errors 0 |
| `npm audit --omit=dev` | Passed; 0 vulnerabilities |
| Isolated DB integration | Not executed in this run (0 executed); clone on 43320 is retired/offline after a clone-only diagnostic disclosure |

Do not add the historical 18/18 database result to this fresh run. No tests were deliberately skipped in the unit or final Playwright runs. The 009 rehearsal against a fresh current-008 clone and the current persistence integration suite remain pending. API-only current read-only health and readiness both returned HTTP 200.
