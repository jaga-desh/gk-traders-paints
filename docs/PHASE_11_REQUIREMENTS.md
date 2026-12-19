# G.K TRADERS PAINTS

# APPROVED — PHASE 11 PREMIUM CONTACT PAGE, GOOGLE MAPS AND WHATSAPP INTEGRATION

## 1. EXISTING PROJECT WORKSPACE

Continue development directly in:

D:\G K paints

Use the currently opened VS Code workspace.

Do not create another project, duplicate folder or separate application.

Preserve all completed development from Phases 1–10.

## 2. CURRENT VERIFIED BASELINE

Latest reported verification:

- Phases 1–10 completed locally.
- 89/89 unit tests passed.
- 94/94 Playwright tests passed.
- 183/183 total automated tests passed.
- ESLint passed.
- Production build passed.
- Production smoke passed.
- All eight responsive widths verified.
- API liveness HTTP 200 in previous verification.
- Database readiness HTTP 503.
- Database migrations 002–005 remain pending according to previous reports.
- No fictional store promotions have been published.

Review the existing Phase 10 report before starting.

Preserve all existing Git working changes.

## 3. SAVE PHASE 11 REQUIREMENTS

Create:

docs/PHASE_11_REQUIREMENTS.md

Save the complete requirements from this prompt into the document.

Use it as the implementation and acceptance checklist.

Do not rely on previous chat conversations being available in future coding sessions.

## 4. DEVELOPMENT OBJECTIVE

Replace or enhance the existing Contact page with a premium, fully functional customer communication experience.

Route:

/contact

Customers must be able to:

- Contact G.K Traders Paints.
- Submit general enquiries.
- Request product information.
- Request paint quotations.
- Enquire about promotional offers.
- Share paint calculator estimates.
- Request assistance with colour selection.
- Open verified store directions.
- Call the store.
- Contact the store through WhatsApp.
- View verified business information.

The page must remain accessible even when the database is unavailable.

Do not simulate successful enquiry submissions.

## 5. PREMIUM VISUAL DESIGN

Continue using the existing Colour Carnival design system.

Primary colours:

- Tangerine Orange: #FF781F
- Sunshine Yellow: #FFD43B
- Coral Pink: #FF7295
- Lavender: #A78BFA
- Sky Blue: #62C9F5
- Mint Green: #78DFC0
- Vanilla Cream: #FFF9ED
- Charcoal: #252525

Contact page accent colours:

- Soft Mint: #E3FAF1
- Ice Blue: #E5F7FF
- Soft Peach: #FFE4D1
- White: #FFFFFF

Use the existing Sora and Plus Jakarta Sans typography.

Create a distinctive, welcoming contact experience using original paint-inspired artwork.

Do not use room photography, furniture photography or fictional shop photographs.

## 6. PREMIUM INTERACTIVE 3D HERO

Create an original Contact page hero.

Small heading:

LET'S CONNECT

Main heading:

Let's Bring Your Ideas to Life.

Supporting text:

Connect with G.K Traders Paints for product enquiries, colour guidance and assistance with your next painting project.

Primary button:

Send an Enquiry

Secondary button:

Explore Paint Products

Reuse existing ContactScene and shared 3D components.

Create an original visual composition containing:

- Floating 3D paint buckets.
- Paint brushes.
- Paint rollers.
- Decorative message bubbles.
- Colour ribbons.
- Paint droplets.
- Abstract location markers.
- Soft studio lighting.

Use existing genuine 3D components wherever possible.

Keep essential text and actions outside the WebGL canvas.

Support mobile touch interaction, reduced motion and static fallback artwork.

## 7. CONTACT INFORMATION CARDS

Create reusable premium contact cards for:

- Store telephone.
- WhatsApp.
- Email.
- Store address.
- Business hours.
- Google Maps directions.

Display information only when configured and verified.

Use appropriate icons and accessible labels.

Do not invent:

- Telephone numbers.
- Email addresses.
- Store addresses.
- Business hours.
- Google Maps coordinates.
- Social media accounts.
- Customer support response times.

When information is unavailable, provide an accurate neutral message or hide the unavailable action.

## 8. CENTRAL BUSINESS SETTINGS

Inspect the existing business_settings table, settings API and environment configuration.

Create or extend a single authoritative business information service.

Support applicable fields:

- Business name.
- Address line.
- Locality.
- City.
- District.
- State.
- Postal code.
- Country.
- Primary telephone.
- Secondary telephone.
- WhatsApp number.
- Email address.
- Opening hours.
- Weekly holidays.
- Special holiday hours.
- Google Maps place URL.
- Google Maps embed URL.
- Verified latitude and longitude.
- Website URL.
- Facebook URL.
- Instagram URL.
- Other approved social media links.

Reuse the existing settings architecture.

Do not duplicate business contact information across multiple hardcoded components.

Expose only approved public fields through the public settings API.

Never expose secrets, internal configuration or administrative settings.

## 9. ADVANCED CUSTOMER ENQUIRY FORM

Create a professional enquiry form.

Required fields:

- Customer name.
- Contact method.
- Phone number or email according to the selected contact method.
- Enquiry type.
- Enquiry message.

Optional fields:

- Alternative contact information.
- Preferred contact time.
- Product.
- Brand.
- Paint category.
- Selected colour.
- Estimated paint quantity.
- Estimated primer quantity.
- Estimated budget.
- Offer reference.
- Additional project details.

Use progressive disclosure to avoid overwhelming customers.

Show relevant fields according to the selected enquiry type.

Do not require unnecessary personal information.

## 10. ENQUIRY TYPES

Support:

1. General enquiry.
2. Product information.
3. Paint quotation.
4. Colour selection assistance.
5. Paint calculator estimate.
6. Offer enquiry.
7. Waterproofing enquiry.
8. Bulk purchase enquiry.
9. Painter service enquiry.
10. Other enquiry.

Clearly identify painter booking as a separate upcoming or available feature according to its actual implementation status.

Do not represent an enquiry as a confirmed painter appointment.

## 11. FORM VALIDATION

Implement both frontend and backend validation.

Validate:

- Required customer name.
- Reasonable name length.
- Valid email format.
- Telephone number format.
- Selected contact method.
- Enquiry type.
- Required message.
- Maximum message length.
- Optional numeric quantities.
- Optional budget values.
- Product identifiers.
- Offer identifiers.
- Colour HEX values.
- Unexpected or unsupported fields.

Support Indian phone numbers and appropriate international number formats.

Trim unnecessary whitespace.

Reject malformed or excessively large requests.

Do not restrict legitimate customer names to English letters only.

Provide clear, accessible error messages beside relevant fields.

Move focus appropriately after invalid submission.

Do not clear customer input when validation fails.

## 12. ENQUIRY FORM EXPERIENCE

Support:

- Clear field labels.
- Required-field indicators.
- Helpful input examples.
- Character count where useful.
- Accessible validation messages.
- Submission loading state.
- Disabled duplicate submission.
- Successful submission confirmation.
- Failed submission message.
- Retry action.
- Reset form with confirmation when necessary.

Preserve entered data when network or database errors occur.

Do not display a successful submission message until the backend confirms persistence.

Do not automatically resubmit uncertain requests without duplicate protection.

## 13. PRODUCT CATALOGUE INTEGRATION

Preserve and improve the existing product enquiry handoff.

When customers select Enquire Now from a product page, transfer applicable verified information:

- Product identifier.
- Product name.
- Brand.
- Category.
- Selected packaging size.
- Selected variant.
- Selected colour.
- Verified pricing context when available.

Display the product context in a clear enquiry summary card.

Allow customers to edit or remove the context.

Validate identifiers on the backend.

Treat client-provided prices and specifications as untrusted enquiry context rather than authoritative store values.

Do not fabricate missing product details.

## 14. COLOUR GALLERY INTEGRATION

Preserve the Phase 8 Colour Gallery enquiry handoff.

Support:

- Selected colour name.
- HEX value.
- Colour family.
- Selected palette.
- Verified manufacturer shade identifier when available.

Display accessible colour preview swatches.

Clearly distinguish illustrative digital colours from verified manufacturer shades.

Include the existing colour approximation disclaimer.

Allow users to modify or remove selected colours before submission.

## 15. PAINT CALCULATOR INTEGRATION

Preserve the Phase 9 calculator enquiry handoff.

Transfer applicable estimate information:

- Estimate name.
- Calculation mode.
- Number of rooms.
- Gross surface area.
- Deduction area.
- Net paintable area.
- Required paint litres.
- Required primer litres.
- Coverage assumptions.
- Number of coats.
- Packaging recommendation.
- Selected colour.
- Selected product.
- Estimated cost.
- Optional customer notes.

Display the estimate in a readable summary.

Preserve customer-entered values as indicative assumptions.

Do not represent calculated costs as confirmed store quotations.

Allow customers to edit or remove the estimate context.

Avoid placing personal details or oversized estimate payloads in URL query parameters.

Use appropriate validated handoff state.

## 16. OFFERS PAGE INTEGRATION

Preserve the Phase 10 offer enquiry handoff.

Transfer:

- Offer identifier.
- Offer title.
- Applicable product.
- Brand.
- Public coupon code.
- Validity information.

Verify offer status where database access is available.

If the offer is expired or no longer available, display an accurate status message.

Do not promise discounts or redemption before eligibility is confirmed.

Do not expose unpublished promotional information.

## 17. GOOGLE MAPS INTEGRATION

Create a premium store location section.

Use the actual verified G.K Traders Paints location only when configured.

Support:

- Embedded Google Maps.
- Store address.
- Open in Google Maps button.
- Get Directions button.
- Responsive map container.
- Lazy loading.
- Accessible iframe title.
- Loading fallback.
- Map-unavailable fallback.

Validate map URLs.

Restrict supported embed URLs to approved Google Maps origins and formats.

Do not render arbitrary untrusted iframe URLs.

Do not request the customer's location automatically.

Allow the customer to open directions through Google Maps voluntarily.

Do not invent coordinates or display an unrelated shop location.

When no verified location is available, display a neutral store-location availability state.

The map must not prevent the rest of the Contact page from loading.

## 18. WHATSAPP BUSINESS INTEGRATION

Implement reusable WhatsApp contact functionality.

Use the verified business WhatsApp number from the central business settings.

Normalize and validate the number before generating links.

Use correctly encoded WhatsApp click-to-chat links.

Support predefined enquiry templates:

General enquiry:

Hello G.K Traders Paints, I would like to enquire about your paint products.

Product enquiry:

Include the selected product and verified context.

Colour enquiry:

Include the selected colour name and HEX value.

Paint calculator enquiry:

Include the estimated area and required paint quantity.

Offer enquiry:

Include the selected offer reference and relevant public details.

Allow customers to review generated messages.

Do not send messages automatically.

Opening WhatsApp must not be treated as successful enquiry submission.

Hide WhatsApp actions when no verified number is configured.

## 19. GLOBAL FLOATING WHATSAPP BUTTON

Create a reusable floating WhatsApp contact button.

Display it on public pages only when the business number is configured.

Requirements:

- Accessible label.
- Visible keyboard focus.
- Responsive position.
- Appropriate contrast.
- Safe mobile placement.
- Reduced-motion support.

Ensure it does not overlap:

- Navigation.
- Form submission buttons.
- Calculator controls.
- Mobile filter drawers.
- Dialogs.
- Back-to-top button.
- Cookie or privacy notices.
- Footer actions.

Do not display it inside the administrative interface.

Avoid aggressive animations or automatically opening chat windows.

## 20. TELEPHONE AND EMAIL ACTIONS

Implement verified contact links using:

- tel: links for phone calls.
- mailto: links for email enquiries.

Validate business contact information.

Encode generated email subject and message safely.

Do not automatically launch external applications.

Do not claim that opening an email client sends a message successfully.

If contact information is unavailable, hide the corresponding action.

## 21. BUSINESS HOURS

Create a professional opening-hours component.

Support:

- Monday to Sunday.
- Opening time.
- Closing time.
- Closed days.
- Break periods where configured.
- Special holiday hours.
- Store timezone.

Use Asia/Kolkata as the documented default store timezone unless verified settings specify otherwise.

Display Open Now or Closed only when valid operating hours are configured.

Do not invent store hours.

Do not display guaranteed availability based on incomplete business information.

## 22. CUSTOMER HELP SECTION

Create a clean FAQ section covering general website functionality.

Suggested questions:

- How can I enquire about a paint product?
- How can I estimate the amount of paint required?
- Can I explore colours online?
- Are digital colour previews exact?
- How can I contact the store?
- How can I enquire about an available offer?
- Can I save my paint estimate?

Use accurate answers based on implemented functionality.

Avoid unverified business policies.

Do not invent delivery schedules, returns policies, warranties or customer service guarantees.

Use an accessible accordion component.

## 23. ENQUIRY BACKEND API

Inspect the existing enquiry controller, validation modules, routes and store model.

Complete or extend:

POST /api/enquiries

Use the existing response conventions.

The endpoint should support:

- Validated customer information.
- Enquiry type.
- Enquiry message.
- Preferred contact method.
- Product context.
- Colour context.
- Calculator context.
- Offer context.
- Optional project details.
- Duplicate submission protection.
- Accurate success and error responses.

Generate an enquiry reference only after successful persistence.

Return only necessary confirmation information.

Do not expose internal database errors or private customer records.

Do not create an unauthenticated public endpoint that lists submitted customer enquiries.

Administrative enquiry management belongs to Phase 13.

## 24. ENQUIRY DATABASE SCHEMA

Inspect the existing enquiries table.

Add only missing fields that are genuinely required.

Possible fields:

- Enquiry ID.
- Unique enquiry reference.
- Customer name.
- Email.
- Phone.
- Preferred contact method.
- Enquiry type.
- Message.
- Product ID.
- Offer ID.
- Validated contextual information.
- Customer consent or acknowledgement where applicable.
- Enquiry status.
- Created timestamp.
- Updated timestamp.

Possible internal enquiry statuses:

- New.
- In progress.
- Resolved.
- Closed.

Do not expose internal status-management controls publicly.

Create an additive migration named:

database/migrations/006_enquiries.sql

Only create this migration if schema changes are required.

Preserve pending migrations 002–005.

Do not reset the database.

Do not delete existing enquiries.

Do not create fictional customer records.

Use isolated fixtures for automated testing.

## 25. DATABASE UNAVAILABLE EXPERIENCE

MariaDB currently reports HTTP 503 readiness.

The Contact page must remain usable during database outages.

Customers should still be able to:

- Open the Contact page.
- Complete the enquiry form.
- Review their enquiry.
- View available verified business information.
- Use verified phone actions.
- Open WhatsApp when configured.
- Open email when configured.
- View saved non-sensitive enquiry context.

If form persistence is unavailable, display an accurate message such as:

Your enquiry could not be submitted because the service is temporarily unavailable. Please try again or use an available alternative contact method.

Preserve the form input during the error.

Do not show false success messages.

Do not create a hidden persistent local queue of customer personal information.

Do not automatically store customer contact information in localStorage.

## 26. EMAIL NOTIFICATION FOUNDATION

Inspect existing backend notification services.

If an approved email provider and verified recipient configuration already exist, support an optional notification after successful enquiry persistence.

Requirements:

- Server-side execution.
- Secure credentials.
- Validated recipient.
- Safe message formatting.
- Minimal customer information.
- No secret exposure.

A notification failure must not invalidate an enquiry that has already been successfully stored.

When notification configuration is unavailable, document the feature as pending.

Do not simulate email delivery.

Do not introduce unapproved third-party notification services.

## 27. SPAM AND ABUSE PROTECTION

Preserve existing security middleware.

Implement appropriate protections for enquiry submissions:

- Endpoint-specific rate limiting.
- Request size limits.
- Input validation.
- Duplicate request protection.
- Optional accessible honeypot field.
- Safe database queries.
- Controlled error responses.

Do not weaken the independent API liveness rate limit.

Do not disable authentication protections elsewhere.

Do not introduce inaccessible CAPTCHA requirements unnecessarily.

Document the selected abuse-protection approach.

## 28. CUSTOMER PRIVACY

Collect only information required to respond to customer enquiries.

Provide a concise privacy notice near the submit button.

Link to the existing Privacy Policy route.

Clearly distinguish enquiry communication from optional marketing consent.

Do not preselect marketing consent.

Do not log raw personal information unnecessarily.

Do not expose customer details in:

- Browser console messages.
- Public URLs.
- Error responses.
- Analytics events.
- Shared links.
- Public API responses.

Do not transmit enquiry data to unrelated external services.

## 29. SUCCESS CONFIRMATION

After confirmed successful persistence, display:

Thank you for contacting G.K Traders Paints.

Include:

- Actual enquiry reference.
- Submitted enquiry type.
- Confirmation that the enquiry was received.

Provide actions:

- Continue browsing products.
- Explore colours.
- Return to homepage.

Do not promise an exact response time unless verified business policy provides one.

Do not claim that the customer has received an email or WhatsApp confirmation unless delivery actually occurred.

## 30. HOMEPAGE AND GLOBAL INTEGRATION

Review existing contact actions across:

- Homepage.
- About Us.
- Products.
- Product details.
- Colour Gallery.
- Paint Calculator.
- Offers.
- Navigation.
- Footer.

Connect them to the same centralized business settings.

Ensure all contact links work consistently.

Remove duplicate hardcoded contact logic where appropriate.

Preserve all previous enquiry handoffs.

Do not break existing routes.

## 31. 3D PERFORMANCE

Reuse existing:

- ContactScene.
- AdaptiveCanvas.
- SceneContainer.
- SceneErrorBoundary.
- SceneFallback.
- PaintBucket3D.
- PaintBrush3D.
- PaintRoller3D.
- PaintDroplets3D.
- PaintSplash3D.

Lazy-load expensive 3D components.

Avoid multiple unnecessary WebGL canvases.

Support:

- Mobile devices.
- Reduced motion.
- WebGL absence.
- WebGL context-loss recovery.
- Offscreen pausing.
- Resource cleanup.
- Static artwork fallback.

Do not introduce the previous mixed static/dynamic import warning.

## 32. RESPONSIVE DESIGN

Verify the complete Contact page at:

320px.

360px.

390px.

430px.

768px.

1024px.

1440px.

1920px.

Desktop layout:

- Premium 3D hero.
- Contact information cards.
- Enquiry form.
- Context summary.
- Business location.
- FAQ section.

Mobile layout:

- Stacked hero.
- Readable contact actions.
- Accessible form fields.
- Collapsible enquiry summaries.
- Responsive Google Maps.
- Non-overlapping WhatsApp button.
- Visible submit button.

Prevent horizontal overflow, clipped text and hidden controls.

## 33. ACCESSIBILITY AND SEO

Implement:

- Semantic HTML.
- Accessible headings.
- Explicit form labels.
- Visible keyboard focus.
- Accessible validation errors.
- Accessible status messages.
- Keyboard-friendly FAQ accordion.
- Accessible map iframe.
- Accessible external contact links.
- Reduced-motion support.
- Appropriate text contrast.

Page title:

Contact Us | G.K Traders Paints

Provide an accurate meta description.

Use LocalBusiness structured data only when actual verified business information is available.

Do not fabricate addresses, telephone numbers, opening hours or geographical coordinates.

## 34. AUTOMATED UNIT TESTING

Preserve all existing 89 passing unit tests.

Add meaningful tests covering:

- Enquiry validation.
- Required contact method.
- Email validation.
- Telephone validation.
- Message limits.
- Enquiry type validation.
- Colour context validation.
- Product context validation.
- Calculator context validation.
- Offer context validation.
- Public business settings filtering.
- WhatsApp number normalization.
- WhatsApp message encoding.
- Google Maps URL validation.
- Business hours calculation.
- Duplicate submission protection.
- Enquiry rate limiting.
- Successful database persistence using isolated fixtures.
- Database unavailable responses.
- Customer information protection.

Do not weaken existing security tests.

## 35. PLAYWRIGHT BROWSER TESTING

Preserve all existing 94 Playwright tests.

Create:

tests/e2e/phase11.spec.js

Add meaningful tests covering:

- Contact page navigation.
- Premium 3D hero.
- Verified business information.
- Missing business information.
- Enquiry form validation.
- Successful fixture-backed submission.
- Failed submission.
- Database unavailable state.
- Form input preservation.
- Duplicate submission prevention.
- Product enquiry handoff.
- Colour Gallery handoff.
- Paint Calculator handoff.
- Offers enquiry handoff.
- WhatsApp link generation.
- Floating WhatsApp visibility.
- Phone and email links.
- Google Maps integration.
- Map unavailable fallback.
- Business hours.
- FAQ accordion.
- WebGL fallback.
- Reduced-motion support.
- Keyboard accessibility.
- All eight responsive widths.

Intercept external communication actions during automated tests.

Do not send real WhatsApp messages, emails or customer enquiries.

Clearly identify fixture-only business information.

## 36. COMPLETE REGRESSION VERIFICATION

Run:

npm.cmd run test

npm.cmd run lint

npm.cmd run build

npm.cmd run test:e2e

npm.cmd run smoke:production

Verify all existing route patterns.

Check browser console and runtime errors.

Reuse existing healthy frontend and backend servers where appropriate.

Do not start duplicate processes.

Verify frontend HTTP status, API liveness and database readiness.

Report actual final test counts.

Do not skip failing tests.

Do not weaken valid behavioral assertions.

## 37. SCREENSHOT VERIFICATION

Capture actual screenshots under:

docs/screenshots/phase-11/

Required responsive screenshots:

contact-320.png

contact-360.png

contact-390.png

contact-430.png

contact-768.png

contact-1024.png

contact-1440.png

contact-1920.png

Additional screenshots:

- Premium 3D contact hero.
- Contact information cards.
- General enquiry form.
- Product enquiry context.
- Colour enquiry context.
- Paint calculator enquiry context.
- Offer enquiry context.
- Google Maps section.
- Floating WhatsApp button.
- Business hours.
- FAQ section.
- Form validation errors.
- Successful fixture-backed submission.
- Database unavailable state.
- Missing business information.
- WebGL fallback.

Clearly label screenshots containing isolated test fixtures.

Inspect all responsive screenshots.

Correct visible layout defects.

Do not fabricate visual evidence.

## 38. DOCUMENTATION

Create:

docs/PHASE_11_REQUIREMENTS.md

docs/PHASE_11_REPORT.md

docs/CONTACT_INTEGRATION_GUIDE.md

docs/BUSINESS_SETTINGS_GUIDE.md

Update:

docs/API_DOCUMENTATION.md

docs/DESIGN_SYSTEM.md

docs/ARTWORK.md

docs/DEVELOPMENT_ROADMAP.md

docs/QA_CHECKLIST.md

docs/SETUP_GUIDE.md

Document:

- Contact page functionality.
- Enquiry API.
- Business settings configuration.
- Google Maps configuration.
- WhatsApp configuration.
- Telephone and email configuration.
- Cross-page enquiry integration.
- Validation and security.
- Customer privacy considerations.
- Database migration status.
- Actual automated test results.
- Screenshot locations.
- External service limitations.
- Remaining business information requirements.

Update .env.example only if additional configuration is genuinely necessary.

Never place real credentials or private customer information in example files or documentation.

# CONTINUOUS EXECUTION AUTHORIZATION

I authorize routine, non-destructive implementation, workspace edits, local command execution, debugging, automated testing, screenshot capture and documentation updates through the normal supported approval process.

Continue directly in:

D:\G K paints

Preserve all completed Phases 1–10.

Respect mandatory approvals, automatic reviewers and security restrictions.

If the normal command helper fails, use only officially supported execution and approval options.

Do not bypass security restrictions.

Do not create another project.

Do not reset Git.

Do not delete existing records.

Do not reinstall dependencies unnecessarily.

Do not fabricate business contact information, customer enquiries, map locations, message delivery, test results or successful database persistence.

Complete Phase 11 implementation and local verification.

Keep unavailable live business information and database connectivity explicitly pending.

# FINAL COMPLETION REPORT

Provide:

1. Completed functionality.
2. Created and modified files.
3. Actual unit test results.
4. Actual Playwright test results.
5. ESLint results.
6. Production build results.
7. Production smoke results.
8. Responsive verification.
9. Screenshot locations.
10. Contact enquiry persistence status.
11. Google Maps configuration status.
12. WhatsApp configuration status.
13. API liveness and database readiness.
14. Database migration status.
15. Remaining business information requirements.
16. Phase 12 readiness.

Stop after Phase 11.

Do not start Phase 12.