# Product and Digital Catalogue management

## Access

Open [local administration](http://localhost:5173/admin/login) and sign in privately. Existing permissions determine which tools appear.

| Task | Permission |
| --- | --- |
| View product records, brands and categories | `catalog:read` |
| Add, edit, import, archive or publish products and manage variants | `products:write` |
| Upload and associate images | `media:write` |
| Link verified shades | `colours:write` |
| Record stock movements | `inventory:write` |
| Manage Digital Catalogue settings and publication | `settings:write` |
| Review administrative events | `audit:read` |

The owner and administrator have these permissions. A product manager can import and manage products but cannot publish catalogue settings or upload media under the existing policy. Use an authorized operator for each step.

## Add a product

1. In **Products**, select **New product** or follow the [bulk import guide](BULK_PRODUCT_IMPORT_GUIDE.md).
2. Enter the owner-approved name and unique lowercase URL slug. Choose the active category and brand by name. Each choice also shows its stable database slug. Use the shop SKU only when assigned.
3. Add verified descriptions, surface and finish information. Enter confirmed pack sizes one per line. Use a manufacturer data sheet for coverage, number of coats and application conditions. Preserve units and any range. The calculator requires an unambiguous rate to fill in coverage automatically.
4. Use **Price in INR** only for a selling price confirmed by the owner. A base product price does not establish a price per litre or per pack. Leave missing prices blank.
5. Keep **Publication status** on **Draft** and save. Find the record ID in **Products**. Reopen the record to add variants and manufacturer documents.

## Attach images and verified colours

- In **Media library**, choose **Product image**. Upload a permitted JPEG, PNG or WebP up to 5 MB and 16 megapixels. Supply descriptive alternative text, choose Product or Product variant and enter its record ID. Use the primary-image option or set display order. Verify the upload and association confirmation separately.
- The server checks decoded image content and converts it to WebP. A public reference makes the linked image accessible. Keep confidential material out of the media library.
- In the product editor, use **Add variant** for an actual pack, colour or finish combination. A published variant needs a published parent, SKU, package size and verified price. Keep incomplete variants in draft. Use only documented shade codes.
- Under **Colours**, associate verified manufacturer shades with the correct product IDs. Check the manufacturer and range before publishing a shade. Colour Studio and the Room Visualizer use these explicit relationships. A matching HEX value alone does not establish availability.

## Manage inventory

Enable **Track stock** only for the item being counted. In **Inventory**, choose **Adjust stock** and **Set verified quantity** for the opening count. Record the reason and confirm. Use increases or decreases only after the opening count is known. Review the history and verify the unit of measure. An unknown quantity stays unknown. Zero indicates a verified empty count.

## Publish and check

1. Reopen the product and expand **Preview product before publishing**. Check the description, packaging, coverage and price against the source.
2. Choose **Published**, save and select **Confirm publish** only after approval. Check the success message. A stale-version warning requires reloading and reviewing the new record before saving again.
3. Check the product detail link, brand filter, pack labels and available images on [Products](http://localhost:5173/products). The homepage shows up to four recently updated published products with active brands and categories. Compare products on the Products page. Check calculator units and any linked shade separately.
4. To withdraw a product across public listings, change its status to **Draft** or **Archived**. Review it before republishing. Excluding a product from the Digital Catalogue affects only that catalogue.

## Configure the Digital Catalogue

1. Open [Digital Catalogue administration](http://localhost:5173/admin/catalogue). Set the title and subtitle. For a custom cover, upload an authorized **Product image** in **Media library** without a target record, then enter its asset ID in **Cover media asset ID**. Clear the field for the original illustrated cover.
2. Choose **All published products, except exclusions** or **Only selected published products**. The first mode includes future published products. The second mode shows nothing until a product is selected. Search the published list and choose or exclude items. Use **Move up** to prioritize selections. Visitors can also choose their own sort order.
3. Add up to 24 named sections. Select an optional brand and category to define each collection. Reorder or remove sections as needed. Check the private preview, including the cover and paginated product order.
4. **Save catalogue draft** keeps the public version unchanged. To show the reviewed version, enable the public catalogue and choose **Publish catalogue**, then confirm. Check [the public catalogue](http://localhost:5173/catalogue) in a separate tab.
5. **Unpublish catalogue** withdraws the catalogue listings. Product publication is independent. To restore a previous arrangement, re-enter the approved selections, review the preview and publish again. The audit history records actions and versions. It does not store a complete undo snapshot.
