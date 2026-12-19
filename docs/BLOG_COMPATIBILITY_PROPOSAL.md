# Legacy homepage blog query proposal

**Proposal only · 19 December 2026**

The optional homepage feed in `backend/src/models/store.js` reads `blog_posts.status='published'`. The live legacy table has `is_published` instead of `status`. Its existing runtime SELECT grant is sufficient, and Migration 008 did not change the blog table. The public API currently returns the intended `unavailable` fallback for this failed optional query.

Under a separate application-change approval, replace only the publication predicate with the verified boolean `is_published=1`, retaining `published_at<=UTC_TIMESTAMP()`, descending published date and ID ordering, and the three-row limit. Verify live column type and null semantics before changing code. Test published, unpublished, future-dated and empty cases against an isolated copy of the legacy schema, then run the blog API, homepage browser checks and full regression. Keep the fallback for genuine database outages. No live schema or client row change is proposed.

Affected query found: `backend/src/models/store.js` `homeblog`, consumed through `/api/homepage/blog` and the homepage feed. The static schema files describe a newer `status` column, while the live legacy schema uses `is_published`; search found no other backend blog SQL. Admin blog management is not implemented and the `/api/blog` endpoints are explicit pending responses. The regression should assert the exact published rows and cutoff, exclude false/null publication flags and future timestamps, order deterministically by date then ID, cap at three, and preserve the unavailable fallback on database failure.

**Separate approval requested:** approve the isolated-tested, application-only predicate correction described above. Do not change the live schema or records.
