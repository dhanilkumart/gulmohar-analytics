# Petpooja Order API Mapping Audit (Updated)

**Sources:** `docs/archive/petpooja-data.md` and `gulmohar_analytics.sales_order_items` (`319,498` rows).

## 1. How Petpooja Represents Variations (`OrderItem`)
- Petpooja `Get Orders` **flattens selected variations into `OrderItem.name`** (and gives each variation its own `OrderItem.itemid`, `OrderItem.itemcode`, and `OrderItem.price`):
  - `French Fries (Regular)`, `French Fries (Cheesy)`, `French Fries [D] (Regular)`, `French Fries [D] (Cheesy)`
  - `Gobi Manchurian (Dry)`, `Gobi Manchurian (Gravy)`, `Gobi Manchurian (Gravy) [D]`, `Gobi Manchurian (Gravy) [T]`
- `OrderItem.addon` is `[]` and `OrderItem.specialnotes` holds kitchen instructions (e.g., `"Jain"`), not variation selections.

## 2. Historical Mapping Reliability
- **Safe Exact Match:** Items whose `item_name` (and `order_type`) uniquely matches one sellable `Product` (including explicit variant names like `French Fries (Cheesy)` or `Gobi Manchurian (Gravy)`).
- **Ambiguous – Manual Review:** Items like bare `Gobi Manchurian` (`643` rows in `sales_order_items`) where no `(Dry)`/`(Gravy)` suffix is present in the historical `item_name`. **Do not auto-map.**
- **Unmatched:** Items not present in `Gulmohar Menu(1).csv` (e.g., discontinued items or legacy `[d]`/`[T]` casing). **Leave `productId = NULL`.**
