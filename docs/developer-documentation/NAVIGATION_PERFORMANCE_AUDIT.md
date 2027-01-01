# Internal Navigation Performance Audit

> **Scope:** Read-only investigation of sidebar navigation and page-to-page transitions (specifically **Wastage → Dashboard** vs **Dashboard → Wastage**).

---

## 1. Actual Sidebar Navigation Flow

- **Component:** `NavLink` (`src/components/layout/nav-link.tsx`), rendered inside the sidebar (`src/components/layout/app-shell.tsx`).
- **Mechanism:** Uses standard Next.js `<Link>` (not `router.push`) and reads `usePathname()` + `useSearchParams()` to preserve the active date-range query string across route transitions.
- **Pending Feedback:** `NavLink` has **no pending/loading state** (`useLinkStatus` or transition indicator). Active state is derived purely from `usePathname()`.
- **Repeated Clicks:** Because there is no immediate visual feedback when a destination lacks a `loading.tsx`, users perceive the click as unregistered and click repeatedly, queuing duplicateRSC navigation requests.

---

## 2. Route & Layout Architecture

- Every major sub-route under `src/app/dashboard/` has its own `loading.tsx` boundary (13 routes total, including `wastage/loading.tsx`, `analytics/loading.tsx`, `pl/loading.tsx`, `purchases-consumption/loading.tsx`, `sales/loading.tsx`).
- **Confirmed Missing Boundary:** **`src/app/dashboard/loading.tsx` does NOT exist.**

---

## 3. Trace of the Four Navigation Paths

| Navigation Path | Behaviour & Why |
|---|---|
| **Dashboard → Wastage** | **Fast:** `src/app/dashboard/wastage/loading.tsx` exists, so Next.js immediately swaps to the Wastage loading skeleton while `WastagePage` (`getRestaurantContext()`, `getWastageAnalytics()`, `departments`, `masterOptions`) resolves on the server. |
| **Wastage → Dashboard** | **Noticeable delay with no feedback:** `src/app/dashboard/loading.tsx` is **missing**. Next.js must wait for `DashboardPage` (`force-dynamic`, `getDashboardSalesScope()`, `searchParams`) to respond from the server before committing the navigation, leaving the user on the Wastage page with no visual indication that the click registered. |
| **Dashboard → Another Analytics Page** | **Fast:** Destination routes (`analytics`, `pl`, `sales`, `purchases-consumption`) all have `loading.tsx`, giving instant skeleton feedback. |
| **Another Analytics Page → Dashboard** | **Same delay:** Exhibits the exact same pause as Wastage → Dashboard because `/dashboard` lacks `loading.tsx`. |

---

## 4. Confirmed vs Suspected Bottlenecks

- **Confirmed:** Missing `src/app/dashboard/loading.tsx` prevents Next.js from showing an immediate loading skeleton when navigating *to* `/dashboard`.
- **Confirmed:** `NavLink` (`src/components/layout/nav-link.tsx`) provides no pending/active-transition feedback.
- **Confirmed:** `/dashboard` is `export const dynamic = "force-dynamic"`, so every visit executes `getDashboardSalesScope()` on the server before streaming `<Suspense>` sections.
- **Suspected:** Under concurrent navigation or repeated clicks, `getDashboardSalesScope()` + `Tier1KpiSection` / `Tier2SalesSection` queries may contend on the default Prisma connection pool (`src/lib/db/client.ts`).

---

## 5. Exact Files & Functions Responsible

- `src/components/layout/nav-link.tsx` (`NavLink`) — sidebar `<Link>` without pending state.
- `src/app/dashboard/page.tsx` (`DashboardPage`, `dynamic = "force-dynamic"`) — missing sibling `loading.tsx`.
- `src/app/dashboard/wastage/loading.tsx` — present, explaining why Dashboard → Wastage feels instant.

---

## 6. Recommended Standard Next.js Solution

1. **Add `src/app/dashboard/loading.tsx`** matching the dashboard shell + KPI/chart skeleton layout so Next.js immediately renders the loading state on any navigation to `/dashboard`.
2. **Add subtle pending feedback in `NavLink`** (`src/components/layout/nav-link.tsx`) using Next.js `useLinkStatus()` (or `aria-busy` / subtle opacity/spinner) so users immediately see their click registered.
3. **Do not** disable `force-dynamic` or weaken `getDashboardSalesScope()`, and **do not** force-prefetch all heavy analytics routes (which would trigger unnecessary database load).

---

## 7. Measuring Click-to-Navigation vs Navigation-to-Render

- **Click-to-Navigation:** `performance.mark("nav-click")` in `NavLink` `onClick` → `usePathname()` change effect (`performance.measure`).
- **Navigation-to-Render:** `performance.mark("dashboard-shell")` in `DashboardPage` / `loading.tsx` → `AnalyticsKpiGrid` mount.

---

## 8. Risks & Regression Tests

- **Risk:** Low — adding `loading.tsx` and `useLinkStatus` in `NavLink` are standard Next.js App Router primitives and do not alter auth, data fetching, or caching.
- **Verification:** Verify in browser that clicking `Dashboard` from `Wastage` immediately displays the `/dashboard` skeleton, and that `npx tsc --noEmit` and `npm run build` pass.
