# Import shop products as drafts

Use [Products](http://localhost:5173/admin/products) with an account that has `products:write`. The CSV importer creates new drafts only. It cannot update existing products, publish products, adjust stock or associate an image.

## Prepare the file

1. Select **Download CSV template**. The authenticated download contains only the header.
2. Keep the column order unchanged. Format SKU and pack labels as text to preserve leading zeros. Save as UTF-8 CSV with comma separators.
3. Include 1–100 product rows per batch, up to 24,000 bytes. Split larger files. Quote a field containing a comma or line break and double any quote inside it.
4. Include only products the owner confirms the shop carries. A manufacturer website alone does not establish shop availability.

| Column | What to enter |
| --- | --- |
| `name` | Required product name, 2–160 characters. Use distinct names within each brand. |
| `slug` | Required unique, stable URL identifier, 2–200 lowercase letters, numbers and single hyphens between words. |
| `sku` | Optional unique store SKU, up to 80 characters. |
| `brand_slug` | Required active brand identifier from the store. |
| `category_slug` | Required active category identifier from the store. |
| `description` | Optional approved plain text, up to 12,000 characters. |
| `pack_sizes` | Up to 20 distinct manufacturer pack labels, each up to 80 characters. Use a vertical bar between labels. |
| `price_inr` | Owner-confirmed selling price only. Use a non-negative number with up to nine integer digits and two decimal places. Omit currency signs and thousands separators. |
| `coverage` | Optional manufacturer coverage, including units and coat basis. Preserve any range and conditions. |
| `coverage_source` | Required with coverage. Use a public HTTPS manufacturer document or product URL without credentials. The importer checks URL structure. The operator must verify the document and figures. |
| `finish`, `surface_type` | Optional documented finish and intended surface. |

Leave unknown values blank. A blank price stays unknown. Zero is a supplied price. Do not put inventory quantities, customer data, login information, private links or spreadsheet formulas in the file.

## Reference identifiers

The local audit on 20 December 2026 found these active slugs. Check **Brands** and **Categories** again if a row fails validation.

| Brand | CSV value |
| --- | --- |
| Asian Paints | `asian-paints` |
| Berger Paints | `berger` |
| Nerolac | `nerolac` |
| Indigo Paints | `indigo` |
| Birla White | `birla-white` |
| Dr. Fixit | `dr-fixit` |

The eight category slugs are `interior-paints`, `exterior-paints`, `waterproofing`, `wood-coatings`, `metal-paints`, `putty-primers`, `brushes-tools` and `speciality-finishes`. Both putty and primer use the combined database category.

## Preview, confirm and review

1. Choose **Product CSV** and select **Validate and preview import**. The preview reads the store directories and checks existing products. It does not create records.
2. Correct every flagged row in the original file and select it again. A duplicate slug, SKU, or name within a brand blocks the batch. The check includes drafts and archived records. Edit an existing record separately when appropriate.
3. Review the names, references and supplied product data. Confirm that the owner authorized the products and that supplied prices and coverage are verified. Select **Import as drafts** once.
4. Check the number imported and filter **Products** by draft status. Review each product using the [product management guide](PRODUCT_MANAGEMENT_GUIDE.md). Publish only with authorization.
5. Operators with `audit:read` can search **Audit history** for `products_csv_imported`. The database audit includes actor, time, count, product IDs and a file-content digest. Raw CSV text is excluded.

## If a batch does not import

- Keep the header exact. Remove extra columns, invalid UTF-8, unclosed quotes, formula prefixes and duplicate pack labels.
- Refresh the preview after any edit. On commit the server revalidates the CSV, compares its digest and serializes imports in a transaction. An invalid row, duplicate, or failed audit write rolls the batch back.
- If the connection times out, check **Products** and **Audit history** before retrying. If the request size limit is reached after JSON encoding, split the file into smaller batches.
- If access is denied, sign in with an authorized role. If administrative schema verification fails, stop and have the database administrator verify the existing migration record and permissions. Do not change privileges or migration history from this workflow.
