# 03 — Petpooja Sales Reconciliation (November 1–30, 2026)

> **Source:** PostgreSQL `sales_orders` and `sales_order_items` for `2026-11-01` through `2026-11-30` (including synced Nov 28–30).

## 1. November 2026 Completeness & Totals

- **Date coverage**: `2026-11-01` to `2026-11-30` (all 30 calendar days present).
- **Total orders**: `8,471` (`8,273` `Success`, `198` non-success).
- **Total `Success` sales (GST-inclusive `total_amount`)**: `₹57,41,284.00`
  - `core_total`: `₹56,21,031.00`
  - `tax_total`: `₹2,24,986.52`
  - `discount_total`: `₹1,08,693.56`
  - `round_off`: `₹684.04`
- **Total `Success` sales lines**: `28,863` (`44,319.5` total qty, `487` distinct `item_name`s).
- **Lines with `petpooja_item_id` populated**: `4,637` (`16.07%`).
- **Lines with `petpooja_item_code` populated**: `4,637` (`16.07%`).
- **Unmapped lines (`product_id IS NULL`)**: **`60`** lines across **`34`** distinct `item_name`s.

## 2. Unmapped Items Reconciliation Summary

Of the **34** distinct unmapped `item_name`s (`60` lines) in November 2026:
- **Exact `products.name` match exists**: **32** distinct names (e.g., `Southindian Thali  (parcel)` → `PP-314`, `Veg Fried Rice [D]` → `PP-127_[d]`, `Veg Fried Rice [T]` → `PP-132_[T]`, `Nei Masala Dosa` → `PP-215`).
- **Spelling difference**: **1** (`Kallappam With Chettinadu Curry` vs `PP-576` `Kallapam With Chettinadu Curry`).
- **Missing from `products`**: **1** (`Paneer Polichadu (single)`, 1 line, qty `1`, `₹160.00`).

See [november_2026_unmapped_items.xlsx](file:///d:/Dhanil/Git%20Repositeries/gulmohar-analytic-dashboard/november_2026_unmapped_items.xlsx) for the complete 34-row export.

