# Stage 4 Implementation Plan

## 1. Proposed Implementation Sequence
1. **Effective-Dated Dish Profitability:** Update `getProductProfitability()` in `src/lib/analytics/profitability.ts` to resolve dish costs using `ProductMaterialCost` (`resolveApplicableDishCost()`) per order's `orderDate` instead of `Product.food_cost` snapshot.
2. **Live Operating Expenses Adapter:** Replace `mock_data/` usage in `src/lib/analytics/operating-costs.ts` with live queries against `OperatingExpenseEntry`.
3. **P&L / Financial Overview Service & Page:** Build a dedicated `src/lib/analytics/pl.ts` and `/dashboard/pl` (or integrate into `/dashboard/profitability` / `/dashboard`) computing:
   - Net Sales (`coreTotal`, `status = 'Success'`)
   - Actual Consumption (`MonthlyConsumptionEntry`)
   - Gross Profit (`Net Sales - Actual Consumption`)
   - Operating Expenses (`OperatingExpenseEntry`)
   - Estimated Operating Result (`Gross Profit - Operating Expenses`, returning `null` when required inputs are missing).
4. **Tests & Verification:** Unit tests for effective-dated profitability, P&L non-double-counting, and missing-data `null` handling.

## 2. Unresolved Business Decisions
1. **Net Sales Definition:** Confirm `coreTotal` (excluding GST) as Net Sales for P&L and Consumption %.
2. **Manpower in P&L:** Confirm whether `OperatingExpenseEntry` ("Salary" category) or `Employee.monthlySalary` is the source for P&L labour cost.
3. **Breakage in P&L:** Confirm whether crockery breakage is excluded from P&L or included as an operating expense.

