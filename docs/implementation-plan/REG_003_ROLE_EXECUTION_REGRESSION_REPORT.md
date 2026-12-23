# REG-003 — Role-Based Execution Regression Report

**Date:** 2026-12-24  
**Task ID:** `REG-003`  
**Branch / Commit:** `performance` / `a2aad9f`  

---

## 1. Role-by-Role Findings
- **STAFF & OPERATION_MANAGER (`/dashboard/purchases-consumption`):**
  - `src/app/dashboard/purchases-consumption/page.tsx` enforces `requireUser()` + `canAccessDashboardRoute(user.role, "/dashboard/purchases-consumption")`, performs **zero** Analytics, Sales, Profitability, or P&L queries, and loads `320.72 KB` of route-specific client JS (no ECharts chunk).
  - `src/middleware.ts:97` blocks direct URL access to `/dashboard/sales`, `/dashboard/profitability`, and `/dashboard/pl` for `operation_manager` and `operator`.
- **ADMIN (`/dashboard`):**
  - `src/app/api/auth/login/route.ts:82` redirects `admin` to `/dashboard`.
  - `src/app/dashboard/page.tsx` executes only the 3 Analytics Dashboard sections (`Tier1KpiSection`, `Tier2SalesSection`, `LightweightSection`) and does not eagerly execute `/dashboard/sales`, `/dashboard/profitability`, or `/dashboard/pl`.
- **Shared Layout & Navigation:**
  - `src/app/dashboard/layout.tsx` and `src/components/layout/app-shell.tsx` contain **zero** `echarts`, `recharts`, or `Chart` imports and execute **zero** Analytics/Sales/Profitability/P&L queries.

## 2. Verification & Limitations
- `npx tsx --conditions=react-server --test tests/reg-002-isolation.test.ts tests/reg-001-calculations.test.ts tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **21/21 passed**.
- `npx tsc --noEmit`: **passed** (exit code 0).
- **Limitations:** Browser-level login/role E2E was not executed in this step; findings combine automated unit/route-auth tests (`route-authorization.test.ts`), `.next` bundle manifests (`FE-001`), and source-code inspection.
