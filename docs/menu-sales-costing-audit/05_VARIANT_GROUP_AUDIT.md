# 05 — Seven Parent-Dish Variant Groups Audit

> **Source:** PostgreSQL `products`, `categories`, `outlet_product_settings`, `product_material_costs`, and November 2026 `sales_order_items` (`43` matching products across the 7 groups).

## 1. Structural Findings

- **No formal parent/child relationship**: All 43 variants are independent `products` rows grouped only by naming convention (e.g., `French Fries`, `Gobi Manchurian Dry`, `Gobi Manchurian (Gravy)`).
- **Order-type separation**: Dine-in/base, `[D]` Delivery, and `[T]` Takeaway are separate sellable `products` rows with their own `product_code`, `petpooja_short_code`, selling price, and material cost.
- **Petpooja Item IDs**: `0 / 43` have `outlet_product_settings.petpooja_item_id` populated.

## 2. Summary by Group

1. **French Fries**: Separate sellable rows for Regular/Cheesy and `[D]`/`[T]` variants.
2. **Gobi Manchurian**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.
3. **Paneer Manchurian**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.
4. **Mushroom Manchurian**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.
5. **Gobi Chilli Garlic**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.
6. **Paneer Chilli Garlic**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.
7. **Mushroom Chilli Garlic**: Separate sellable rows for Dry / Gravy and `[D]`/`[T]` variants.

