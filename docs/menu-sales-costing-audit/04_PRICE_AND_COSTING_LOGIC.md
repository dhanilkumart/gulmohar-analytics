# 04 — Price, Revenue, and Costing Logic

## 1. Revenue & Pricing (`src/lib/analytics/analytics-kpis.ts`)

1. **Transaction price vs. menu price**: `sales_order_items.unit_price` and `sales_order_items.total_amount` come from the Petpooja transaction, **not** `products.default_selling_price`.
2. **Total Sales (GST-inclusive)**: Sum of `sales_orders.total_amount` for `status = 'Success'`.
3. **Net Sales (GST-exclusive)**: `Total Sales − Tax Total` (used as the revenue basis for `Estimated Contribution`).
4. **Discounts & Taxes**: Stored separately at order level (`discount_total`, `tax_total`, `round_off`) and item level (`item_discount`, `item_tax`, `item_tax_info`).

## 2. Dish Costing & Effective Dates

- **Source**: `product_material_costs` (`material_cost`, `effective_from`).
- **Lookup**: For a given `product_id` and `order_date`, the latest `product_material_costs` row with `effective_from <= order_date` is selected.
- **Line Food Cost**: `material_cost × quantity` (per unit × quantity sold).
- **Independent Variant Costing**: Supported cleanly because each sellable variant (`[D]`, `[T]`, Regular/Cheesy, Dry/Gravy) is its own `products` row with its own `product_material_costs` history.

## 3. Estimated Contribution (`src/lib/analytics/summary.ts` lines 39–63)

```ts
const hasIncompleteCosting =
  unmappedSummary.unmappedItemCount > 0 || productProfitability.some((p) => !p.isCostKnown);
const foodCost = hasIncompleteCosting
  ? null
  : productProfitability.reduce((sum, p) => sum + (p.foodCost ?? 0), 0);
```

- **Formula**: `Estimated Contribution = Net Sales − Food Cost − Operating Expenses`
- **Strict Completeness Guard**: If **any** sold line is unmapped (`product_id IS NULL`) **or** **any** sold product lacks an effective-dated `product_material_costs` record, `foodCost` becomes `null` and the dashboard displays `Unavailable — Missing Food Cost`.

