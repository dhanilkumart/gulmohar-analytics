# P&L / Financial Overview Audit

**Status:** Read-only audit of `src/lib/analytics/operational-contribution.ts`, `src/lib/analytics/operating-costs.ts`, and `src/app/dashboard/page.tsx`.

## 1. Existing Financial Metrics & Sources
- **Net Sales (`getSalesSummary` in `src/lib/analytics/sales.ts`):** `SalesOrder` (`status = 'Success'`).
- **Estimated Operational Contribution (`getEstimatedOperationalContribution`):**
  - Formula: `netSales - foodCost - wastageCost - breakageCost - operatingCosts`.
  - Returns `null` if `netSales === null`, `foodCost === null`, `!isWastageCostComplete`, or `!isBreakageCostComplete`.
- **Operating Costs (`src/lib/analytics/operating-costs.ts`):**
  - **Issue:** Still reads from `mock_data/` fixtures (`getOperatingCosts()`), NOT from Stage 2 `OperatingExpenseEntry` in PostgreSQL!
- **Missing P&L Components:**
  - No dedicated P&L / Financial Overview page or API.
  - Stage 2 `MonthlyConsumptionEntry` (`monthly_consumption_entries`) and `OperatingExpenseEntry` (`operating_expense_entries`) are not yet wired into P&L.
  - `MonthlyPurchaseEntry` (`monthly_purchase_entries`) is separate and must NOT be used as consumption.
  - Payment gateway / swiping charges and commissions are not yet modeled separately (swiping charges can be an `ExpenseCategory` under `OperatingExpenseEntry`).

## 2. Double-Counting & Financial Validation Risks
1. **Consumption vs. Dish Food Cost + Wastage:** If P&L uses `MonthlyConsumptionEntry` (actual monetary consumption), it must **not** also subtract `ProductMaterialCost` (`foodCost`) or `WastageRecord` (`wastageCost`), as actual consumption already reflects material used/wasted.
2. **Purchases vs. Consumption:** `MonthlyPurchaseEntry` must never be subtracted as COGS/consumption in P&L.
3. **Operating Expenses vs. Swiping Charges:** If swiping charges are recorded in `OperatingExpenseEntry`, do not deduct them a second time.
4. **GST Consistency:** `SalesOrder.coreTotal` (pre-tax) vs. `SalesOrder.totalAmount` (including GST) must be applied consistently across Sales, Consumption %, and P&L.

