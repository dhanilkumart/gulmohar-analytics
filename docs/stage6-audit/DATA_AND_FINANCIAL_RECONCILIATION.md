# Data and Financial Reconciliation Audit (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Read-only financial formula, aggregation, and reconciliation audit of `gulmohar-analytic-dashboard`

---

## 1. Verified Financial Formulas

| Metric | Formula & Source | Notes |
|---|---|---|
| **Gross Food Margin** | `netSales - foodCost` (`src/lib/analytics/profitability.ts:getGrossFoodMargin`) | Returns `null` if either input is `null`. |
| **P&L Gross Profit** | `netSales (SUM(SalesOrder.coreTotal)) - actualConsumption (SUM(MonthlyConsumptionEntry.amount))` (`src/lib/analytics/pl.ts:calculatePlMetrics`) | Returns `null` if either input is missing. |
| **P&L Estimated Operating Result** | `grossProfit - operatingExpenses (SUM(OperatingExpenseEntry.amount))` (`src/lib/analytics/pl.ts:calculatePlMetrics`) | Returns `null` if `operatingExpenses` is missing. Purchases and Breakage are reference-only and **not** subtracted. |
| **Estimated Operational Contribution** | `netSales - foodCost - wastageCost - breakageCost - operatingCosts` (`src/lib/analytics/operational-contribution.ts:getEstimatedOperationalContribution`) | Returns `null` if `netSales === null`, `foodCost === null`, `!wastageSummary.isComplete`, or `!breakageSummary.isComplete`. |
| **Net Profit** | Not computed or labeled anywhere | Compliant with `mock_data/business-rules.md`. |
| **Consumption %** | `(totalConsumption / totalSales) * 100` (`src/lib/analytics/purchases-expenses.ts:calculateConsumptionPercentage`) | Uses `SUM(SalesOrder.coreTotal)` for `status = 'Success'`; returns `null` if `totalSales <= 0`. |
| **Wastage Cost** | `wastedQuantity * PreparationItem.standardCost` (`/api/dashboard/wastage`, `/api/operator/wastage`) | `getLiveWastagePreparationMetrics` (`live-wastage-prep.ts:132,168`) coerces `estimatedCost ?? 0`, whereas `getWastageCostSummary` (`wastage.ts:38`) preserves `isComplete`. |
| **Material Cost Effective Date** | Latest `(effectiveFrom, createdAt)` where `effectiveFrom <= targetDate` (`src/lib/analytics/menu-cost.ts:resolveApplicableDishCost`) | Returns `null` for dates prior to `2026-11-01`. |

---

## 2. Reconciliation & Calculation Findings

1. **Net Sales Definition Mismatch (`src/lib/data/sales.ts` vs `src/lib/analytics/pl.ts`)**:
   - `getSales` (`src/lib/data/sales.ts:86-93`) maps `gross_amount = order.coreTotal` and `net_amount = order.totalAmount` (which in Petpooja includes GST & charges). Consequently, Executive Dashboard, Sales, and Reports display GST-inclusive `totalAmount` as "Net Sales", whereas `getMonthlyPlOverview` (`pl.ts:65`) and `getPurchasesConsumptionOverview` (`purchases-expenses.ts:81`) use `coreTotal` (Excl. GST).
2. **Material Cost Disconnection (`Product.foodCost` vs `ProductMaterialCost`)**:
   - `scripts/import-petpooja-menu-cost.ts` writes to `ProductMaterialCost` without updating `Product.foodCost`.
   - `summary.ts` (`getFoodCost`) reads `Product.foodCost` only and returns `null` for the entire range if even one unmapped or uncosted item is sold.
   - `getProductProfitability` (`src/lib/analytics/profitability.ts`) attempts to read `ProductMaterialCost` but fails due to the UUID vs `productCode` mismatch.
3. **Mixed-Unit Aggregation in `getLiveWastagePreparationMetrics` (`src/lib/analytics/live-wastage-prep.ts:174-177`)**:
   - `overallWastagePercentage` sums `preparedQuantity` and `wastedQuantity` across mixed units (`kg`, `litre`, `portion`).
4. **Double-Counting Check**:
   - **Purchases vs Consumption:** No double-counting in `pl.ts` (`MonthlyPurchaseEntry` is reference-only; only `MonthlyConsumptionEntry` is subtracted).
   - **Operating Expenses:** `summary.ts` deducts `foodCost + wastageCost + breakageCost + OperatingExpenseEntry`, and `pl.ts` deducts `actualConsumption + OperatingExpenseEntry`. Entering food purchases or breakage replacements into `OperatingExpenseEntry` would double-count.

