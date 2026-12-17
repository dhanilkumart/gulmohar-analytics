# SALES-001 — Sales Query, Calculation, and Rendering Performance Audit

**Date:** 2026-12-16  
**Task ID:** `SALES-001`  
**Branch / Commit:** `performance` / `af25853`  
**Scope:** Read-only audit of `/dashboard/sales` (`KOZ-001`, `2026-11-01` to `2026-11-30`)  
**Environment:** Local PostgreSQL 16.14 (`gulmohar_analytics`), Node.js `v25.7.0`

---

## 1. Executive Summary

The Sales Analytics page (`/dashboard/sales`) currently executes **12 data-loading functions** in **3 sequential `Promise.all` stages (4 functions per stage)** inside a single grouped `getOrSetAnalyticsCache` call (`domain: "sales"`). Because `src/app/dashboard/sales/page.tsx` awaits the entire grouped cache call before returning JSX, the page blocks full-page RSC rendering until all 3 stages complete (no `<Suspense>` boundaries are used, even though `src/app/dashboard/sales/loading.tsx` exists for route transitions). Furthermore, when `comparison === "previous"`, `SalesPage` runs `Promise.all([getSalesPageData(range, scope), getSalesPageData(previousRange, scope)])`, doubling the cold-cache workload concurrently.

Measured 3-run cold medians (`KOZ-001`, `2026-11-01`–`2026-11-30`):
- **Three functions dominate cold latency (~4.3s–4.9s each):**
  - `getProductProfitability`: **4,912.82 ms**
  - `getSalesSummary`: **4,798.53 ms**
  - `getItemSalesRanking`: **4,331.75 ms**
- **Six trend/breakdown functions take ~880–1,510 ms each:**
  - `getDailySalesKpiTrends`: **1,510.39 ms**
  - `getOrdersTrend`: **972.04 ms**
  - `getSalesTrend`: **968.29 ms**
  - `getHourlySales`: **945.87 ms**
  - `getSalesByOrderType`: **941.19 ms**
  - `getSalesByPaymentMethod`: **880.93 ms**
- **Three lightweight functions take < 35 ms each:**
  - `getUnmappedSalesItems`: **30.13 ms**
  - `getOrderHealth`: **28.34 ms**
  - `getCategoriesFromDatabase`: **7.85 ms**

---

## 2. End-to-End Request & Rendering Flow

```mermaid
flowchart TD
    A["GET /dashboard/sales"] --> B["loading.tsx (route transition skeleton)"]
    A --> C["SalesPage (Server Component)"]
    C --> D["getOrSetAnalyticsCache (domain: 'sales', grouped key)"]
    D -->|"Cache Hit (Fresh)"| E["Return cached 12-part payload"]
    D -->|"Cache Miss / Expired"| F["Stage 1: Promise.all (getSalesSummary, getOrderHealth, getSalesTrend, getOrdersTrend)"]
    F --> G["Stage 2: Promise.all (getHourlySales, getSalesByOrderType, getSalesByPaymentMethod, getProductProfitability)"]
    G --> H["Stage 3: Promise.all (getCategoriesFromDatabase, getItemSalesRanking, getDailySalesKpiTrends, getUnmappedSalesItems)"]
    H --> I["Store grouped result in cache"]
    E --> J["Render PageContainer + Chart/Table Components"]
    I --> J
```

---

## 3. Benchmark Methodology & Clarifications

1. **Exact Stage Membership (`src/app/dashboard/sales/page.tsx` lines 52–69):**
   - **Stage 1:** `getSalesSummary`, `getOrderHealth`, `getSalesTrend`, `getOrdersTrend`
   - **Stage 2:** `getHourlySales`, `getSalesByOrderType`, `getSalesByPaymentMethod`, `getProductProfitability`
   - **Stage 3:** `getCategoriesFromDatabase`, `getItemSalesRanking`, `getDailySalesKpiTrends`, `getUnmappedSalesItems`
2. **Independent Benchmarking:** Each of the 12 functions was benchmarked **independently** (3 runs per function) via `npx tsx --conditions=react-server -` against local PostgreSQL 16.14 (`KOZ-001`, `2026-11-01`–`2026-11-30`) after resolving `scope` once.
3. **Full-Page Cold Execution:** Full-page cold execution time (including all 3 stages, RSC serialization, and HTTP TTFB) was **not measured** in `SALES-001`. Do not sum individual function medians to estimate page load time.
4. **Earlier Exit Code 1 Attempts:** Two earlier inline benchmark script attempts exited with code 1 due to script-invocation syntax issues before the final successful 3-run benchmark; they did not modify database state or affect the final recorded results.

| # | Function | Stage | Run 1 (ms) | Run 2 (ms) | Run 3 (ms) | Median (ms) | Latency Tier |
|---|---|---:|---:|---:|---:|---:|---|
| 1 | `getProductProfitability` | Stage 2 | 5,999.92 | 4,912.82 | 4,387.18 | **4,912.82** | Heavy (>4s) |
| 2 | `getSalesSummary` | Stage 1 | 5,771.76 | 4,720.81 | 4,798.53 | **4,798.53** | Heavy (>4s) |
| 3 | `getItemSalesRanking` | Stage 3 | 4,250.39 | 5,021.23 | 4,331.75 | **4,331.75** | Heavy (>4s) |
| 4 | `getDailySalesKpiTrends` | Stage 3 | 1,660.13 | 1,475.94 | 1,510.39 | **1,510.39** | Medium (~1.5s) |
| 5 | `getOrdersTrend` | Stage 1 | 917.87 | 972.04 | 1,084.67 | **972.04** | Medium (~1s) |
| 6 | `getSalesTrend` | Stage 1 | 973.91 | 968.29 | 925.19 | **968.29** | Medium (~1s) |
| 7 | `getHourlySales` | Stage 2 | 945.87 | 943.41 | 1,025.49 | **945.87** | Medium (~1s) |
| 8 | `getSalesByOrderType` | Stage 2 | 940.58 | 941.19 | 1,003.86 | **941.19** | Medium (~1s) |
| 9 | `getSalesByPaymentMethod` | Stage 2 | 981.99 | 880.93 | 855.74 | **880.93** | Medium (~0.9s) |
| 10 | `getUnmappedSalesItems` | Stage 3 | 159.78 | 30.13 | 28.88 | **30.13** | Fast (<35ms) |
| 11 | `getOrderHealth` | Stage 1 | 31.05 | 28.34 | 26.94 | **28.34** | Fast (<35ms) |
| 12 | `getCategoriesFromDatabase` | Stage 3 | 8.28 | 7.85 | 6.27 | **7.85** | Fast (<10ms) |

---

## 4. Prisma / Database Query Trace (Confirmed Findings)

1. **Repeated `getSalesInRange` Calls (6×):**
   - `getSalesSummary` (`src/lib/analytics/sales.ts:132`), `getSalesTrend` (`:167`), `getOrdersTrend` (`:191`), `getSalesByOrderType` (`:219`), `getSalesByPaymentMethod` (`:248`), and `getHourlySales` (`:281`) each independently call `getSalesInRange(range, options)` (`:48`), which calls `getSales(...)` from `src/lib/data/sales.ts` for the same outlet and date range.
2. **Repeated `getSaleItemsInRange` Calls (3×):**
   - `getSalesSummary` (`src/lib/analytics/sales.ts:133`), `getItemSalesRanking` (`:318`), and `getProductProfitability` (`src/lib/analytics/profitability.ts:69`) each independently call `getSaleItemsInRange(range, options)` (`:60`), which calls `getSaleItems(...)` from `src/lib/data/sales.ts` for the same outlet and date range.
3. **Additional Queries in `getProductProfitability` (`src/lib/analytics/profitability.ts:63-87`):**
   - Runs `getSaleItemsInRange(range, scope)`, `getProductsFromDatabase(scope)`, and `prisma.product.findMany` (scoped by `organizationId`) in `Promise.all`, followed sequentially by `prisma.productMaterialCost.findMany` (`where: { productId: { in: productUuids } }`).
4. **Direct Prisma Queries in Remaining Functions:**
   - `getOrderHealth` (`src/lib/analytics/sales.ts:399`): `prisma.salesOrder.groupBy` (1 DB call).
   - `getDailySalesKpiTrends` (`src/lib/analytics/sales.ts:528-534`): `prisma.salesOrder.groupBy` + `prisma.salesOrderItem.findMany` (2 DB calls).
   - `getUnmappedSalesItems` (`src/lib/analytics/unmapped-sales.ts:26`): `prisma.$queryRawUnsafe` (1 DB call).
   - `getCategoriesFromDatabase` (`src/lib/data/categories.ts:45`): `prisma.category.findMany` (1 DB call).

---

## 5. Business Calculations & Formulas (Confirmed Findings)

All formulas in `src/app/dashboard/sales/page.tsx` and `src/lib/analytics/sales.ts` are preserved:
- **Net Sales (`netSales`):** Sum of `sale.net_amount` across `salesInRange` (`getNetSales`, `sales.ts:84-91`; returns `null` if any `net_amount` is `null`).
- **Average Order Value (`aov`):** `successfulOrderCount > 0 && netSales !== null ? netSales / successfulOrderCount : null` (`page.tsx:133`).
- **Total Orders (`totalOrdersCount`):** `current.orderHealth.totalOrders` (`page.tsx:132`).
- **Items Sold (`itemQuantitySold`), Discount (`totalDiscount`), Tax (`totalTax`):** Returned by `getSalesSummary`.
- **Period Comparisons (`deltas`):** Computed in TypeScript via `comparePeriodValues(current, previous)` (`page.tsx:88-104`).
- **Category Performance (`categoryPerformanceData`):** Groups `current.productProfitability` by `categoryId` and sums `product.revenue`, joined with `current.categories` (`page.tsx:155-166`).
- **Product Performance Table (`productRows`):** Prefers `current.itemRankings` (includes unmapped POS items) with fallback to `current.productProfitability` (`page.tsx:169-184`).

---

## 6. Cache & Invalidation (Confirmed Findings)

- **Cache Key (`src/app/dashboard/sales/page.tsx:43-49`):** `buildAnalyticsCacheKey({ domain: "sales", organizationId: scope.organizationId ?? "default", outletId: scope.outletId, from: range.from, to: range.to })`.
- **Cache Behavior (`src/lib/cache/analytics-cache.ts`):** Freshness window, stale-while-revalidate, expiry, and in-flight deduplication are shared with Analytics.
- **Verified Invalidation Call Sites:**
  - `src/app/api/dashboard/mapping/route.ts:478`: `invalidateAnalyticsCache(user!.organizationId)` (invalidates both `"analytics"` and `"sales"`).
  - `src/app/api/dashboard/menu-cost/route.ts:239`: `invalidateAnalyticsCache(user!.organizationId)` (invalidates both `"analytics"` and `"sales"`).
  - `operating-expenses/route.ts`, `purchases-consumption/route.ts`, `wastage/route.ts`: `invalidateAnalyticsCache(user!.organizationId, "analytics")` (intentionally does not invalidate `"sales"`).
  - **Known Limitation:** The separate Petpooja sales sync worker runs outside the web process and cannot invalidate the web process's in-memory cache (relies on the 5-minute SWR window).

---

## 7. Role-Based Execution & Permissions (Confirmed Findings)

- **Route Metadata:** `/dashboard/sales` is registered in `src/components/layout/dashboard-route-meta.ts:19`.
- **Permission:** `sales_analytics` in `src/lib/auth/permissions.ts:5,22`.
- **Scope Resolution:** `SalesPage` calls `getDashboardSalesScope()` (`src/lib/auth/dashboard-sales-scope.ts:6-9`), which delegates to `getRestaurantContext()` on the server.

---

## 8. Frontend Rendering (Confirmed Findings)

- `SalesPage` (`src/app/dashboard/sales/page.tsx:193-346`) renders directly inside `PageContainer` using:
  - `MetricCard` + `KpiMiniChart` (4 cards: Total Sales, Total Orders, Average Order Value, Items Sold)
  - Secondary Financial Summary (`DeltaBadge` for Discount and Tax)
  - `RevenueOrderTrendChart`, `HourlySalesChart`, `OrderTypeChart`, `TopSellingItemsChart`, `CategoryPerformanceChart`, `OrderHealthSection`, `ProductPerformanceTable`, `UnmappedMenuItemsSection`.
- **No `<Suspense>` boundaries** are used on `/dashboard/sales`; `src/app/dashboard/sales/loading.tsx` only covers route-level navigation transitions.

---

## 9. Confirmed Findings vs. Hypotheses vs. Unmeasured Areas

- **Confirmed Findings:**
  - 12 functions run in 3 sequential `Promise.all` stages (4+4+4) inside one grouped cache entry.
  - `getSalesInRange` is called 6× and `getSaleItemsInRange` is called 3× per cold cache load.
  - `comparison === "previous"` doubles cold-cache execution concurrently.
- **Potential Bottlenecks / Hypotheses (Require `SALES-002` / Browser Profiling):**
  - Consolidating `getSalesInRange` (6× -> 1×) and `getSaleItemsInRange` (3× -> 1×) or pushing aggregations to PostgreSQL should substantially reduce cold latency.
  - Adding `<Suspense>` boundaries should allow fast sections (`OrderHealthSection`, `UnmappedMenuItemsSection`) to stream before heavy profitability/ranking queries finish.
- **Unmeasured Areas:**
  - Full-page cold RSC execution time and HTTP TTFB.
  - Individual SQL `EXPLAIN ANALYZE` plans and exact SQL query counts per function.
  - Browser-side hydration and chart rendering timelines.


---

## 10. Supplemental Technical Evidence (Audit Completion)

### A. Underlying `src/lib/data/sales.ts` Prisma Queries
- `getSales` (`src/lib/data/sales.ts:37`, `prisma.salesOrder.findMany` at `:68`) is the shared data-layer query behind all 6 `getSalesInRange` calls.
- `getSaleItems` (`src/lib/data/sales.ts`) is the shared data-layer query behind all 3 `getSaleItemsInRange` calls.
- **Confirmed Duplication:** Calling `getSalesInRange` 6× and `getSaleItemsInRange` 3× in a single cold `getSalesPageData` execution (and 12× / 6× when `comparison === "previous"`) repeats identical PostgreSQL scans for the same `(outletId, from, to)` scope.

### B. Role-Based Access & Permissions
- `src/lib/auth/permissions.ts:5,22`: `"sales_analytics"` is granted only to `admin` in `ROLE_PERMISSIONS`.
- `src/components/layout/dashboard-route-meta.ts:19`: `/dashboard/sales` is registered in `DASHBOARD_ROUTE_META`.
- `src/app/dashboard/sales/page.tsx:113`: `getDashboardSalesScope()` resolves the server-side `organizationId` and `outletId` via `getRestaurantContext()`.

### C. Frontend Client/Server Component Boundaries
- **Client Components (`"use client"`):** `RevenueOrderTrendChart`, `HourlySalesChart`, `OrderTypeChart`, `TopSellingItemsChart`, `CategoryPerformanceChart`, `ProductPerformanceTable`, `KpiMiniChart`.
- **Server Components:** `SalesPage`, `OrderHealthSection`, `UnmappedMenuItemsSection`, `MetricCard`, `DeltaBadge`, `PageContainer`.

### D. Benchmark Retry Clarification
- Two earlier inline benchmark script attempts exited with code 1 due to command-line invocation syntax issues; exact stderr logs from those two attempts are **NOT RECORDED**.
- The final successful 3-run benchmark executed all 12 functions independently in the same environment (local PostgreSQL 16.14 `gulmohar_analytics`, Node.js `v25.7.0`, `KOZ-001`, `2026-11-01`–`2026-11-30`), with 3 valid completed runs per function.
- Full-page cold execution time, `EXPLAIN ANALYZE` plans, and browser hydration timelines remain **NOT RECORDED**.


---

## 11. Final Source-Level Verification (Prisma, Formulas, Permissions, Safety)

1. **`getSales` Prisma Query (`src/lib/data/sales.ts:55-71`):**
   - Model: `prisma.salesOrder.findMany({ where: whereClause, orderBy: { orderedAt: "asc" } })` (no `select` or `include`; fetches full `SalesOrder` rows).
   - Filters: `whereClause.outlet = { organizationId: options.organizationId }` (when provided), `whereClause.orderDate = { gte: new Date("${startDate}T00:00:00.000Z"), lte: new Date("${endDate}T23:59:59.999Z") }`.
   - Semantic equivalence: All 6 `getSalesInRange` callers (`getSalesSummary`, `getSalesTrend`, `getOrdersTrend`, `getSalesByOrderType`, `getSalesByPaymentMethod`, `getHourlySales`) pass the exact same `(range, scope)` to `getSalesInRange`, so their underlying `getSales` results are semantically identical.
2. **Verified Business Formulas (`src/lib/data/sales.ts:86-93`, `src/lib/analytics/sales.ts:127-151`):**
   - `netAmount` (Net Sales per order): `order.coreTotal !== null ? Number(order.coreTotal) : (grossAmount !== null && discount !== null ? grossAmount - discount : null)` (GST-exclusive `coreTotal`).
   - `getSalesSummary` returns `orderCount`, `grossSales`, `netSales`, `totalDiscount`, `totalTax`, `itemQuantitySold`, `isComplete`, `incompleteSalesCount` (preserving `null` when any order has `null` amounts).
3. **Permission Enforcement (`src/middleware.ts:97`):**
   - `if (pathname.startsWith("/dashboard") && !canAccessDashboardRoute(role, pathname))` enforces `sales_analytics` (`admin` only) on direct `/dashboard/sales` requests independently of sidebar visibility.
4. **Optimization Safety Assessment:**
   - Consolidating `getSalesInRange` (6× -> 1×) and `getSaleItemsInRange` (3× -> 1×) within a single `getSalesPageData` execution is safe because all callers use identical `(range, scope)` filters; post-implementation verification must confirm identical KPI, chart, and table outputs against the current implementation.
