# Petpooja ID, Menu Category Duplicates & Cost Mapping Audit

**Audit Date:** 2026-12-07
**Branch:** `dev`
**Scope:** Read-only audit of Menu Cost `Petpooja ID` column, duplicate categories, and November 1, 2026 `Nei Masala Dosa` mapping & costing.

---

## 1. Executive Summary

1. **Menu Cost `Petpooja ID` (`Not matched`):** The column displays `OutletProductSetting.petpoojaItemId`, which is `null` because the Petpooja Menu CSV has no `itemid` column. It does **not** mean sales are unmapped — sales match via `Product.productCode` (`PP-*`) and exact dish name + channel.
2. **Duplicate Categories:** PostgreSQL contains **49** `Category` rows for **26** distinct names (**23** duplicate pairs: legacy `CAT-xxxx` rows with `0` products vs. `PP-*` rows holding the imported products). Selecting a `CAT-xxxx` row in `MenuCostDashboard` filters by `categoryId` and returns `0` products.
3. **Nov 1 `Nei Masala Dosa`:** All **101** units sold/complimentary on `2026-11-01` are mapped to `PP-215`, `PP-180_[d]`, and `PP-215_[T]` with effective material cost `₹42.83`/unit (`2026-11-01`).

---

## 2. Petpooja ID Column (`src/components/dashboard/menu-cost-dashboard.tsx`)

- **UI:** `MenuCostDashboard` (`menu-cost-dashboard.tsx:278`) renders `item.petpoojaItemId ?? "Not matched"`.
- **API / Query:** `GET /api/dashboard/menu-cost` → `getMenuCostOverview()` (`src/lib/analytics/menu-cost.ts`) reads `OutletProductSetting.petpoojaItemId`.
- **Root Cause:** The Petpooja Menu CSV (`Gulmohar Menu.csv`) only provides `Short_Code` (imported into `Product.productCode` as `PP-<Short_Code>`), not Petpooja's internal `itemid`. Therefore `OutletProductSetting.petpoojaItemId` is `null` on imported rows.
- **Recommended UI Improvement:** Distinguish `"Petpooja ID: Not stored"` from `"Sales Mapping"` and `"Dish Cost"`.

---

## 3. Category Duplicate Database Audit

- **Total `Category` rows:** **49** (`26` distinct normalized names, **23** duplicate pairs).
- **Cause:** Earlier seed/UI created `CAT-xxxx` categories (e.g., `CAT-3329` `Biryani` with `0` products, `CAT-1624` `Dosa` with `0` products, `CAT-4067` `Breakfast` with `1` product `DISH-509169`), while `import-petpooja-menu-cost.ts` created `PP-<NAME>` categories (`PP-BIRYANI` with `7` products, `PP-DOSA` with `74` products, `PP-BREAKFAST` with `33` products).
- **Why Selecting Duplicates Shows Empty List:** `MenuCostDashboard` (`menu-cost-dashboard.tsx:149, 288`) binds `Category.id` as the `<Select>` value and filters `item.categoryId === categoryFilter`. Selecting the `CAT-xxxx` UUID matches `0` products.
- **Recommended Correction:**
  1. **Database:** Reassign `DISH-509169` (or delete it as planned) and safely remove the `23` empty `CAT-xxxx` duplicate `Category` rows; add a case-insensitive unique constraint on `(organizationId, LOWER(TRIM(name)))` if appropriate.
  2. **Frontend:** Deduplicate or hide unused categories only after DB cleanup.

---

## 4. November 1, 2026 `Nei Masala Dosa` Reconciliation

| Product | Code | Status | Rows | Qty | Net Sales (Excl. GST) | Unit Cost | Material Cost | Est. Contribution |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Nei Masala Dosa | `PP-215` | `Success` | 53 | 71 | ₹10,590.00 | ₹42.83 | ₹3,040.93 | ₹7,549.07 |
| Nei Masala Dosa | `PP-215` | `Complimentary` | 1 | 5 | ₹0.00 (excluded) | ₹42.83 | ₹214.15 | −₹214.15 |
| Nei Masala Dosa [D] | `PP-180_[d]` | `Success` | 15 | 19 | ₹3,108.87 | ₹42.83 | ₹813.77 | ₹2,295.10 |
| Nei Masala Dosa [T] | `PP-215_[T]` | `Success` | 2 | 6 | ₹900.00 | ₹42.83 | ₹256.98 | ₹643.02 |
| **Total** | | | **71** | **101** | **₹14,598.87** | **₹42.83** | **₹4,325.83** | **₹10,273.04** |

- **Costing Connection:** `SalesOrderItem.productId` → `Product.id` → `ProductMaterialCost.productId` (`₹42.83`, effective `2026-11-01`). Missing `OutletProductSetting.petpoojaItemId` does **not** block cost retrieval when `SalesOrderItem.productId` is populated.
