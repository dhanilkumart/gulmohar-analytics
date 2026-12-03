# Profitability Analysis Audit

**Status:** Read-only audit of `src/app/dashboard/profitability/page.tsx` and `src/lib/analytics/profitability.ts`.

## 1. Existing Features & Formulas
- **Per-Product Aggregation (`getProductProfitability(range, scope)`):**
  - Reads `getSaleItemsInRange(range, scope)` (`sales_order_items` joined with `sales_orders` where `status = 'Success'`) and `getProductsFromDatabase(scope)`.
  - **Revenue:** `SUM(sales_order_items.total_amount)` per `productId`.
  - **Food Cost (`getFoodCost`):** `quantitySold * product.food_cost`. Returns `null` if `product.food_cost` is `null` (never coerces missing cost to `0`).
  - **Gross Margin (`getGrossFoodMargin`):** `revenue - foodCost` (`null` if `foodCost` is `null`).
  - **Margin %:** `(grossMargin / revenue) * 100` (`null` if `grossMargin` is `null`).
- **Menu Engineering / Classification (`classifyProducts`):**
  - Precedence: `Loss-Making` (`grossMargin < 0`) > `High Sales / Low Margin` > `Low Sales / Low Margin` > `Other`.
- **UI:** `ProfitabilityMatrixChart`, `ProfitabilityClassificationTable`, `ProductProfitabilityTable`, and `MetricCard` KPIs in `src/app/dashboard/profitability/page.tsx`.

## 2. Identified Issues & Gaps
1. **Not Effective-Dated:** `getProductProfitability()` uses `Product.food_cost` (latest snapshot) instead of `ProductMaterialCost` (`resolveApplicableDishCost()` in `src/lib/analytics/menu-cost.ts`) for the transaction's `orderDate`.
2. **Unmapped POS Items Excluded:** `if (!product) continue;` skips all `sales_order_items` where `product_id IS NULL` (currently `319,498` historical rows until mapped).
3. **No Dish-Level Contribution vs. Gross Margin Distinction:** Uses `grossMargin` (`revenue - foodCost`), which is appropriate for dish-level profitability.

