# Functional and UI Audit (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Read-only audit of all pages, forms, tables, filters, error/loading states, and `docs/UI_DESIGN_SYSTEM.md` compliance

---

## 1. Page Inventory

- **Auth / Entry:** `/login` (`src/app/login/page.tsx`), `/operator/entry` (`src/app/operator/entry/page.tsx`), `/orders` (`src/app/orders/page.tsx`)
- **Dashboard (`src/app/dashboard/`):**
  - `/` (`page.tsx` — Executive Overview)
  - `/sales` (`sales/page.tsx`)
  - `/profitability` (`profitability/page.tsx`)
  - `/pl` (`pl/page.tsx`)
  - `/purchases-consumption` (`purchases-consumption/page.tsx`)
  - `/operating-expenses` (`operating-expenses/page.tsx`)
  - `/wastage` (`wastage/page.tsx`)
  - `/breakage` (`breakage/page.tsx`)
  - `/manpower` (`manpower/page.tsx`)
  - `/reports` (`reports/page.tsx`)
  - `/menu-cost` (`menu-cost/page.tsx`)
  - `/master-data` (`master-data/page.tsx`)
  - `/users` (`users/page.tsx`)
  - `/documentation` (`documentation/page.tsx`)

---

## 2. Stubbed, Non-Functional, or Disconnected UI Elements

| # | Location | Issue | Status |
|---|---|---|---|
| 1 | `src/components/dashboard/report-export-controls.tsx` | `"Export PDF"` button only shows a toast (`"PDF export is not connected yet"`). `exportCsv` leaves `row.value` unquoted, breaking CSV alignment when values contain commas. | **Missing / Partial** |
| 2 | `src/components/layout/header.tsx` & `notification-center.tsx` | `<NotificationCenter />` is rendered with no `items` prop, always showing hardcoded `DEFAULT_DEMO_ITEMS` placeholder signals. | **Missing** |
| 3 | `src/components/dashboard/manpower-management.tsx` | Wired to `/api/dashboard/manpower` but never imported or mounted; `/dashboard/manpower` only shows read-only mock analytics. (`OutletSelector` and `PlaceholderCard` are also unused.) | **Missing** |
| 4 | `src/app/dashboard/profitability/page.tsx` | Channel filter `<Link>`s (`/dashboard/profitability?menuType=...`) drop active global date range query params (`range`, `from`, `to`). | **Partial** |
| 5 | `src/app/operator/entry/page.tsx` | Allows Admin/Manager roles to render `OperatorPortal`, which then receives `403` from `/api/operator/meta`, `/api/operator/wastage`, and `/api/operator/breakage`. | **Partial** |
| 6 | `wastage-records-table.tsx`, `preparation-records-table.tsx`, `breakage-records-table.tsx` | Client tables fetch without `startDate`/`endDate` filters and do not trigger server analytics refresh on mutation. `BreakageFormDialog` closes before `saveRecord` resolves (losing form state on API error) and shows stale `"local prototype entry"` text. | **Partial** |

---

## 3. Missing Loading, Error, and Empty States

1. **No App Router Boundaries:** Zero `error.tsx`, `loading.tsx`, or `not-found.tsx` files exist under `src/app/`. Only `src/app/orders/page.tsx` wraps its RSC data load in `try/catch`; other RSC pages fail unhandled on DB/config errors.
2. **Stuck Loading Spinners on Client Fetch Failure:** `MenuCostDashboard`, `OperatingExpensesDashboard`, `PlDashboard`, `PurchasesConsumptionDashboard`, and `ManpowerManagement` check `if (loading || !data)` — when fetch fails, `data` remains `null`, leaving the UI permanently stuck on `"Loading ..."` with no error/retry state.
3. **Silent Fetch Failures:** `OperatorPortal` swallows `/api/operator/meta` errors (`.catch(() => {})`), and `WastageRecordsSection`, `PreparationRecordsSection`, `BreakageRecordsSection`, `DepartmentsSection`, `ProductsSection`, `IngredientsSection`, and `RecipesSection` silently ignore `!res.ok` responses on initial load.

