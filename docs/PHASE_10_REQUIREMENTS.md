# G.K TRADERS PAINTS

# APPROVED — PHASE 10 PREMIUM INTERACTIVE 3D OFFERS PAGE

## 1. EXISTING WORKSPACE

Continue development directly in:

D:\G K paints

Use the currently opened VS Code workspace.

Do not create another project, duplicate folder or separate application.

Preserve all completed development.

## 2. CURRENT VERIFIED BASELINE

Latest reported verification:

- Phases 1–8 completed locally.
- Phase 9A and Phase 9B reported complete.
- 73/73 unit tests passed.
- 76/76 Playwright tests passed.
- 149/149 total automated tests passed.
- ESLint passed.
- Production build passed.
- Production smoke passed.
- Zero browser errors during production smoke.
- All eight responsive widths verified.
- Frontend HTTP 200.
- API liveness HTTP 200.
- Database readiness HTTP 503.

Before starting Phase 10, review the Phase 9 requirements checklist and final report.

Confirm that applicable Phase 9 requirements are completed, including product catalogue integration and export functionality.

Resolve any missing local functionality before proceeding. Keep unavailable live manufacturer information explicitly pending.

## 3. SAVE PHASE 10 REQUIREMENTS

Create:

docs/PHASE_10_REQUIREMENTS.md

Save the requirements from this prompt into the document.

Use it as the implementation and acceptance checklist for this phase.

## 4. DEVELOPMENT OBJECTIVE

Replace the existing Offers page placeholder with a premium, colourful, fully responsive and database-ready offers experience.

Route:

/offers

Customers must be able to:

- Discover available offers.
- Browse offers by category and brand.
- View offer details.
- Understand offer eligibility.
- Copy valid coupon codes.
- Save preferred offers.
- Share offers.
- Submit offer enquiries.
- Explore related products.

Do not introduce online checkout or payment functionality unless it already exists and is explicitly required.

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

Additional background colours:

- Soft Peach: #FFE4D1
- Lemon Cream: #FFF5C7
- Rose Cream: #FFE8EF
- Pale Lavender: #F0E9FF

Use the existing Sora and Plus Jakarta Sans typography.

The Offers page should have a distinctive festive visual identity while remaining consistent with the rest of the website.

Use original paint-inspired decorations, curved colour ribbons, paint splashes, floating buckets and subtle interactive animations.

Do not use room photography or furniture photography.

## 6. PREMIUM 3D HERO SECTION

Create an original Offers page hero.

Small heading:

COLOUR MORE. SPEND SMARTER.

Main heading:

More Colour. More Possibilities.

Supporting text:

Explore available paint offers and discover savings for your next painting project.

Primary button:

Explore Offers

Secondary button:

Browse Paint Products

Reuse existing OfferScene and other suitable 3D components.

Create a composition featuring:

- Floating 3D paint buckets.
- Decorative 3D gift boxes.
- Paint splashes.
- Floating colour ribbons.
- Abstract offer tags.
- Paint brushes and rollers.
- Subtle festive particles.

Use generic decorative elements without inventing actual discount percentages.

Keep essential heading text and buttons outside the WebGL canvas.

Support reduced-motion settings and static fallback artwork.

## 7. OFFER TYPES

Support the following offer classifications where applicable:

- Product discount.
- Percentage discount.
- Fixed amount discount.
- Combo offer.
- Bulk purchase offer.
- Seasonal offer.
- Festival offer.
- Brand-specific offer.
- Category-specific offer.
- Coupon offer.
- Free accessory offer.
- Loyalty member offer.

These classifications are supported data types, not confirmed active store promotions.

Do not create or publish fake offers.

## 8. FEATURED OFFER SECTION

Display featured offers only when published and eligible for display.

Each featured offer should support:

- Offer title.
- Approved image or original decorative artwork.
- Short description.
- Verified discount information.
- Applicable brand.
- Applicable product or category.
- Validity dates.
- Terms and conditions.
- View Offer button.
- Enquire Now button.

If no featured offers are available, display an accurate empty state.

Do not invent an offer to fill the section.

## 9. OFFER CARDS

Develop reusable premium offer cards.

Each card should support applicable verified information:

- Offer title.
- Offer type.
- Discount amount or percentage.
- Promotional image.
- Brand name.
- Category.
- Applicable product.
- Valid from date.
- Valid until date.
- Coupon code.
- Eligibility requirements.
- Offer status.
- Favourite button.
- Share button.
- View Details button.

Use accessible colour-coded badges and unique paint-inspired card backgrounds.

Do not display fictional original prices, discount percentages, customer savings or stock levels.

## 10. OFFER STATUS MANAGEMENT

Implement consistent date and publication rules.

Support:

- Draft.
- Upcoming.
- Active.
- Expired.
- Disabled.

Public pages must never expose draft or disabled offers.

Only display active offers as currently redeemable.

Display upcoming offers only when they are explicitly published for public preview.

Clearly identify expired offers if historical visibility is supported.

Expired or upcoming offers must not provide active redemption or coupon-copy functionality.

Use a consistent timezone policy. Default the store display timezone to Asia/Kolkata unless verified business settings specify otherwise.

Handle missing validity dates according to documented business rules.

Reject invalid or reversed date ranges.

## 11. OFFER COUNTDOWN

Implement an accessible countdown timer only for verified offers with an actual expiry date and time.

Display:

- Days.
- Hours.
- Minutes.
- Seconds.

When the countdown reaches zero:

- Mark the offer expired.
- Disable redemption-related actions.
- Update the offer status.
- Refresh relevant offer information when appropriate.

Avoid excessive screen-reader announcements.

Do not use artificial countdowns, fake urgency or automatically restarting promotional timers.

## 12. OFFER SEARCH

Implement responsive offer search.

Support searching applicable verified fields:

- Offer title.
- Description.
- Brand.
- Category.
- Product name.
- Coupon code where publicly searchable.

Use debounced search when appropriate.

Cancel outdated requests.

Preserve keyboard focus.

Display search results and accurate empty states.

Synchronize search state with URL query parameters.

## 13. ADVANCED OFFER FILTERING

Implement filters for:

- Offer type.
- Brand.
- Product category.
- Active offers.
- Published upcoming offers.
- Discount range where available.
- Featured offers.
- Coupon offers.

Provide:

- Active filter chips.
- Clear individual filter.
- Clear all filters.
- Accurate result count.
- Mobile filter drawer.
- Keyboard-accessible controls.

Only expose filters that are meaningful for the available data.

## 14. OFFER SORTING

Support applicable sorting options:

- Newest offers.
- Ending soon.
- Highest percentage discount.
- Highest fixed discount.
- Alphabetical order.

Do not compare percentage discounts and fixed rupee discounts as though they were equivalent values.

Handle missing discounts and expiry dates consistently.

Use safe sorting rules in the backend.

## 15. CATEGORY AND BRAND INTEGRATION

Integrate the eight existing product categories:

1. Interior Paints.
2. Exterior Paints.
3. Waterproofing.
4. Wood Coatings.
5. Metal Paints.
6. Putty.
7. Primer.
8. Brushes and Tools.

Integrate existing brand records:

- Asian Paints.
- Berger Paints.
- Nerolac.
- Indigo Paints.
- Birla White.
- Dr. Fixit.

Use verified relationships from the catalogue.

Do not imply that every category or brand currently has a promotional offer.

Display counts only when calculated from available published records.

Do not invent dealership or partnership claims.

## 16. OFFER DETAILS

Implement an accessible offer details modal or dedicated details route.

If adding a route such as /offers/:slug, update the route documentation and regression tests.

Display applicable verified fields:

- Complete offer title.
- Detailed description.
- Offer image.
- Discount.
- Start and end dates.
- Applicable products.
- Eligible brands and categories.
- Minimum purchase requirement.
- Maximum discount limit.
- Coupon code.
- Redemption instructions.
- Exclusions.
- Terms and conditions.
- Availability conditions.

Support direct navigation and browser refresh if a dedicated route is added.

Provide clear handling for unknown, unpublished, expired and unavailable offers.

Do not fabricate missing terms.

## 17. COUPON CODE COMPONENT

Implement a premium coupon card.

Support:

- Display valid published coupon code.
- Copy coupon code.
- Accessible copy-success message.
- Copy-failure handling.
- Coupon validity.
- Relevant eligibility conditions.

Do not generate random coupon codes.

Do not expose internal or unpublished coupons.

Copying a coupon must not be presented as successful redemption.

## 18. OFFER SAVING

Implement localStorage-based offer favourites.

Allow customers to:

- Save offers.
- Remove saved offers.
- View saved offers.
- Clear saved offers after confirmation.

Keep offer favourites separate from:

- Product favourites.
- Colour favourites.
- Saved colour palettes.
- Saved paint estimates.

Handle corrupted localStorage safely.

When an offer becomes unavailable or expired, show its current status accurately.

## 19. OFFER SHARING

Implement:

- Native browser sharing when supported.
- Copy offer link.
- WhatsApp sharing when appropriate.

Share only public offer information.

Use the configured public website URL for production links.

Do not present localhost URLs as publicly accessible links.

Avoid exposing private or unpublished offer data.

## 20. PRODUCT CATALOGUE INTEGRATION

Connect verified offers with existing product records.

Support:

- View applicable products.
- Open product details.
- Browse related categories.
- Browse related brands.
- Display applicable offer information on product pages.

Only display a promotional price when the offer's eligibility and pricing rules can be correctly evaluated.

Do not automatically alter product prices using incomplete offer information.

Keep existing product enquiry, favourite and comparison functionality working.

## 21. PAINT CALCULATOR INTEGRATION

Connect Phase 10 with the completed Phase 9 calculator where relevant.

Allow customers to:

- Open the Paint Calculator.
- Explore offers associated with a selected product.
- Include a relevant offer reference in an estimate enquiry.

Do not automatically deduct an offer from the estimated cost unless all eligibility and pricing conditions are verified.

Clearly identify indicative estimates and confirmed promotional values.

## 22. CONTACT ENQUIRY INTEGRATION

Add:

Enquire About This Offer

Transfer the applicable offer information into the existing Contact page enquiry draft.

Include:

- Offer identifier.
- Offer title.
- Applicable product.
- Brand.
- Coupon code where public.
- Validity information.

Allow customers to edit their enquiry.

Do not simulate successful form submission.

Provide WhatsApp contact only when the business number is configured and verified.

## 23. HOMEPAGE INTEGRATION

Review the existing homepage offers preview.

Connect it to the same verified offer data source.

Display published active featured offers only.

Provide a consistent View All Offers action.

If the database is unavailable, keep the homepage operational and show an accurate independent offers availability message.

Avoid duplicated offer-management logic.

## 24. BACKEND API IMPLEMENTATION

Inspect existing offer controllers, routes and database models before adding functionality.

Complete or extend applicable endpoints:

GET /api/offers

GET /api/offers/:slug

GET /api/offers/:slug/products

Support:

- Validated search.
- Offer type filtering.
- Category filtering.
- Brand filtering.
- Active offer filtering.
- Featured offer filtering.
- Pagination.
- Safe sorting.
- Published-record filtering.
- Date-based validity.
- Consistent error responses.

Use parameterized SQL queries.

Validate and limit all external query parameters.

Preserve existing API rate limits and authentication.

## 25. DATABASE SCHEMA

Inspect the existing offers table.

Add only genuinely missing fields or relationships.

Possible fields:

- Offer ID.
- Unique slug.
- Title.
- Description.
- Offer type.
- Discount type.
- Discount value.
- Coupon code.
- Start date and time.
- End date and time.
- Minimum purchase amount.
- Maximum discount amount.
- Terms and conditions.
- Image reference.
- Featured flag.
- Publication status.
- Created timestamp.
- Updated timestamp.

Support product, category and brand relationships where necessary.

Create an additive migration named:

database/migrations/005_offers.sql

Only create this migration if schema changes are genuinely required.

Preserve migrations 002–004.

Do not reset the database.

Do not delete existing records.

Do not populate fictional store offers.

Use isolated fixtures for development and automated testing.

## 26. DATABASE UNAVAILABLE EXPERIENCE

MariaDB readiness currently returns HTTP 503.

The Offers page must still load successfully when the database is unavailable.

Display an accurate message such as:

Current offers are temporarily unavailable. Please contact G.K Traders Paints for available promotions.

Provide:

- Retry button.
- Browse Products button.
- Contact Store button.
- Existing navigation and footer.
- Static or interactive decorative artwork.

Distinguish:

- Loading state.
- Database unavailable state.
- No published offers.
- No matching search results.
- Expired offer.
- Unknown offer.

Do not replace unavailable store data with fictional offers.

## 27. PREMIUM ANIMATION

Implement tasteful animations such as:

- Floating paint buckets.
- Animated paint ribbons.
- Gentle gift-box movement.
- Offer card hover effects.
- Scroll reveal.
- Smooth filter transitions.
- Animated status badges.

Reuse existing animation components.

Avoid excessive motion, flashing elements or unnecessary particle systems.

Pause offscreen 3D scenes.

Respect prefers-reduced-motion.

## 28. 3D PERFORMANCE

Reuse existing:

- AdaptiveCanvas.
- SceneContainer.
- SceneErrorBoundary.
- SceneFallback.
- OfferScene.
- PaintBucket3D.
- PaintSplash3D.
- PaintDroplets3D.

Lazy-load expensive 3D assets.

Do not create a separate WebGL canvas for every offer card.

Support:

- Low-power devices.
- Mobile touch interaction.
- Static fallback.
- WebGL context-loss recovery.
- Resource cleanup.
- Responsive canvas sizing.

Preserve existing website performance.

## 29. RESPONSIVE DESIGN

Verify the complete Offers page at:

320px.

360px.

390px.

430px.

768px.

1024px.

1440px.

1920px.

Desktop:

- Premium hero.
- Featured offers.
- Filter sidebar or toolbar.
- Responsive offer grid.

Tablet:

- Flexible two-column layouts where appropriate.
- Collapsible filters.

Mobile:

- Stacked hero.
- Accessible search.
- Mobile filter drawer.
- Single-column or suitable responsive offer cards.
- Readable countdowns.
- Accessible action buttons.

Prevent horizontal overflow, clipped text and overlapping content.

## 30. ACCESSIBILITY AND SEO

Implement:

- Semantic HTML.
- Accessible headings.
- Visible keyboard focus.
- Accessible modal and drawer behavior.
- Escape-key dismissal.
- Focus restoration.
- Descriptive image alt text.
- Accessible countdown labels.
- Accessible status messages.
- Appropriate text contrast.
- Reduced-motion support.

Page title:

Offers & Promotions | G.K Traders Paints

Create an accurate meta description.

Use structured promotional data only when supported by actual verified offer information.

Do not publish fictional promotional metadata.

## 31. SECURITY

Preserve:

- Existing authentication.
- Existing authorization.
- JWT protection.
- API rate limits.
- Independent liveness rate limit.
- Security headers.
- CORS configuration.
- Database credentials.
- Environment variables.

Prevent:

- SQL injection.
- Cross-site scripting.
- Invalid URL injection.
- Unpublished offer exposure.
- Unauthorized promotion modification.
- Unsafe coupon handling.

Do not implement unsecured administrative offer editing.

The full admin offer management interface belongs to Phase 13.

## 32. AUTOMATED UNIT TESTING

Preserve all existing 73 passing unit tests.

Add meaningful tests for:

- Active offer validation.
- Upcoming offers.
- Expired offers.
- Draft and disabled filtering.
- Invalid date ranges.
- Timezone boundaries.
- Offer type filtering.
- Category and brand filtering.
- Discount validation.
- Safe sorting.
- Pagination validation.
- Coupon eligibility.
- Database error handling.
- Published-record protection.
- Parameterized database queries.

Use controlled dates to prevent unreliable time-dependent tests.

## 33. PLAYWRIGHT BROWSER TESTING

Preserve all existing 76 Playwright tests.

Create:

tests/e2e/phase10.spec.js

Add meaningful tests covering:

- Offers page navigation.
- Hero rendering.
- Published offer cards.
- Featured offers.
- Offer search.
- Advanced filtering.
- Sorting.
- Offer details.
- Countdown expiry.
- Coupon copying.
- Saved offers.
- Share functionality.
- Product integration.
- Contact enquiry context.
- Homepage offers integration.
- Database unavailable state.
- Empty offers state.
- WebGL fallback.
- Reduced-motion support.
- Keyboard accessibility.
- All eight responsive widths.

Use clearly identified isolated test fixtures.

Do not expose test promotions in the live database.

Do not skip failing tests.

Do not weaken valid existing assertions.

## 34. COMPLETE REGRESSION VERIFICATION

Run:

npm.cmd run test

npm.cmd run lint

npm.cmd run build

npm.cmd run test:e2e

npm.cmd run smoke:production

Verify all 20 existing route patterns and any new offer details route.

Check browser console and application errors.

Reuse existing healthy development servers where appropriate.

Do not start duplicate server processes.

Report actual final test counts.

## 35. SCREENSHOT VERIFICATION

Capture actual screenshots under:

docs/screenshots/phase-10/

Required responsive screenshots:

offers-320.png

offers-360.png

offers-390.png

offers-430.png

offers-768.png

offers-1024.png

offers-1440.png

offers-1920.png

Also capture:

- Premium 3D offers hero.
- Featured offer cards.
- Offer search and filters.
- Offer details.
- Countdown timer.
- Coupon component.
- Saved offers.
- Product integration.
- Mobile filter drawer.
- Empty offers state.
- Database unavailable state.
- Expired offer state.
- WebGL fallback.
- Contact enquiry integration.

Clearly identify screenshots that use isolated promotional test fixtures.

Inspect every responsive screenshot.

Correct visible defects.

Do not fabricate screenshot evidence.

## 36. DOCUMENTATION

Create:

docs/PHASE_10_REQUIREMENTS.md

docs/PHASE_10_REPORT.md

docs/OFFERS_PAGE_GUIDE.md

Update:

docs/API_DOCUMENTATION.md

docs/DESIGN_SYSTEM.md

docs/ARTWORK.md

docs/DEVELOPMENT_ROADMAP.md

docs/QA_CHECKLIST.md

Document:

- Implemented offers functionality.
- Supported offer types.
- Publication rules.
- Validity and timezone rules.
- API endpoints.
- Database requirements.
- Migration status.
- Actual automated test results.
- Responsive verification.
- Screenshot locations.
- Verified-data limitations.
- Remaining external blockers.

# CONTINUOUS EXECUTION AUTHORIZATION

I authorize routine, non-destructive implementation, workspace edits, local command execution, debugging, automated testing, screenshot capture and documentation updates through the normal supported approval process.

Use the existing project:

D:\G K paints

Preserve all completed Phases 1–9.

Respect mandatory approvals, automatic reviewers and security restrictions.

If the normal command helper fails, use only officially supported execution and approval options.

Do not bypass restrictions.

Do not recreate the project.

Do not reset Git.

Do not unnecessarily reinstall dependencies.

Do not delete database records.

Do not fabricate offers, discounts, coupons, prices, inventory, manufacturer information or verification results.

Complete all Phase 10 implementation and verification requirements.

# FINAL COMPLETION REPORT

Provide:

1. Completed functionality.
2. Created and modified files.
3. Actual unit test results.
4. Actual Playwright results.
5. ESLint results.
6. Production build results.
7. Production smoke results.
8. Responsive verification.
9. Screenshot locations.
10. API health and readiness.
11. Database migration status.
12. Remaining limitations.
13. Phase 11 readiness.

Stop after Phase 10.

Do not start Phase 11.