# Final quality assurance checklist

Review date: 20 December 2026. Results are from the local workspace.

## Automated checks

- [x] Unit tests: 167 passed.
- [x] Playwright: 148 passed in the full-suite rerun.
- [x] Database integration tests: 18 passed.
- [ ] Owner integration tests: 11 skipped because the guarded disposable clone at 127.0.0.1:43322 is unavailable. Run only when that exact isolated prerequisite exists.
- [x] ESLint with zero warnings.
- [x] Production build with no large chunk warning.
- [x] Production smoke: API health/readiness 200 and browser errors 0.
- [x] npm audit at high severity threshold: zero vulnerabilities.

## Responsive and public features

- [x] Home screenshots and overflow measurements at 320, 360, 390, 430, 768, 1024, 1440 and 1920 px.
- [x] Home, product, calculator, Visualizer and admin login evidence captured.
- [x] Reduced-motion, WebGL fallback, local AI detection, catalogue, offers, contact, booking, calculator, colour, WhatsApp and admin fixture workflows are represented in Playwright coverage.
- [x] Screenshot runner observed no horizontal overflow or page errors at the eight homepage widths.
- [x] Product and stock empty states do not invent records.

## Security and data

- [x] Read-only local health/readiness checks.
- [x] Role and permission checks are represented in backend and browser tests.
- [x] Critical SQL paths use bound values; dynamic identifiers are selected from allow-lists.
- [x] Uploads apply size, media type, image decode and pixel limits.
- [x] Rate limiting, CORS origin checks, Helmet and no-store defaults are present.
- [x] Dependency audit passed.
- [x] No live database records, schema, accounts or grants changed in this review.
- [ ] Owner scenarios could not run without the isolated clone.

## Deployment blockers

- [ ] Confirm owner/admin live sign-in under supervision.
- [ ] Rehearse and separately approve Migration 010 if durable booking/loyalty persistence is required.
- [ ] Supply approved product and inventory data.
- [ ] Configure canonical host, robots.txt and sitemap for the selected domain.
- [ ] Configure production secrets, HTTPS, durable media and recovery monitoring.
- [ ] Perform host-specific smoke after separate deployment approval.

See docs/PRODUCTION_READINESS_REPORT.md and docs/SECURITY_AUDIT_REPORT.md.

## Release-blocker continuation — fresh results

- [x] Unit tests: 167 passed, 0 failed.
- [x] Playwright: 150 passed, 0 failed, including route SEO checks.
- [x] Database integration: 18 passed, 11 skipped by the guarded owner-test profile; skipped tests were not counted as passed.
- [ ] Owner integration suite: still blocked by unavailable loopback clone on port 43322.
- [x] ESLint: passed, zero warnings.
- [x] Production build: passed without a large-chunk warning.
- [x] Production smoke: API liveness/readiness 200, zero browser page errors.
- [x] `npm audit --audit-level=high`: zero reported vulnerabilities.
- [x] Fresh local acceptance captures: home, products, catalogue, visualizer and admin login; no errors or overflow in captured widths.
- [x] SEO assets verified: robots excludes private routes; sitemap, canonical and structured data correctly omitted while public domain is unapproved.
- [ ] Owner password authentication, dashboard review and password/session expiration require supervised owner operation.
- [ ] Migration 010 isolated rehearsal remains pending separate clone/instance approval.
- [ ] Published product content requires owner approval; no products were created or published.
