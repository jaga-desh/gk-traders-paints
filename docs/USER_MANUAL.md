# User Manual

## Open the site

For the local review, visit [http://localhost:5173](http://localhost:5173). Use the main menu or search button to reach products, colours, the calculator, offers, painting guides and contact information.

## Find paint products

1. Open **Products** or choose a category from the home page.
2. Search by product or brand, apply the available filters, set a price range and choose a sort order.
3. Use a product card to open verified product details. Use favourites and comparison to keep a temporary local shortlist.
4. If approved catalogue records are unavailable, the page explains that state; it does not invent stock or product details.

## Explore colours

Open **Colour Gallery** to adjust a colour value, browse available verified shades and create palettes. Colour combinations are digital previews; check a physical sample for the actual appearance.

## Estimate paint

1. Open **Paint Calculator** and choose a project mode.
2. Enter room or wall dimensions, coats, coverage and deductions.
3. Add primer and packaging/pricing inputs only when you have verified product information.
4. Review the itemized estimate. Save it locally or export JSON/CSV for later use.
5. Use the enquiry handoff to edit a draft before submitting. An estimate is not a quote or confirmation of product availability.

## View offers and guides

Offers show only active published database records. Coupons are available only when configured on a published offer. Painting guides show an empty state when none are published.

## Contact the store

The confirmed store phone numbers are **7010499526** and **9123501787**. Use the address displayed on the Contact page. The enquiry form confirms only after the API reports successful persistence. WhatsApp or map actions appear only when their settings are configured; do not assume a phone number is WhatsApp-enabled.

## Accessibility and 3D scenes

Keyboard users can navigate menus, filters, forms and scene controls. Reduced-motion settings and unavailable WebGL keep the page's text, buttons and static artwork usable. Drag interactive 3D objects with a pointer; on a touch screen, bring the scene into view before dragging.

## Owner and administrator workspace

Authorized staff can open `/admin/login` and sign in with their assigned username and password. See the [owner and administrator guide](ADMIN_USER_GUIDE.md) for module instructions and current limitations. Dashboard figures come from database records; unconfigured booking, loyalty and stock information is shown as unavailable instead of being estimated.
