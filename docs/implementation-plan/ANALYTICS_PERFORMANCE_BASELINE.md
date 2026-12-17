# Analytics Dashboard Performance Baseline (`PERF-001`)

**Date:** 2026-12-15  
**Environment:** Local development (`localhost:5432` PostgreSQL `gulmohar_analytics`, Node.js `v25.7.0`, `tsx --conditions=react-server`)  
**Outlet:** `KOZ-001` (`4c78ce87-79cf-4f0d-817e-23e728db9bf8`)  
**Date Range:** `2026-11-01` to `2026-11-30` (30 days)

---

## 1. Methodology
Each of the 7 analytics functions invoked by `src/app/dashboard/analytics/page.tsx` was timed across 3 sequential runs using `performance.now()`. Cold 3-stage execution and warm cache-hit (`getOrSetAnalyticsCache`) were also timed.

---

## 2. Measured Function Durations

| Function | Run 1 (ms) | Run 2 (ms) | Run 3 (ms) | Median (ms) |
|---|---:|---:|---:|---:|
| `getTier2SalesAnalysisData` | 5,110.86 | 4,792.68 | 4,713.44 | **4,792.68** |
| `getAnalyticsKpiDashboardData` | 2,895.77 | 2,171.18 | 2,175.59 | **2,175.59** |
| `getItemPerformance` | 90.64 | 61.21 | 53.69 | **61.21** |
| `getProfitabilityTrend(6m)` | 84.49 | 59.50 | 46.52 | **59.50** |
| `getMonthlyPlReport` | 18.38 | 14.03 | 16.33 | **16.33** |
| `getDailySalesPurchaseConsumption` | 14.32 | 14.26 | 12.80 | **14.26** |
| `getWastageAnalytics` | 8.85 | 8.98 | 4.06 | **8.85** |

---

## 3. End-to-End Stage & Cache Measurements

| Scenario | Measured Duration (ms) | Share of Total |
|---|---:|---:|
| Stage 1 (`getAnalyticsKpiDashboardData` + `getTier2SalesAnalysisData`) | **5,902.80** | **97.0%** |
| Stage 2 (`getItemPerformance` + `getDailySalesPurchaseConsumption`) | **87.95** | 1.4% |
| Stage 3 (`getWastageAnalytics` + `getMonthlyPlReport` + `getProfitabilityTrend(6m)`) | **92.77** | 1.5% |
| **Total 3-Stage Elapsed (cold)** | **6,083.52** | 100% |
| Cold 3-stage `Promise.all` via `getOrSetAnalyticsCache` (earlier run) | **5,176.98** | — |
| Warm in-memory cache lookup (`getOrSetAnalyticsCache` hit only, excludes HTTP/React/browser) | **0.06** | — |

---

## 4. Confirmed Bottlenecks & Conclusions
1. **Stage 1 (`5,902.80 ms` elapsed, 97.0% of total `6,083.52 ms`):** `getTier2SalesAnalysisData` (median `4,792.68 ms`) and `getAnalyticsKpiDashboardData` (median `2,175.59 ms`) dominate cold Analytics data loading. (Note: cumulative individual medians sum to `7,128.42 ms`, which differs from `6,083.52 ms` because functions execute concurrently within each stage.)
2. **Stages 2 & 3:** Combined elapsed time is `180.72 ms` (`87.95 ms` + `92.77 ms`).
3. **Cache effectiveness:** Warm in-memory cache lookup takes `0.06 ms` (server-side data retrieval only; excludes Next.js RSC serialization, HTTP transfer, and browser chart rendering).
4. **Measurement limitations:** Individual per-SQL query timings inside `getTier2SalesAnalysisData` / `getAnalyticsKpiDashboardData` and browser-side chart hydration/render time were not measured in this CLI-only script.
