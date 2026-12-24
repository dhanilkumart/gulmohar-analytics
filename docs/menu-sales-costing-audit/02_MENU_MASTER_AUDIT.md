# 02 — Menu Master Audit (`Ashirvad Gulmohar Restaurant`)

> **Source:** Live PostgreSQL `products`, `outlet_product_settings`, `product_material_costs`, and `categories` as of `2026-12-08` (after removal of 4 test-org products).

## 1. Summary Metrics

| Metric | Count |
|---|---:|
| Total products | **696** |
| Active products | **696** |
| Inactive products | **0** |
| Duplicate normalized dish names | **0** |
| Duplicate `product_code` | **0** |
| Duplicate `petpooja_short_code` | **0** |
| Missing `petpooja_short_code` | **0** |
| Missing `outlet_product_settings` row | **0** (`696 / 696` present) |
| Missing `outlet_product_settings.petpooja_item_id` | **696** (`0 / 696` populated) |
| Missing `default_selling_price` | **0** |
| Products with `product_material_costs` history | **653** (`43` missing cost history) |
| Delivery-named products (`[D]` / `[d]`) | **186** |
| Takeaway-named products (`[T]` / `[t]`) | **223** |

## 2. Key Observations

- **Clean product master**: Zero duplicate names, zero duplicate codes, zero missing short codes, and zero missing selling prices.
- **Channel representation**: Dine-in/base (`287`), Delivery `[D]` (`186`), and Takeaway `[T]` (`223`) are stored as separate sellable `products` rows with independent `product_code`s, `petpooja_short_code`s, selling prices, and material costs.
- **Primary data gaps**:
  1. `outlet_product_settings.petpooja_item_id` is `NULL` for all **696** products.
  2. **43** products in `products` have no `product_material_costs` records.

