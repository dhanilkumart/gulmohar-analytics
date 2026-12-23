# PERF-002 — Final Performance Regression Report

**Date:** 2026-12-23  
**Task ID:** `PERF-002`  
**Branch / Commit:** `performance` / `a2aad9f`  
**Environment:** Windows, Node.js `v25.7.0`, Local PostgreSQL 16.14 (`gulmohar_analytics`), Outlet `KOZ-001`, `2026-11-01`–`2026-11-30`.

---

## 1. Executive Summary
- Application-level performance, progressive rendering, query reuse, cache invalidation, and routing optimizations across Phases 2–6 are verified with **17/17** unit tests passing, `npx tsc --noEmit` passing, and `npm run build` passing (52/52 static pages).
- `scheduleHeavyAnalytics` (`maxConcurrent = 2`) bounds top-level concurrent heavy jobs; progressive rendering improves early server-section availability, though browser-visible rendering was not measured.
- **VPS Investigation (`INFRA-001`):** Current application-level evidence does not justify VPS investigation. `INFRA-001` remains **DEFERRED**.

## 2. Historical & New Benchmark Measurements (`KOZ-001`, `2026-11-01`–`2026-11-30`)
- **Primary Dashboard (`/dashboard`, `PERF-001` vs. `ANA-004`):**
  - `PERF-001` blocking total: `6,083.52 ms` (Stage 1: `5,902.80 ms`, Stage 2: `87.95 ms`, Stage 3: `92.77 ms`; warm cache: `0.06 ms`).
  - `ANA-004` progressive rendering: First lightweight section `188.35 ms`, Tier 1 `3,524.94 ms`, Tier 2 `5,020.29 ms`, total `5,021.53 ms`.
- **Sales (`/dashboard/sales`, `SALES-003` single-iteration):**
  - Cold core: `4,902.84 ms` (Stage 1 fetch: `3,745.63 ms`, Stage 2 in-memory aggregation: `28.64 ms`, Stage 3 remaining: `1,127.50 ms`); Warm cache: `0.07 ms`; Comparison (`2026-11-01..30` + `2026-10-02..31`): `4,926.36 ms`.
  - Query reuse: `getSalesInRange` `6× → 1×`, `getSaleItemsInRange` `3× → 1×`, `getUnmappedSalesItems` `2× → 1×`, `getOrderHealth` `2× → 1×`.
- **Profitability (`/dashboard/profitability`, `PERF-002` single-iteration):**
  - Cold (`menuType = "ALL"`, `484` products): **`2,758.49 ms`**
  - Warm cache: **`0.01 ms`**

## 3. Functional Regression, Isolation & Build Results
- `npx tsx --conditions=react-server --test tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **17/17 passed**.
- `npx tsc --noEmit`: **passed** (exit code 0).
- `npm run build`: **passed** (exit code 0, 52/52 static pages).

## 4. Limitations
- Browser-level E2E/hydration profiling and live HTTP TTFB streaming were not executed in this step.

---

## 5. Benchmark Coverage & Comparability Matrix

| Route | Source Task | Date & Env | Iterations | Methodology | Represents Final Code? |
|---|---|---|---|---|---|
| `/dashboard` | `ANA-004` | 2026-12-16, Node `v25.7.0`, PG 16.14, `KOZ-001`, `2026-11-01..30` | 3 runs (median) | Staged RSC section functions | Yes (`dashboard/page.tsx` moved from `dashboard/analytics/page.tsx` in `ROUTE-001` without changing analytics logic) |
| `/dashboard/sales` | `SALES-003` | 2026-12-23, Node `v25.7.0`, PG 16.14, `KOZ-001`, `2026-11-01..30` | 1 run | `runOptimizedCore` + `clearAnalyticsCacheForTests()` | Yes (with `getCachedOrderHealth` & `getUnmappedSalesItems` split) |
| `/dashboard/profitability` | `PERF-002` | 2026-12-23, Node `v25.7.0`, PG 16.14, `KOZ-001`, `2026-11-01..30` | 1 run | `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics` | Yes (`MODULE-001` `<Suspense>` wrapper added around `ProfitabilityContent`) |

## 6. Functional Regression Coverage Matrix

| Area | Test File & Test Name | What It Verifies | Uncovered / Gap |
|---|---|---|---|
| Cache & SWR | `tests/analytics-cache.test.ts` (6 tests) | Fresh hit, SWR background refresh, expiry deletion, in-flight deduplication, org/domain invalidation, failed refresh preservation | Live cross-process `petpooja-sync` invalidation (`CACHE-002` documented) |
| Scheduler | `tests/analytics-scheduler.test.ts` (3 tests) | `maxConcurrent=2` enforcement, slot release on error, cache-hit bypass | Nested Prisma query concurrency inside a single job |
| Sales Parity & Isolation | `tests/sales-optimization.test.ts` (5 tests) | `prefetchedSales`/`prefetchedSaleItems` parity, `null` propagation, period isolation, `order-health` & `profitability` `menuType` key isolation | Live DB non-prefetched vs. prefetched `getProductProfitability` parity |
| Route Auth & Redirect | `tests/route-authorization.test.ts` (3 tests) | `canAccessDashboardRoute` (`admin` allowed, `operation_manager`/`operator` denied), `DASHBOARD_ROUTES_META`, legacy `/dashboard/analytics` query-param preservation | Browser-level login/redirect E2E |

## 7. Qualified Conclusions
- `scheduleHeavyAnalytics` (`maxConcurrent = 2`) bounds top-level heavy analytics jobs, not individual nested Prisma queries.
- Warm cache timings (`0.01–0.07 ms`) measure in-memory `Map` lookup only, not full HTTP TTFB or browser hydration.
- `INFRA-001` remains **DEFERRED** because current application-level evidence does not justify an infrastructure investigation (VPS resources were not directly profiled).
