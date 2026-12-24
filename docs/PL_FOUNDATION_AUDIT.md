# P&L Foundation Audit & Implementation Summary (Task 1A)

## 1. Calculation Rules (Platform Commissions Excluded)
- **Net Sales:** `SUM(totalAmount - taxTotal)` for `Success` orders in `sales_orders` (GST-exclusive, after discounts).
- **Stores & Consumables:** `SUM(amount)` from `daily_consumption_entries` by `transaction_date` (purchases and quantity-only Wastage/Breakage excluded).
- **Staff Welfare & Admin Expenses:** `SUM(amount)` from `operating_expense_entries` grouped by `expense_categories.group` (`STAFF_WELFARE` vs. `ADMIN_EXPENSE`).
- **Total Expenses:** `Stores & Consumables + Staff Welfare + Admin Expenses`.
- **EBITDA:** `Net Sales − Total Expenses` (provisional, based on captured expense categories).
- **Estimated Contribution:** Remains separate (`Net Sales − Total Material Cost`).
- **% of Net Sales:** `(Line Amount / Net Sales) × 100` (`—` when `Net Sales <= 0`).
- **Platform Commissions:** Excluded from P&L calculations and Tier 5 presentation.

## 2. Database & Migrations
- `prisma/migrations/20261212180000_add_pl_expense_groups_and_commissions/migration.sql`:
  - Added `expense_categories.group` (`STAFF_WELFARE` | `ADMIN_EXPENSE`).
  - Added `operating_expense_entries.source` (`MANUAL` | `API`), `external_source`, `external_ref_id`, and unique index `(outlet_id, external_source, external_ref_id)`.
- Seeded 13 expense categories (5 Staff Welfare, 8 Admin Expenses).

## 3. UI & Completeness
- **Analytics Tier 5 (`/dashboard/analytics`):** Read-only `Tier5PlSection` (`src/components/dashboard/tier5-pl-section.tsx`) displaying `Total Sales`, `Total Expenses`, `EBITDA`, and itemized P&L statement with missing-data badges (`No consumption entries in period`, `No manual expense entries in period`).
- **Expense Management (`/dashboard/operating-expenses`):** Manual entry, edit, delete, and monthly filtering for `operating_expense_entries` (`source: "MANUAL"`).

## 4. Profitability Trend & Shared Sidebars
- **Shared Information Sidebars:** `PlSummaryCards` (`src/components/dashboard/pl-summary-cards.tsx`) and `AnalyticsKpiGrid` (`src/components/dashboard/analytics-kpi-grid.tsx`) both use `SheetContent` with `overflow-y-auto p-6 sm:max-w-lg`.
- **6-Month Global Window:** `getProfitabilityTrend(6, scope, range.to)` uses `buildSixMonthWindowKeys(range.to, 6)` to return 6 consecutive calendar months ending with the selected month (e.g. `2027-01-20` → `Aug 26 – Jan 27`).
- **Combination Chart:** `ProfitabilityTrendSection` (`src/components/dashboard/profitability-trend-section.tsx`) renders `Net Sales` (bars), `Total Expenses` (bars), and `EBITDA` (line, `null` for incomplete months).
