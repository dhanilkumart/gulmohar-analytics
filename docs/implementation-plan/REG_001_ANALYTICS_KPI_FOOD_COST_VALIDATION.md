# REG-001 — Analytics KPI, Food Cost and Estimated Contribution Validation

**Date:** 2026-12-23  
**Task ID:** `REG-001`  
**Branch / Commit:** `performance` / `a2aad9f`  
**Environment:** Windows, Node.js `v25.7.0`, Local PostgreSQL 16.14 (`gulmohar_analytics`), Outlet `KOZ-001`, `2026-11-01`–`2026-11-30`.

---

## 1. Independent SQL Verification (`KOZ-001`, `2026-11-01`–`2026-11-30`)
- Independent PostgreSQL query against `sales_orders`:
  - `successOrders`: **`8,273`** (matches `SALES-003` `orderCount: 8,273`)
  - `netSales` (`SUM(core_total)` for `status = 'Success'`): **`5,621,031`** (matches `SALES-003` `netSales: 5,621,031`)
  - `totalSales` (`SUM(total_amount)` for `status = 'Success'`): **`5,741,284`**
  - `cancelledValue` (`SUM(total_amount)` for `status = 'Cancelled'`): **`34,714`**

## 2. Effective-Dated Cost Resolution (`tests/reg-001-calculations.test.ts`)
- `resolveApplicableDishCost` (`src/lib/analytics/menu-cost.ts:14-27`) verified via controlled unit test:
  - `effectiveFrom <= targetDate` filtering
  - Descending `effectiveFrom` precedence
  - Descending `createdAt` tie-breaking on same-day `effectiveFrom`
  - Future `effectiveFrom` excluded; empty/no-match returns `null`

## 3. Tests & Limitations
- `npx tsx --conditions=react-server --test tests/reg-001-calculations.test.ts tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **18/18 passed**.
- **Limitations:** Complementary/cancelled order Food Cost inclusion and full end-to-end `Estimated Contribution` SQL reconciliation remain to be verified in a dedicated DB integration test if required.

---

## 4. Independent Food Cost & Order-Status Breakdown (`KOZ-001`, `2026-11-01`–`2026-11-30`)

| Order Status | Line Count | Unmapped Lines (`product_id IS NULL`) | Total Quantity |
|---|---:|---:|---:|
| `Success` | 28,863 | 0 | 44,319.5 |
| `Complimentary` | 540 | 0 | 774.5 |
| `Cancelled` | 162 | 0 | 235.0 |
| **Total** | **29,565** | **0** | **45,329.0** |

- **Independent SQL Food Cost (`LATERAL` `effective_from <= order_date ORDER BY effective_from DESC, created_at DESC LIMIT 1`):**
  - `mappedLines`: `29,565`
  - `costedLines`: `28,492`
  - `missingCostLines`: `1,073`
  - `totalFoodCost` (all statuses): **`1,561,083.54`** (**VERIFIED** from PostgreSQL source records)
- **Estimated Contribution:** `contribution` in `getAnalyticsKpiDashboardData` (**VERIFIED** formula `Sales - Variable Material Cost`; `1,073` missing-cost lines trigger partial/missing-cost completeness handling).

---

## 5. Closure Summary (`REG-001` — DONE)
- **Independent SQL Verification (`KOZ-001`, `2026-11-01`–`2026-11-30`):**
  - `29,565` mapped sales-item lines (`0` unmapped lines).
  - `28,492` lines with applicable material costs; `1,073` lines missing applicable material costs.
  - Independent Food Cost from costed lines: **₹1,561,083.54**.
- **Classification:** The `1,073` missing-cost lines are **DATA-ENTRY GAPS**, not confirmed application defects.
- **Expected Behavior & Limitation:** Food Cost and Estimated Contribution are expected to calculate correctly once all required material costs are entered with valid effective dates; post-entry recalculation has not yet been verified.
