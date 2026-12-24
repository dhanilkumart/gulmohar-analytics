# 06 — Findings, Gaps, and Recommended Next Steps

## 1. Confirmed Blockers Preventing Reliable Monthly Contribution

1. **`outlet_product_settings.petpooja_item_id` is `NULL` for all 696 products** (High): Priority 1 of `PetpoojaResolver` never matches; `366` can be backfilled from `sales_order_items`, and `330` require a Petpooja menu API import.
2. **60 unmapped November 2026 sales lines (34 distinct names)** (High): Triggers `unmappedSummary.unmappedItemCount > 0`, forcing `Estimated Contribution` to `Unavailable — Missing Food Cost`.
3. **28+ sold products in November 2026 missing `product_material_costs`** (High): Triggers `productProfitability.some((p) => !p.isCostKnown)`, also forcing `Estimated Contribution` to `Unavailable — Missing Food Cost`.
4. **No Petpooja sync/pagination log table in PostgreSQL** (Medium): Completeness cannot be audited from DB sync metadata alone.
5. **No formal parent-dish grouping in `products`** (Low): Variants are independent rows; if parent-level rollups are needed later, an optional `parent_product_id` or `product_group` attribute can be added without changing sellable-item costing.

## 2. Recommended Next Steps (Ordered by Dependency)

1. **Backfill `outlet_product_settings.petpooja_item_id`** (366 unambiguous matches from `sales_order_items` + Petpooja menu API import for the remaining 330).
2. **Map the 60 unmapped November 2026 `sales_order_items`** (32 exact-name matches, 1 spelling variant `Kallappam` → `PP-576`, 1 new/mapped item `Paneer Polichadu (single)`).
3. **Add `product_material_costs` entries** (`effective_from <= 2026-11-01`) for the sold November products currently missing material costs.
4. **Re-verify `Estimated Contribution`** on the Analytics dashboard for November 2026 (`2026-11-01` – `2026-11-30`).

