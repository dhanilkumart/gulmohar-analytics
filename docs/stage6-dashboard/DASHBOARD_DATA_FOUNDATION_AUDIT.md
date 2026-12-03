# Main Analytical Dashboard Data Foundation Audit (Stage 6B)

**Audit Date:** 2026-12-03  
**Route Inspected:** `/dashboard` (`src/app/dashboard/page.tsx` — `DashboardOverviewPage`)  
**Scope:** Read-only data foundation audit of all 14 widgets on the Main Analytical Dashboard.

---

## 1. Dashboard Overview

`/dashboard` (`src/app/dashboard/page.tsx`) is a Next.js App Router Server Component (`DashboardOverviewPage`) that parses global date-range parameters (`parseGlobalRangeParams`), resolves outlet scope (`getDashboardSalesScope()`), and calls `getExecutiveDashboardData(range, scope)` (plus `getPreparationTrend(range, "day", scope)`). It renders **14 analytical widgets** across 5 visual rows.

---

## 2. Complete Widget Inventory (14 Widgets)

| # | Widget | Component | Data Function | Actual Data Source | Status |
|---|---|---|---|---|---|
| 1 | **Net Sales (KPI)** | `MetricCard` | `getOperationalContributionForRange` -> `getSalesInRange` -> `getNetSales` | PostgreSQL (`SalesOrder.totalAmount`) | **Implemented (Requires Correction)** — uses GST-inclusive `totalAmount` |
| 2 | **Orders (KPI)** | `MetricCard` | `getSalesSummary` | PostgreSQL (`SalesOrder` count, `status = 'Success'`) | **Implemented & Verified** |
| 3 | **Food Cost (KPI)** | `MetricCard` | `getOperationalContributionForRange` -> `getFoodCost` | PostgreSQL (`SalesOrderItem` + `Product.foodCost`) | **Implemented (Requires Correction)** — ignores `ProductMaterialCost` |
| 4 | **Wastage (KPI)** | `MetricCard` | `getWastageInRange` -> `getWastageCost` | `DATA_SOURCE`-gated (defaults to `mock_data/wastage.json`) | **Partially Implemented / Mock-Default** |
| 5 | **Est. Operational Contribution (KPI)** | `MetricCard` | `getOperationalContributionForRange` -> `getEstimatedOperationalContribution` | Mixed (PostgreSQL + Mock + unscoped `OperatingExpenseEntry`) | **Implemented (Requires Correction)** — missing outlet scope on `getOperatingCostsInRange` |
| 6 | **Sales Performance Chart** | `SalesPerformanceChart` | `getSalesTrend` + `getOrdersTrend` | PostgreSQL (`SalesOrder`) | **Implemented (Requires Correction)** — GST-inclusive `totalAmount` |
| 7 | **Category Performance Chart** | `CategoryPerformanceChart` | `getProductProfitability` + `getCategoriesFromDatabase` | PostgreSQL (`SalesOrderItem`, `Product`, `Category`) | **Implemented & Verified** |
| 8 | **Top Performing Items** | `TopPerformingItems` | `getProductProfitability` | PostgreSQL (`SalesOrderItem`, `Product`, `ProductMaterialCost`) | **Implemented & Verified** (after Stage 6A UUID fix) |
| 9 | **Items Needing Attention** | `ItemsNeedingAttention` | `getLossMakingProducts` + `getHighSalesLowMarginProducts` | PostgreSQL (`ProductProfitability`) | **Implemented & Verified** |
| 10 | **Food Prep & Wastage** | `FoodPrepWastageChart` | `getPreparationVsSoldVsWasted` | Mixed (`PreparationLog` DB + `PreparationItem` + `SalesOrderItem`) | **Partially Implemented** — `PreparationItem` has no FK to `Product` |
| 11 | **Prepared vs Sold Trend** | `PreparedVsSoldTrendChart` | `getPreparationTrend` | Mixed (`PreparationLog` + `WastageRecord` + `SalesOrderItem`) | **Partially Implemented** |
| 12 | **Manpower Overview** | `ManpowerOverview` | `getAttendanceInRange`, `getAttendanceSummary`, `getDepartmentManpower` | **Mock / Hardcoded** (`mock_data/attendance.json`, `mock_data/employees.json`) | **Mock / Hardcoded** |
| 13 | **Breakage Summary** | `BreakageSummary` | `getBreakageInRange`, `getBreakageCost`, `getHighestCostBreakageDepartment` | `DATA_SOURCE`-gated (defaults to `mock_data/breakage.json`) | **Partially Implemented / Mock-Default** |
| 14 | **Management Attention** | `ManagementAttention` | `getHighSalesLowMarginProducts` + `getDepartmentManpower` | Mixed (PostgreSQL products + Mock employees/departments) | **Partially Implemented** |

**Summary Counts:** 14 widgets total — **4** Database-backed & verified, **4** Database-backed requiring correction, **5** Partially implemented / `DATA_SOURCE`-gated, **1** Purely Mock/Hardcoded (`ManpowerOverview`).

---

## 3. Data Source & Database Mapping

- **PostgreSQL-backed:** `SalesOrder` (`orderDate`, `status`, `coreTotal`, `totalAmount`, `outletId`), `SalesOrderItem` (`productId`, `quantity`, `totalAmount`), `Product` (`id`, `productCode`, `foodCost`, `menuType`, `variationName`, `defaultSellingPrice`), `ProductMaterialCost` (`productId`, `materialCost`, `effectiveFrom`), `Category`, `OperatingExpenseEntry` (`amount`, `expenseDate`), `PreparationLog`, `WastageRecord`, `BreakageRecord`.
- **`DATA_SOURCE`-gated (defaults to `"mock"` in `src/lib/data/reader.ts:29`):** `getWastage()`, `getBreakage()`, `getDepartments()`.
- **Always Mock (`mock_data/*.json`):** `getAttendance()` (`attendance.json`), `getEmployees()` (`employees.json`).

---

## 4. Current Calculation Formulas

- **Net Sales (Dashboard):** `SUM(SalesOrder.totalAmount)` via `getSales()` (`src/lib/data/sales.ts:86-93`), which is **GST-inclusive** (unlike `pl.ts` which uses `coreTotal` Excl. GST).
- **Food Cost (KPI):** `SUM(item.quantity * Product.food_cost)` via `getFoodCost()` (`src/lib/analytics/profitability.ts`). Returns `null` if any sold item is unmapped or lacks `Product.food_cost`.
- **Est. Operational Contribution:** `netSales - foodCost - wastageCost - breakageCost - operatingCosts` (`src/lib/analytics/operational-contribution.ts`). Returns `null` if any component is incomplete.
- **Wastage % (Prep Card):** `(totalWasted / totalPrepared) * 100` when `preparationUnits.size === 1 && totalPrepared > 0`, else `null` (`—`).
- **Gross Profit / Margin (Product Widgets):** `revenue - foodCost` using `resolveApplicableDishCost()` (`2026-11-01` effective date).

---

## 5. Date & Outlet Filtering Assessment

- **Date Range:** `parseGlobalRangeParams` applies `range` (`from`..`to`) and optional `previousRange` to all 14 widgets except `getDepartmentManpower(scope)` (current headcount).
- **Outlet Scope:** `getDashboardSalesScope()` is passed to sales, profitability, preparation, wastage, and breakage functions, **except**:
  1. `getOperatingCostsInRange(range)` in `getOperationalContributionForRange()` (`src/lib/analytics/summary.ts:40`) **omits `scope?.outletId`**, summing operating expenses across all outlets.
  2. `getAttendanceInRange(range)` reads `mock_data/attendance.json` without outlet filtering.

---

## 6. Missing-Data Handling

- `getOperationalContributionForRange` returns `null` for `foodCost` and `contribution` when any sold item lacks `Product.foodCost` or is unmapped, and `MetricCard` renders `—`.
- `preparationWastagePct` returns `null` (`—`) when units are mixed (`preparationUnits.size !== 1`).
- `ManpowerOverview` and `BreakageSummary` silently fall back to mock data when `DATA_SOURCE` is unset.

---

## 7. Mock-Data Dependencies

- `ManpowerOverview` (`mock_data/attendance.json`, `mock_data/employees.json`)
- `Wastage` KPI & `BreakageSummary` (`mock_data/wastage.json`, `mock_data/breakage.json` when `DATA_SOURCE` is unset / `"mock"`)
- `ManagementAttention` (`departmentsOverBenchmark` from `getDepartmentManpower`)

---

## 8. Financial Consistency Issues

1. **GST-Inclusive vs GST-Exclusive Net Sales:** `/dashboard` reports `SalesOrder.totalAmount` (GST-inclusive) as "Net Sales", whereas `/dashboard/pl` reports `SalesOrder.coreTotal` (GST-exclusive).
2. **`Product.foodCost` vs `ProductMaterialCost`:** `getOperationalContributionForRange` -> `getFoodCost` reads `Product.foodCost` (not populated by the `2026-11-01` import), while `getProductProfitability` reads `ProductMaterialCost`.
3. **Unscoped Operating Expenses:** `getOperationalContributionForRange` sums `OperatingExpenseEntry` across all outlets.

---

## 9. Widget-Level Implementation Readiness

- **Ready:** Orders KPI, Category Performance Chart, Top Performing Items, Items Needing Attention.
- **Needs Correction:** Net Sales KPI, Food Cost KPI, Est. Operational Contribution KPI, Sales Performance Chart.
- **Partial / Mock-Dependent:** Wastage KPI, Food Prep & Wastage, Prepared vs Sold Trend, Manpower Overview, Breakage Summary, Management Attention.

---

## 10. Prioritised List of Required Corrections

1. **P0 — Outlet Scope in `getOperationalContributionForRange`:** Pass `scope?.outletId` to `getOperatingCostsInRange(range, scope?.outletId)`.
2. **P0 — Net Sales Definition Alignment:** Standardize `getSales()` / `getNetSales()` on `coreTotal` (Excl. GST) or clearly label `totalAmount` vs `coreTotal` consistently with `/dashboard/pl`.
3. **P1 — Food Cost KPI Alignment:** Update `getFoodCost` (or `summary.ts`) to use effective-dated `ProductMaterialCost` (respecting `2026-11-01`) with partial-coverage disclosure.
4. **P1 — `DATA_SOURCE` Consistency:** Ensure Wastage and Breakage readers on `/dashboard` use PostgreSQL in production (`DATA_SOURCE=database`).
5. **P2 — Manpower & Prep-Product Link:** Wire `ManpowerOverview` to `getLiveManpowerOverview` (when ready) and add optional `PreparationItem -> Product` mapping for sell-through.

---

## 11. Recommended Implementation Order

1. Fix `getOperatingCostsInRange` outlet scoping in `src/lib/analytics/summary.ts`.
2. Align Net Sales (`coreTotal` vs `totalAmount`) across `src/lib/data/sales.ts` and `src/lib/analytics/pl.ts`.
3. Align `getFoodCost` in `src/lib/analytics/summary.ts` with `ProductMaterialCost`.
4. Verify `DATA_SOURCE=database` behavior for Wastage and Breakage on `/dashboard`.

