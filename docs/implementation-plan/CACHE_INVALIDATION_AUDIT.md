# CACHE-001 — Application Cache Invalidation and Freshness Audit

**Date:** 2026-12-23  
**Task ID:** `CACHE-001`  
**Branch / Commit:** `performance` / `a2aad9f`  
**Verdict:** **VERIFIED WITH GAPS** (All web-app mutation paths are covered; separate Petpooja worker process boundary remains for `CACHE-002`.)

---

## A. Executive Summary
- All web-application data writers that affect cached Analytics, Sales, and Profitability views call `invalidateAnalyticsCache(organizationId)` (or `invalidateAnalyticsCache(organizationId, "analytics")`) after successful persistence.
- No cross-tenant or cross-outlet cache-key leakage was found.
- **Known Architectural Gap (`CACHE-002`):** The separate `petpooja-sync` worker runs outside the Next.js web process and cannot invalidate the web process's in-memory `analytics-cache.ts` map; web requests observe newly ingested Petpooja orders after the 5-minute freshness / SWR window.

## B. Cache Architecture (`src/lib/cache/analytics-cache.ts`)
- **Lifecycle:** Process-local in-memory `Map` with 5-minute freshness, 30-minute stale-while-revalidate (SWR) retention, and expired-entry deletion.
- **Domains:** `"analytics"` and `"sales"`.
- **Key Structure:** `buildAnalyticsCacheKey({ domain, organizationId, outletId, from, to })` (plus suffixes `:order-health` on `/dashboard/sales` and `:profitability:${menuType ?? "all"}` on `/dashboard/profitability`).

## C. Cache Consumer Inventory
1. **Primary Dashboard (`/dashboard`, `src/app/dashboard/page.tsx`):** 3 cache boundaries (`domain: "analytics"` — Tier 1 KPI, Tier 2 Sales Analysis, Lightweight bundle), keyed by `(organizationId, outletId, from, to)`.
2. **Sales Analytics (`/dashboard/sales`, `src/app/dashboard/sales/page.tsx`):** 2 cache boundaries (`domain: "sales"` — `getSalesPageData` and `getCachedOrderHealth` with `:order-health`), keyed by `(organizationId, outletId, from, to)`.
3. **Profitability (`/dashboard/profitability`, `src/app/dashboard/profitability/page.tsx`):** 1 cache boundary (`domain: "analytics"` with `:profitability:${menuType ?? "all"}`), keyed by `(organizationId, outletId, from, to, menuType)`.

## D. Data-Writer Inventory
| Writer / File | Data Changed | Mutation Type | Invalidation Helper & Scope | Affected Consumers | Result |
|---|---|---|---|---|---|
| `src/app/api/dashboard/mapping/route.ts:478` | Product mappings & historical `SalesOrderItem.productId` | POST (save + reprocess) | `invalidateAnalyticsCache(user!.organizationId)` (both `"analytics"` & `"sales"`) | Dashboard, Sales, Profitability | **PASS** |
| `src/app/api/dashboard/menu-cost/route.ts:239` | `ProductMaterialCost` | POST | `invalidateAnalyticsCache(user!.organizationId)` (both `"analytics"` & `"sales"`) | Dashboard, Sales, Profitability | **PASS** |
| `src/app/api/dashboard/operating-expenses/route.ts:151,190,242` | `ExpenseCategory`, `OperatingExpenseEntry` | POST / DELETE | `invalidateAnalyticsCache(user!.organizationId, "analytics")` | Dashboard (P&L / Contribution) | **PASS** |
| `src/app/api/dashboard/purchases-consumption/route.ts:192,248,304` | `PurchaseConsumptionCategory`, daily entries | POST / DELETE | `invalidateAnalyticsCache(user!.organizationId, "analytics")` | Dashboard (Purchases / Consumption / Contribution) | **PASS** |
| `src/app/api/dashboard/wastage/route.ts:205` | `WastageRecord` | POST | `invalidateAnalyticsCache(user!.organizationId, "analytics")` | Dashboard (Wastage) | **PASS** |
| `src/app/api/dashboard/breakage/route.ts` | `BreakageRecord` | POST / PUT / DELETE | None | Not consumed by Analytics/Sales/P&L | **NOT APPLICABLE** |

## E. Cache-Key Isolation
- Verified by `tests/analytics-cache.test.ts` and `tests/sales-optimization.test.ts`: `organizationId`, `outletId`, `from`, `to`, `domain`, and `menuType` are isolated.

## F. Reliability Verification
- `tests/analytics-cache.test.ts` (6/6) proves: fresh cache hits, stale-while-revalidate background refresh, expired entry deletion & synchronous refetch, in-flight request deduplication, targeted org/domain invalidation, and failed background refresh preserving stale data without unhandled rejections.

## G. Petpooja Worker Boundary (`CACHE-002`)
- `petpooja-sync` runs as a separate systemd/Docker process (`scripts/petpooja-daily-sync.ts`) writing directly to PostgreSQL; it does not share the Next.js process-local `analytics-cache.ts` `Map`.

## H. Test Coverage
- `npx tsx --conditions=react-server --test tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **17/17 passed**.

## I. Findings & Recommendations
- **Architectural Limitation (`CACHE-002`):** Cross-process cache freshness between `petpooja-sync` and the web server remains deferred to `CACHE-002`.
- **No action required** for web-app mutation invalidation.

## J. Final Verdict
- **VERIFIED WITH GAPS** (web-app invalidation verified; separate Petpooja worker process boundary documented for `CACHE-002`).
