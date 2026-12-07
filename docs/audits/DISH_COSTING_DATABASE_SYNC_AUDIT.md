# Dish Costing Page — Database Synchronisation & Table Behaviour Audit

**Audit Date:** 2026-12-06
**Route:** `/dashboard/menu-cost` (`Dish Costing` tab)
**Scope:** Read-only audit of `MenuCostDashboard`, `/api/dashboard/menu-cost`, and `src/lib/analytics/menu-cost.ts`.

---

## 1. Database Tables & Relationships

- `Product` (`products`) `N:1` `Category` (`categories`) via `categoryId`
- `Product` `1:N` `ProductMaterialCost` (`product_material_costs`) via `productId`
- `Product` `1:N` `OutletProductSetting` (`outlet_product_settings`) via `productId` + `outletId`

---

## 2. Column-to-Database Mapping (Dish Costing Tab)

| UI Column | Database Table & Field | Transformation / Notes |
|---|---|---|
| **Dish Name** | `Product.name` | Direct string |
| **Category** | `Category.name` | Joined via `Product.categoryId`; `"—"` if null |
| **Selling Price** | `OutletProductSetting.priceOverride ?? Product.defaultSellingPrice` | Formatted as `₹{sellingPrice.toFixed(2)}` |
| **Current Dish Cost** | `ProductMaterialCost.materialCost` | Resolved for `todayIstDateString()` via `resolveApplicableDishCost()` |
| **Action** | — | Opens Update/Add Cost dialog (`Update Cost` if `currentCost !== null`, else `Add Cost`) |

---

## 3. Data Loading Flow

`MenuCostDashboard` (`src/components/dashboard/menu-cost-dashboard.tsx`) → `GET /api/dashboard/menu-cost` (`src/app/api/dashboard/menu-cost/route.ts`) → `getMenuCostOverview(organizationId, outletId)` (`src/lib/analytics/menu-cost.ts`) → Prisma queries against PostgreSQL.

- **Inactive products:** Included in `getMenuCostOverview` (no `isActive: true` filter on `Product`).
- **Missing costs:** Products without `ProductMaterialCost` are displayed with `currentCost = null` (`"Not set"`).

---

## 4. Update Cost Write Flow

1. User submits the Update/Add Cost dialog in `MenuCostDashboard`.
2. Calls `POST /api/dashboard/menu-cost` with `action: "record_cost"`, `productId`, `materialCost`, `effectiveFrom`.
3. Calls `recordDishCost()` (`src/lib/analytics/menu-cost.ts:192`), which **inserts** a new `ProductMaterialCost` row and updates `Product.foodCost` when `effectiveFrom === todayIstDateString()`.
4. `MenuCostDashboard` re-fetches `GET /api/dashboard/menu-cost` to refresh the table and cost history.

---

## 5. Historical Cost Preservation

Existing `ProductMaterialCost` rows are **never overwritten**; each update appends a new row with `effectiveFrom` and `createdAt`. `resolveApplicableDishCost()` selects the latest `(effectiveFrom, createdAt)` where `effectiveFrom <= targetDate`.

---

## 6. Mock / Fallback / Caching Findings

- **Zero mock data or fallback:** `getMenuCostOverview()` and `recordDishCost()` read and write PostgreSQL directly via Prisma.

---

## 7. Existing Table Functionality & Limitations

The **Dish Costing** tab (`src/components/dashboard/menu-cost-dashboard.tsx:426-468`) uses raw `<Table>` instead of `DataTable`:
- **Search by dish name:** **Missing** (present on Menu Items and Cost History tabs, but absent on Dish Costing tab).
- **Sorting by column headers:** **Missing**.
- **Pagination:** **Missing** (renders all rows at once).
- **Serial numbers:** **Missing**.
- **Missing-cost filter:** **Missing** (shows `"Not set"` inline only).

---

## 8. Conclusion

The Dish Costing page is **genuinely database-connected** to PostgreSQL (`Product`, `Category`, `OutletProductSetting`, `ProductMaterialCost`), and **Update Cost** inserts new effective-dated `ProductMaterialCost` records while preserving full cost history. Its primary limitations are UI table features (missing search, sorting, pagination, and missing-cost filter on the Dish Costing tab).
