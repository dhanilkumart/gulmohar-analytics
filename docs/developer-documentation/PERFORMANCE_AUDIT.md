# Gulmohar Analytics — Full-Stack Performance Audit

> **Scope:** Read-only architectural & performance audit of login-to-dashboard navigation, dashboard initial rendering, KPI card loading, data-fetching architecture, React rendering, and Prisma/PostgreSQL concurrency.

---

## 1. Current Architecture & Data-Fetching Technologies

- **Framework:** Next.js `16.3.4` (App Router, `export const dynamic = "force-dynamic"` on `/dashboard`)
- **Database & ORM:** PostgreSQL with Prisma `^6.19.3` (`src/lib/db/client.ts`)
- **Charts:** Recharts `^3.10.1`
- **TanStack Query / GraphQL:** **Neither is installed or used** (`package.json` has no `@tanstack/react-query`, `graphql`, or `apollo` dependencies).
- **Primary Data-Fetching Pattern:**
  - **Initial page load:** Next.js React Server Components (`src/app/dashboard/page.tsx`) call analytics modules (`src/lib/analytics/*`) directly on the server, wrapped in `<Suspense>` boundaries.
  - **Interactive drilldowns & secondary views:** Client Components (`"use client"`) fetch Next.js Route Handlers (`src/app/api/dashboard/*`) via `fetch()`.
  - **Caching & Concurrency Control:** In-memory analytics cache (`src/lib/cache/analytics-cache.ts`, `getOrSetAnalyticsCache`) and a heavy-query scheduler (`src/lib/analytics/query-scheduler.ts`, `scheduleHeavyAnalytics`).

---

## 2. Login-to-Dashboard Execution Flow

1. **Client (`src/app/login/page.tsx`):** Submits `POST /api/auth/login` with `{ username, password }`.
2. **Auth API (`src/app/api/auth/login/route.ts`):**
   - `checkLoginRateLimit(clientIp, cleanUsername)` (PostgreSQL rate-limit check)
   - `prisma.userAccount.findUnique({ where: { username: cleanUsername } })`
   - `verifyPassword(user.passwordHash, password)` (Argon2id verification)
   - `clearLoginAttempts(clientIp, cleanUsername)`
   - `createSessionCookie(...)` (creates PostgreSQL session & sets HTTP-only cookie)
   - Returns `{ redirectUrl }` (`/dashboard` for admin, `/dashboard/purchases-consumption` for operation_manager/staff, `/dashboard/wastage` for manager, `/operator/entry` for operator).
3. **Client Redirect:** `router.push(destination)` navigates to `/dashboard`.
4. **Confirmed Finding:** **Dashboard analytics queries do NOT block `/api/auth/login`.** The login endpoint only executes auth, rate-limit, and session queries.

---

## 3. Dashboard Component & Data-Loading Flow (`src/app/dashboard/page.tsx`)

- `DashboardPage` resolves `getDashboardSalesScope()` and `parseGlobalRangeParams()`.
- Renders `<PageContainer>` immediately, then streams 4 `<Suspense>` sections:
  1. **`Tier1KpiSection`**: `getOrSetAnalyticsCache(..., scheduleHeavyAnalytics(() => getAnalyticsKpiDashboardData(range, scope)))` → `<AnalyticsKpiGrid />` (all 10 Tier 1 KPI cards).
  2. **`Tier2SalesSection`**: `getOrSetAnalyticsCache(..., scheduleHeavyAnalytics(() => getTier2SalesAnalysisData(range, scope)))` → `<RevenueOrderTrendChart />` + `<CategorySalesTable />`.
  3. **`ItemAndDailySection`** & **`WastageAndPlSection`**: Both call `getLightweightBundle(range, scope)`, which runs `getItemPerformance` + `getDailySalesPurchaseConsumption` in `Promise.all`, then `getWastageAnalytics` + `getMonthlyPlReport` + `getProfitabilityTrend` in a second `Promise.all`.

---

## 4. KPI-by-KPI Loading Analysis (`AnalyticsKpiGrid`)

- All **10 Tier 1 KPI cards** (`Total Sales`, `Net Orders`, `Total Pax`, `APC`, `Average Order Value`, `Average Sales`, `Total Purchases`, `Total Consumption`, `Est. Contribution`, `CIV`) are **coupled to a single `getAnalyticsKpiDashboardData(range, scope)` call** inside `Tier1KpiSection`.
- **Static vs Dynamic:** Card shells, titles, gradients, and icons are static, but because `AnalyticsKpiGrid` is rendered inside `Tier1KpiSection` after `await getAnalyticsKpiDashboardData(...)`, the entire 10-card grid waits for the slowest query in `getAnalyticsKpiDashboardData` (mitigated only by `<Suspense>` fallback skeletons).
- **Splitting into 10 separate client `fetch()` calls is NOT recommended:** Firing 10 concurrent HTTP requests on mount would amplify Prisma connection pool contention (`P2024` timeout risk).

---

## 5. Existing Optimizations Already Implemented

- **Streaming SSR with `<Suspense>`** in `src/app/dashboard/page.tsx` (Tier 1, Tier 2, Tier 3/Daily, Tier 4/5).
- **In-memory Analytics Cache** (`getOrSetAnalyticsCache` in `src/lib/cache/analytics-cache.ts`) with explicit invalidation (`invalidateAnalyticsCache`).
- **Heavy Query Scheduler** (`scheduleHeavyAnalytics` in `src/lib/analytics/query-scheduler.ts`) serializing/throttling Tier 1 and Tier 2 heavy aggregations.
- **Bundled Lightweight Queries** (`getLightweightBundle`) preventing duplicate calls between `ItemAndDailySection` and `WastageAndPlSection`.

---

## 6. Remaining Performance Bottlenecks

| Area | Classification | File / Function | Details |
|---|---|---|---|
| **Confirmed:** `getLightweightBundle` two-stage `Promise.all` | Backend / DB | `src/app/dashboard/page.tsx` (`getLightweightBundle`) | `wastageAnalytics`, `plReport`, and `trendPoints` wait for `tier3` + `dailyTable` to finish before starting, adding sequential latency. |
| **Confirmed:** Unconfigured Prisma Pool | Database | `src/lib/db/client.ts` | Uses default `new PrismaClient()` pool settings; under concurrent `Promise.all` bursts, default pool size can trigger `P2024` connection pool timeouts. |
| **Confirmed:** Monolithic Tier 1 Gate | Backend / UI | `src/app/dashboard/page.tsx` (`Tier1KpiSection`) | All 10 KPI cards wait for the slowest single query in `getAnalyticsKpiDashboardData`. |
| **Suspected:** Recharts Client Bundle | Frontend | `src/components/dashboard/revenue-order-trend-chart.tsx`, `tier5-pl-section.tsx` | Recharts components are statically imported into client bundles; dynamic import (`next/dynamic`) could reduce initial JS parse time (needs bundle/LCP profiling). |

---

## 7. Performance Measurement Milestones

Currently, **no built-in client/server timing instrumentation** is active for these milestones. To measure them accurately:
1. **Login → Auth Success:** `performance.mark()` around `fetch("/api/auth/login")` + `Server-Timing` header in `src/app/api/auth/login/route.ts`.
2. **Auth Success → Dashboard Navigation:** `performance.mark()` before `router.push()` to `/dashboard` mount.
3. **Navigation → First Dashboard Shell:** Next.js `useReportWebVitals` (FCP / TTFB).
4. **Shell → KPI Card Visibility & Dynamic Values:** `performance.mark()` on `<AnalyticsKpiGrid />` mount.
5. **Dashboard Fully Interactive:** Web Vitals INP / TTI.

---

## 8. Recommended Target Architecture & Phased Plan

1. **Phase 1 (Low Risk, High Impact): Instrument & Profile**
   - Add `Server-Timing` headers to `/api/auth/login` and server-side timing logs around `Tier1KpiSection`, `Tier2SalesSection`, and `getLightweightBundle`.
2. **Phase 2 (Low Risk, Medium Impact): Decouple `getLightweightBundle` & Tune Prisma Pool**
   - Split `getLightweightBundle` so `ItemAndDailySection` and `WastageAndPlSection` stream independently without waiting on each other, while respecting `DATABASE_URL` `connection_limit` on the VPS.
3. **Phase 3 (Medium Risk, Medium Impact): Dynamic Imports for Heavy Charts**
   - Lazy-load Recharts-based chart components with `next/dynamic` (`ssr: false`) and skeleton placeholders.
