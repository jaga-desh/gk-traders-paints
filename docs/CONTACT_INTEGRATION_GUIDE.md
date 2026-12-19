# Phase 11 Contact integration guide

The public `/contact` route works without a database. It shows the shared ContactScene with a static fallback, verified business actions, an enquiry form, location section and FAQ. The page uses the Colour Carnival system and shared business settings context. It does not create a customer record in browser storage.

## Enquiry workflow

Choose one of ten enquiry types, enter a name, preferred reply channel and message, and review any optional product, colour, calculator or offer context. Phone or email is required according to the selected reply channel. Extra project fields appear for relevant enquiry types. Painter service enquiries are questions; `/booking` is still a development route and no appointment is confirmed.

The browser checks required fields, number formats, HEX values and numeric estimates. The API independently validates a strict, 32 KB limited JSON body. Invalid fields receive HTTP 400. The first invalid browser field receives focus and the draft remains intact. The form preserves data after a failed request. It sends only when the customer presses submit. A unique request key protects an uncertain manual retry from duplicate persistence; editing the draft creates a new key. The submit control disables while a request is outstanding.

`POST /api/enquiries` returns a reference only after its insert succeeds. Matching retries return the stored reference. A reused key with different content returns 409. The public route has an additional five requests per 15 minutes limit and a hidden honeypot field. Liveness retains its separate limit. No public list endpoint exists. Customer details are omitted from the confirmation and controlled errors. The server logs error codes, not submitted message contents.

Migration `006_enquiries.sql` adds a unique reference, idempotency fields, preferred channel, enquiry type, optional context JSON and offer link to the existing enquiries table. It preserves existing rows and statuses. Product and offer IDs must resolve to published records. The server replaces displayed product and offer details with current database values before storing context. Calculator amounts remain customer assumptions. No price or discount is promised.

## Existing handoffs

- Product pages pass a bounded product ID, name, brand, category and selected options in the Contact link. The ID is checked against published product records at submission.
- The Colour Gallery passes a selected digital HEX and any verified shade code. Physical paint may differ from the preview.
- The calculator writes an indicative estimate to session storage immediately before navigating to `/contact?estimate=1`. The URL contains no project details or customer data. The Contact page can show and remove the summary. If session storage is unavailable, the calculator keeps the customer on the estimate and asks them to copy or export it.
- Published offers pass a public offer reference. The backend checks publication and current status; expired offers are marked as expired in a successful confirmation. Coupon and offer details are verified against current records before storage.

The Contact form does not send email or WhatsApp automatically. The WhatsApp action opens an encoded, customer-reviewed draft only if a verified public number exists. `tel:` and `mailto:` links open customer-controlled applications; they do not count as submitted enquiries.

## Outages and privacy

When the database is unavailable, the page and form remain available, but submission returns a controlled 503 and no success state. The customer can retry manually or use a configured phone, WhatsApp or email action. The browser does not keep a hidden queue of personal information. Privacy text beside submit links to `/privacy`. No marketing consent is implied.

See [Business Settings Guide](BUSINESS_SETTINGS_GUIDE.md), [API Documentation](API_DOCUMENTATION.md), [Phase 11 report](PHASE_11_REPORT.md) and the [screenshots](screenshots/phase-11/).
