# Final Submission Checklist

## Deliverables

- [x] Existing project workspace preserved; no project recreation or Git reset.
- [x] Project overview, architecture and current limitations documented.
- [x] User, admin and deployment manuals included.
- [x] Demonstration script and test report included.
- [x] Responsive screenshots selected and copied to `SUBMISSION/screenshots/`.
- [x] Source ZIP excludes root `.env`, node_modules, build output, uploads, test-results, Git data and database backups.
- [x] Safe `.env.example` files and SQL schema/migrations included in source package.
- [x] No database backups, customer records, passwords or authentication tokens are included.

## Fresh verification

- [x] 126/126 unit tests passed.
- [x] 122/122 Playwright tests passed.
- [x] 18/18 isolated database integration tests passed; zero skipped in the final run.
- [x] ESLint passed.
- [x] Production frontend build passed.
- [x] Production smoke passed with liveness/readiness HTTP 200 and zero browser errors.
- [x] Production dependency audit reported zero vulnerabilities.
- [x] Original MariaDB readiness verified HTTP 200 after Migration 009.

## Operator and release gates

- [x] Confirm `gk_admin` and `gk_owner` together.
- [x] Assign `gk_admin` to the existing admin without changing its password hash or role; record the audit event.
- [ ] Enter the first-owner password through the local masked CLI; never through chat.
- [ ] Supervise a successful owner/admin username login and dashboard check.
- [ ] Configure external hosting/domain/TLS and deploy only after staging and owner verification.

The remaining unchecked items are genuine local password and deployment handoffs, not automated-test failures. See [the final report](FINAL_PROJECT_REPORT.md) and [test report](FINAL_TEST_REPORT.md).


## Cloud verification

- [x] TiDB schema, TLS, restricted table permissions and rollback verified.
- [x] Twelve isolated TiDB checks passed, including media and authentication.
- [ ] Complete Render and Vercel sign-in. Check public URLs, CORS, HTTPS, assets, refreshes and dashboard access.
