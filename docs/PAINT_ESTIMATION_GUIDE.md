# Paint Estimation Guide

## Measure the area

Choose a mode in the calculator:

- **Single wall:** width × height × number of identical walls.
- **Room:** perimeter × wall height, with an optional ceiling. Room length, width and height are used.
- **Multiple walls / rooms:** enter each wall or room separately and add openings to each one.
- **Ceiling only:** length × width.
- **Direct area:** use a measured area when the surface is irregular or does not fit the room diagram.

Choose metres or feet before measuring. Door, window and other unpainted opening deductions take a width, height and count. The net area is gross surface area minus deductions. Deductions larger than the surface invalidate the calculation. For doors or windows that are themselves being painted, use direct area or a separate wall/surface estimate instead of deducting them.

## Estimate material quantity

For each material, enter its coverage from the product label or a reliable quotation:

`required quantity = net area × coats ÷ area covered by one unit × (1 + wastage percentage ÷ 100)`

The calculator never inserts a manufacturer coverage rate when the catalogue does not provide an explicit compatible unit. It accepts supported published product coverage only when the area unit and litre unit are explicit. Otherwise enter the label rate manually. Extra material lines require manual coverage and do not inherit a fabricated rate.

Paint and primer are calculated separately in litres. Additional material types are wall putty in kilograms and waterproofing/wood/metal coatings in litres. Additional material lines currently use the current net paintable area; adjust the base area with a dedicated estimate if only part of that surface receives the material.

## Pack and cost estimates

For a selected published product, the pack optimizer uses litre sizes recorded for that product only. A size such as `1 kg` is not treated as one litre. If the product has no published sizes, product pack optimization is unavailable. In manual mode the standard planning sizes are illustrative suggestions and do not confirm local stock.

Costs are calculated only from entered amounts. A labour rate is normalized per square metre, including when room dimensions are in feet. Tax is included only when configured by an administrator or entered by the customer. Product base prices are not converted into per-litre prices. Container-price estimates need a price for every recommended pack size.

The administrator can configure default wastage, labour rate, tax percentage and disclaimer in authorized Business Settings. Product records expose coverage, packaging and price fields. Administrators should enter only values supported by product data and retain the existing audit history.

## Review and share

Use **Print / Save PDF** to open the browser print dialog and choose Save as PDF. JSON and CSV downloads and local estimate saving are also available. WhatsApp opens a prepared summary only after the customer activates the link. **Get a Paint Quote** opens an editable contact enquiry draft and does not submit it automatically.

Room Visualizer selections continue to return through the existing HEX handoff. Colour Studio selections also transfer their name and HEX code. Digital colour is illustrative; confirm with a physical sample before purchase.

## Example

For a 5 m × 4 m room with 3 m walls, the gross wall surface is `2 × (5 + 4) × 3 = 54 m²`. A 2 m × 2 m opening subtracts `4 m²`, leaving `50 m²`. With two coats, a product label rate of `10 m²/L` and 10% extra allowance, the estimate is `50 × 2 ÷ 10 × 1.10 = 11 L`. This example demonstrates the formula; it is not a claim about any manufacturer's actual product.

All values are planning estimates, not quotations or guarantees of product compatibility, availability, stock, price, coverage or tax.
