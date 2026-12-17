# Analytics Progressive Rendering Architecture (`ARCH-001`)

**Date:** 2026-12-16  
**Status:** Approved / Done  
**Baseline Reference:** `docs/implementation-plan/ANALYTICS_PERFORMANCE_BASELINE.md`

---

## 1. Pre-ANA-001 Architecture & Historical Baseline
*(Historical baseline prior to `ANA-001`–`ANA-003`)*  
`src/app/dashboard/analytics/page.tsx` previously resolved `range` and `scope`, then awaited `getOrSetAnalyticsCache(key, ...)` which ran all 7 independent analytics functions in 3 sequential `Promise.all` stages (`Stage 1: 5,902.80 ms`, `Stage 2: 87.95 ms`, `Stage 3: 92.77 ms`, `Total: 6,083.52 ms` cold). No JSX streamed until Stage 3 completed.

## 1A. Current Implemented Architecture (`ANA-001`–`ANA-003`)
- **4 Independent `<Suspense>` Sections:** `Tier1KpiSection`, `Tier2SalesSection`, `ItemAndDailySection`, `WastagePlTrendSection`.
- **3 Cache Boundaries:** `analytics:tier1`, `analytics:tier2`, `analytics:lightweight` (5-minute fresh TTL, 30-minute GC/SWR window).
- **Heavy Scheduler:** Process-local `scheduleHeavyAnalytics` (`maxConcurrent = 2`) for Tier 1 & Tier 2; lightweight bundle stays outside the heavy scheduler and is deduplicated via `inFlightStore`.
- **Error & Scope Isolation:** `AnalyticsSectionBoundary` + `<Suspense>` keyed on `${org}:${outlet}:${from}:${to}`.
- **Invalidation:** All web-app mutation routes call `invalidateAnalyticsCache()`; separate `petpooja-sync` worker has an accepted 5-minute SWR freshness window.

---

## 2. Historical Bottlenecks (Pre-ANA-001)
1. **Full-page blocking:** `AnalyticsPage` previously awaited all 7 functions before streaming any HTML.
2. **Stage 1 dominance:** `getTier2SalesAnalysisData` (`4,792.68 ms`) and `getAnalyticsKpiDashboardData` (`2,175.59 ms`) accounted for 97.0% of total cold elapsed time, blocking fast sections (`Stage 2 + 3 = 180.72 ms` combined).

---

## 3. Implemented Component Hierarchy & Suspense Boundaries
```mermaid
flowchart TD
  Page["AnalyticsPage (Server Component)"] --> Shell["PageContainer + Filters (Immediate)"]
  Page --> S1["Suspense #1: Tier1KpiSection (getAnalyticsKpiDashboardData)"]
  Page --> S2["Suspense #2: Tier2SalesSection (getTier2SalesAnalysisData)"]
  Page --> S3["Suspense #3: Item & Daily Section (getItemPerformance + getDailySalesPurchaseConsumption)"]
  Page --> S4["Suspense #4: Wastage, P&L & Trend (getWastageAnalytics + getMonthlyPlReport + getProfitabilityTrend)"]
```

- **Shell (`PageContainer`):** Renders immediately.
- **Suspense #1 (`Tier1KpiSection`):** Fetches `getAnalyticsKpiDashboardData` (isolated median `2,175.59 ms`).
- **Suspense #2 (`Tier2SalesSection`):** Fetches `getTier2SalesAnalysisData` (isolated median `4,792.68 ms`).
- **Suspense #3 (`ItemAndDailySection`):** Fetches `getItemPerformance` + `getDailySalesPurchaseConsumption` (`87.95 ms` stage).
- **Suspense #4 (`WastagePlTrendSection`):** Fetches `getWastageAnalytics` + `getMonthlyPlReport` + `getProfitabilityTrend` (`92.77 ms` stage).

---

## 4. Implemented Query Scheduling
- **Implemented Scheduler:** `scheduleHeavyAnalytics` (`createConcurrencyLimiter(2)` in `src/lib/analytics/query-scheduler.ts`) is a process-local semaphore shared via `globalThis.__heavyAnalyticsLimiter`.
- **Scope:** Bounds top-level Tier 1 and Tier 2 analytics functions (`maxConcurrent = 2`). Lightweight sections (`ItemAndDailySection` and `WastagePlTrendSection`) run outside this scheduler and are deduplicated via `inFlightStore`.
- **Limitations:** Does not limit nested `Promise.all` Prisma queries inside each function, does not coordinate across separate Node.js processes/replicas, and does not govern external workers (`petpooja-sync`).

---

## 5. Implemented Cache Architecture
- **Three Cache Boundaries:** `analytics:tier1:<org>:<outlet>:<from>:<to>`, `analytics:tier2:<org>:<outlet>:<from>:<to>`, and `analytics:lightweight:<org>:<outlet>:<from>:<to>` via `getOrSetAnalyticsCache()` (`src/lib/cache/analytics-cache.ts`).
- **Freshness & SWR:** 5-minute fresh TTL (`STALE_TIME_MS`), 30-minute GC/SWR window (`GC_TIME_MS`), in-flight deduplication (`inFlightStore`), and safe background refresh (preserves stale data on failure).
- **Invalidation:** All web-app mutation paths (`purchases-consumption`, `operating-expenses`, `wastage`, `menu-cost`, `mapping`) call `invalidateAnalyticsCache()`. The separate `petpooja-sync` worker has an accepted 5-minute SWR freshness window.

---

## 6. Implemented Error & Filter Isolation
- **Error Isolation:** Each `<Suspense>` section is wrapped in `AnalyticsSectionBoundary` (`src/components/dashboard/analytics-section-boundary.tsx`) so a failure in one section does not crash the others.
- **Scope-Key Reset:** Both `AnalyticsSectionBoundary` and `<Suspense>` are keyed on `${scope.organizationId ?? "default"}:${scope.outletId ?? "all"}:${range.from}:${range.to}`, resetting section state whenever organization, outlet, or date range changes.

---

## 7. Performance Expectations (Non-SLA)
Based on isolated baseline medians (`2,175.59 ms` vs `4,792.68 ms`), Tier 1 KPIs are expected to stream earlier than Tier 2 on cold loads, and lightweight sections (`~88–93 ms`) can stream immediately. Actual user-visible timing depends on DB concurrency, cache state, and network latency.

---

## 8. Completed Implementation Sequence
1. **ANA-001 (DONE):** Implemented progressive Analytics Server Component rendering (`<Suspense>` + `AnalyticsSectionBoundary`).
2. **ANA-002 (DONE):** Implemented controlled analytics query scheduling (`scheduleHeavyAnalytics`, `maxConcurrent = 2`).
3. **ANA-003 (DONE):** Verified cache boundaries, invalidation, and failed background refresh recovery.
4. **ANA-004 (PENDING):** Verify Analytics behavior and performance against baseline (`PERF-001`).

---

## 9. Approved Decisions
1. **Approved:** 4-section `<Suspense>` + `AnalyticsSectionBoundary` (`ANA-001`).
2. **Approved:** Bounded heavy-analytics scheduler (`maxConcurrent = 2`, `ANA-002`) and 3 hybrid cache boundaries (`ANA-003`).
