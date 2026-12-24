# Final P&L Verification Report (Read-Only Audit)

## 1. Independent Database vs. Application Reconciliation
- **Net Sales (`Success` orders, `totalAmount - taxTotal`):** Direct SQL query matches `getMonthlyPlReport()` (`0` difference).
- **Stores & Consumables (`daily_consumption_entries` by `transaction_date`):** Direct SQL query matches `getMonthlyPlReport()` (`0` difference).
- **Staff Welfare & Admin Expenses (`operating_expense_entries` joined to `expense_categories.group`):** Reconciled with `0` difference.
- **Total Expenses & EBITDA:** `Total Expenses = Stores & Consumables + Staff Welfare + Admin Expenses`; `EBITDA = Net Sales − Total Expenses`.
- **Platform Commissions:** Confirmed completely excluded from `getMonthlyPlReport()` and `Tier5PlSection`.
- **Estimated Contribution:** Remains separate (`Net Sales − Total Material Cost`).

## 2. Expense Categories Verification
- `ADMIN_EXPENSE`: **8** categories.
- `STAFF_WELFARE`: **5** categories.
- Total: **13** categories, returned with `group` by `getOperatingExpensesOverview()`.

## 3. Completeness & Missing-Data Handling
- `getMonthlyPlReport()` exposes `hasConsumptionData`, `hasExpenseData`, `isComplete`, and `missingInputs`.
- `Tier5PlSection` displays completeness badges (`No consumption entries in period`, `No manual expense entries in period`) when inputs are missing.
