# Project Demonstration Script

**Suggested length:** 6–8 minutes. Use the local server and real public data where available. Clearly label any screenshot or fixture as a test fixture.

1. **Open the storefront** at `http://localhost:5173`. Show the brand header, confirmed address/phone strip, responsive navigation and colour-led hero.
2. **Browse products** at `/products`. Demonstrate search, category selection, filters and honest empty/error behavior. Do not claim inventory that is not present in the database.
3. **Open a product or category** and show detail fields, the 3D viewer/fallback and saved comparison/favourite controls.
4. **Show colour tools** at `/colours`: adjust a shade, change a palette and explain that digital previews are approximate.
5. **Show the calculator** at `/calculator`: choose a mode, enter dimensions and coats, inspect itemized paint/primer/cost output, then export or hand off an editable enquiry draft.
6. **Show offers and guides** at `/offers` and `/blog`. Explain that only published database records appear. If records are absent, use the empty state rather than a fabricated example.
7. **Show contact** at `/contact`: confirmed phone/address, accessible enquiry form, validation and persisted submission confirmation. Treat Maps or WhatsApp as optional and show them only if configured.
8. **Admin handoff:** the existing live admin username is `gk_admin`. Use its preserved password only in the login form after the operator enters it locally; do not display or record the password. First owner `GK` / `gk_owner` must be provisioned first through the masked CLI in [the guide](FIRST_OWNER_PROVISIONING_GUIDE.md). If it has not been provisioned, use the explicitly labeled fixture screenshots for dashboard/management views.
9. **Close with evidence:** report 126 unit, 122 browser and 18 isolated database tests passing, production build/smoke passing, and database readiness HTTP 200. State clearly whether owner creation and supervised login have actually completed; external hosting/deployment remains a separate limitation.


For the database demonstration, show the [cloud verification results](ARCHITECTURE.md) and the readiness response. Explain the difference between the local demonstration and pending public hosting. Avoid submitting sample enquiries to any live database.
