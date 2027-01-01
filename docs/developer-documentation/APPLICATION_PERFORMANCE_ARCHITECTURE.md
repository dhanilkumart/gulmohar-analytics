# Gulmohar Analytics — Application-Wide Performance & Loading Architecture

> **Scope:** Read-only architectural audit and migration plan across all authenticated application routes.

---

## 1. Existing Application Architecture

- **Framework:** Next.js `16.3.4` App Router + React Server Components (RSC).
- **Database & ORM:** PostgreSQL via Prisma `^6.19.3` (`src/lib/db/client.ts`).
- **Existing Shared Primitives:**
  - `NavLink` (`src/components/layout/nav-link.tsx`) with `useLinkStatus()` pending spinner.
  - `DashboardLoadingSkeleton` (`src/components/layout/dashboard-loading-skeleton.tsx`) used by `loading.tsx` across `/dashboard` and 13 sub-routes.
  - `AnalyticsSectionBoundary` (`src/components/dashboard/analytics-section-boundary.tsx`) for section-level error isolation.
  - `getOrSetAnalyticsCache` (`src/lib/cache/analytics-cache.ts`) + `scheduleHeavyAnalytics` (`src/lib/analytics/query-scheduler.ts`).
- **TanStack Query / GraphQL:** Not installed; not needed for RSC-first pages.

---

## 2. Route-by-Route Performance Audit

| Route | Rendering Pattern | `loading.tsx` | `<Suspense>` | Key Bottleneck / Observation |
|---|---|---|---|---|
| `/dashboard` | RSC + 4 `<Suspense>` sections | Yes | Yes (4) | **Reference implementation:** `AnalyticsKpiGrid` renders 10 KPI card shells in fallback; `getLightweightBundle` still couples Tier 3/Daily with Wastage/P&L. |
| `/dashboard/sales` | RSC + `<Suspense>` + `scheduleHeavyAnalytics` + cache | Yes | Yes | Well-structured; shares `AnalyticsSectionBoundary` + `getOrSetAnalyticsCache`. |
| `/dashboard/purchases-consumption` | Thin RSC auth shell → `<PurchasesConsumptionDashboard />` (Client) | Yes | No | Client component fetches `/api/dashboard/purchases-consumption` on mount; no static KPI/tab shell shown until client fetch resolves. |
| `/dashboard/pl` | Blocking RSC (`Promise.all([getMonthlyPlReport, getComparativeMonthlyPlReport])`) | Yes | No | Both P&L reports must finish before any page content streams; no section-level `<Suspense>` or `AnalyticsSectionBoundary`. |
| `/dashboard/wastage` | Blocking RSC (`Promise.all([getWastageAnalytics, departments, masterOptions])`) | Yes | No | Waits for all 3 queries before rendering; no section-level `<Suspense>`. |
| `/operator/entry` | Thin RSC (`getCurrentUser` + `resolveRestaurantContext`) → `<OperatorPortal />` | No | No | Lightweight; no heavy analytics queries. |

---

## 3. Common & Page-Specific Problems

1. **Common:** Blocking RSC pages (`/dashboard/pl`, `/dashboard/wastage`) wait for all `Promise.all` queries before streaming any UI, even though `loading.tsx` covers initial route entry.
2. **Page-specific (`/dashboard/purchases-consumption`):** Client-side `fetch()` on mount hides the entire KPI + tab shell behind a generic loading state instead of showing static card shells with value skeletons.
3. **Page-specific (`/dashboard`):** `getLightweightBundle` runs two sequential `Promise.all` stages, coupling `ItemAndDailySection` and `WastageAndPlSection`.

---

## 4. Proposed Shared Component Architecture (Zero New Dependencies)

1. **`NavLink` (`src/components/layout/nav-link.tsx`):** Already centralised with `useLinkStatus()`.
2. **`DashboardLoadingSkeleton` (`src/components/layout/dashboard-loading-skeleton.tsx`):** Already centralised for route-level `loading.tsx`.
3. **`AnalyticsSectionBoundary` (`src/components/dashboard/analytics-section-boundary.tsx`):** Reuse across `/dashboard/pl`, `/dashboard/wastage`, and `/dashboard/purchases-consumption` to isolate section errors.
4. **Progressive KPI Shell Pattern (`MetricCard` + `isLoading` prop):**
   - Already implemented in `AnalyticsKpiGrid` (`src/components/dashboard/analytics-kpi-grid.tsx`) using `MetricCardProps.value: ReactNode`.
   - Extend the same `isLoading` shell pattern to `PlSummaryCards` and `PurchasesConsumptionDashboard` KPI cards so static titles/layouts render immediately while values load.

---

## 5. Proposed Data-Fetching Conventions

- **Keep consolidated server queries** (`getAnalyticsKpiDashboardData`, `getMonthlyPlReport`, `getWastageAnalytics`); do **not** split into per-card HTTP requests (avoids Prisma `P2024` pool exhaustion).
- **Use `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics`** for all heavy multi-table aggregations.
- **Wrap independent server sections in `<AnalyticsSectionBoundary><Suspense>`** (e.g., `PlOverviewSection` vs `ComparativePlSection` in `/dashboard/pl`).

---

## 6. Recommended Folder & File Organisation

- `src/components/layout/` — `nav-link.tsx`, `dashboard-loading-skeleton.tsx`, `page-container.tsx`
- `src/components/dashboard/` — `analytics-section-boundary.tsx`, `ui-kit.tsx` (`MetricCard`), domain cards with `isLoading` support
- `src/lib/cache/analytics-cache.ts` & `src/lib/analytics/query-scheduler.ts` — shared cache & concurrency control

---

## 7. Migration Plan: Dashboard & Purchases & Consumption

1. **Dashboard (`/dashboard`):** Decouple `getLightweightBundle` in `src/app/dashboard/page.tsx` so `ItemAndDailySection` and `WastageAndPlSection` stream independently.
2. **Purchases & Consumption (`/dashboard/purchases-consumption`):** Render static `Total Purchases` and `Total Consumption` KPI card shells with `<Skeleton>` values while `/api/dashboard/purchases-consumption` loads, and wrap sections in `AnalyticsSectionBoundary`.

---

## 8. Migration Plan: Remaining Routes

1. **P&L (`/dashboard/pl`):** Split `getMonthlyPlReport` and `getComparativeMonthlyPlReport` into two `<AnalyticsSectionBoundary><Suspense>` sections.
2. **Wastage (`/dashboard/wastage`):** Wrap `WastageRecordsSection` in `<AnalyticsSectionBoundary><Suspense>`.

---

## 9. Testing & Performance Measurement Strategy

- Add `Server-Timing` headers to `/api/auth/login` and `/api/dashboard/purchases-consumption`.
- Verify every migrated route with `npx tsc --noEmit`, `npm run build`, and browser navigation checks.

---

## 10. Priorities & Risks

1. **Priority 1 (Low Risk):** Progressive KPI shells in `PurchasesConsumptionDashboard`.
2. **Priority 2 (Low Risk):** Section-level `<Suspense>` + `<AnalyticsSectionBoundary>` in `/dashboard/pl`.
3. **Priority 3 (Medium Risk):** Decouple `getLightweightBundle` in `/dashboard` (monitor Prisma pool usage).

---

## 11. Complete Route Inventory & Architectural Checks

### Complete `src/app/**/page.tsx` Inventory (21 Routes)
- **Needs Progressive Loading (8 routes):**
  - `/dashboard`, `/dashboard/analytics`, `/dashboard/sales`, `/dashboard/purchases-consumption`, `/dashboard/pl`, `/dashboard/profitability`, `/dashboard/executive`, `/dashboard/wastage`
- **Already Sufficiently Lightweight / Interactive CRUD (13 routes):**
  - `/dashboard/activity-logs`, `/dashboard/breakage`, `/dashboard/documentation`, `/dashboard/manpower`, `/dashboard/mapping`, `/dashboard/master-data`, `/dashboard/menu-cost`, `/dashboard/operating-expenses`, `/dashboard/reports`, `/dashboard/users`, `/operator/entry`, `/orders`, `/login`

### Shared Component & Convention Checks
- **Server & Client Compatibility:** `DashboardLoadingSkeleton` and `MetricCard` (`value: ReactNode`) work in both Server and Client Components. `AnalyticsSectionBoundary` is a Client Component error boundary suitable for wrapping `<Suspense>` in RSCs and interactive client sections.
- **Reusable Conventions:**
  - *Page-level:* `loading.tsx` → `DashboardLoadingSkeleton`
  - *Section-level:* `<AnalyticsSectionBoundary><Suspense fallback={...}>`
  - *KPI/Summary Cards:* Static card shells with `<Skeleton>` in `value` while `isLoading` is true
  - *Tables:* `StandardDataTable` `loading` prop
  - *Empty & Error States:* `EmptyState` + `AnalyticsSectionBoundary`
- **Client-Fetching Pages (`/dashboard/purchases-consumption`):** Keep as Client Components; render static `MetricCard` shells with `<Skeleton>` values during `fetch()` instead of converting to RSC.
- **Caching & Scheduler:** Reuse `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics` for heavy multi-table aggregations; do **not** apply to lightweight CRUD/master-data routes.
- **Prisma Concurrency:** When decoupling `getLightweightBundle` in `/dashboard` or adding `<Suspense>` in `/dashboard/wastage`, keep queries grouped per section rather than firing unbounded parallel queries, to avoid `P2024` pool timeouts.
