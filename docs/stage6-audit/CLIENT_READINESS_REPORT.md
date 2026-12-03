# Client Readiness Report (Stage 6)

**Audit Date:** 2026-12-03  
**Project:** `gulmohar-analytic-dashboard`  
**Overall Readiness Status:** **Partial (Not Ready for Client Production Sign-Off)**

---

## 1. Completed Areas

- **Petpooja Sales Ingestion & Historical Data:** **Complete** — 91,607 `SalesOrder` and 319,498 `SalesOrderItem` records (293,729 mapped, 25,769 unmapped) verified intact in PostgreSQL with zero duplicates.
- **P&L & Purchases/Consumption:** **Complete** — PostgreSQL-backed `getMonthlyPlOverview` and `getPurchasesConsumptionOverview` accurately compute Gross Profit and Estimated Operating Result without purchase/consumption double-counting.
- **Core Build & Schema:** **Complete** — `npx prisma validate`, `npx tsc --noEmit`, and `npm run build` (47/47 pages) all pass with exit code `0`.

## 2. Incomplete Areas

- **Profitability & Material Costing:** **Partial** — `getProductProfitability()` has a UUID vs `productCode` mismatch that breaks `ProductMaterialCost` and `menuType` joins.
- **Product Variants & Channels:** **Partial** — Imported and resolved by Petpooja, but not exposed in `/api/dashboard/menu-cost`, `/api/admin/products`, or `MenuCostDashboard`.
- **Wastage, Preparation, Breakage & Manpower:** **Partial** — Live PostgreSQL APIs exist, but `DATA_SOURCE` defaults to `"mock"` for `summary.ts`/Executive/Reports, and `/dashboard/manpower` reads `mock_data/*.json` while `ManpowerManagement` is unmounted.

## 3. Critical Issues

1. **`getProductProfitability()` UUID vs `productCode` Mismatch (`src/lib/analytics/profitability.ts:77-132`)** — Passes `productCode` strings into `prisma.productMaterialCost.findMany({ where: { productId: { in: productIds } } })` (`@db.Uuid`), breaking effective-dated dish costs, `variationName`, and `menuType` channel filtering.
2. **Hardcoded `SESSION_SECRET` Fallback (`src/lib/auth/session.ts`)** — Falls back to `DEFAULT_SECRET` in production if `SESSION_SECRET` is unset (and `.env` currently omits `SESSION_SECRET`).

## 4. High-Priority Issues

1. **Multi-Outlet Leakage (`src/lib/analytics/summary.ts:40`)** — `getOperationalContributionForRange` calls `getOperatingCostsInRange(range)` without `scope?.outletId`.
2. **Net Sales Definition Mismatch (`src/lib/data/sales.ts:86-93` vs `pl.ts:65`)** — Executive Dashboard, Sales, and Reports display GST-inclusive `totalAmount` as "Net Sales", while P&L uses `coreTotal` (Excl. GST).
3. **Open Redirect on Login (`src/app/login/page.tsx`)** — Unvalidated `returnUrl` redirect.
4. **Department Creation `500` (`src/app/api/admin/departments/route.ts:140`)** — Passes raw `outletId` instead of `targetOutletId` to `prisma.department.create`.
5. **Missing Organization/Outlet Ownership Checks** — `preparation-items/route.ts` (`POST`/`PUT`) and `products/route.ts` (`POST` `outletOverrides`).
6. **6 Failing Test Files** — `orders.test.ts`, `petpooja-ingestion.test.ts`, `petpooja-resolver.test.ts`, `petpooja-sync.test.ts`, `restaurant-context.test.ts`, `sales-data-source.test.ts`.

## 5. Medium / Low-Priority Issues

- **Medium:** `DATA_SOURCE` defaults to `"mock"` in `src/lib/data/reader.ts:29`; `ManpowerPage` and `WastageDocumentationPage` skip `requireUser()`; `Dockerfile` runs as `root` and omits `docs/`; `compose.prod.yaml` lacks `healthcheck` and log rotation; no automated/tested DB restore; client dashboards (`MenuCostDashboard`, `PlDashboard`, etc.) get stuck on `"Loading ..."` on fetch failure; `ProfitabilityPage` channel links drop date-range params.
- **Low:** `"Export PDF"` button is a stub (`report-export-controls.tsx`); `<NotificationCenter />` shows hardcoded demo items; `ManpowerManagement` is unmounted; `ROLE_PERMISSIONS` in `permissions.ts` is unused.

## 6. Known Limitations

- Automated ingredient inventory / stock-on-hand / POS recipe depletion and rule-based prep recommendations are **Missing** (deferred per `mock_data/business-rules.md`).
- `PreparationItem` has no FK to `Product`, preventing per-item sell-through reconciliation.

## 7. Recommended Implementation Order

1. Fix `getProductProfitability()` UUID vs `productCode` join and enforce `SESSION_SECRET` in production.
2. Fix `getOperationalContributionForRange` outlet scoping, `departments/route.ts` `targetOutletId`, `login/page.tsx` `returnUrl` validation, and `preparation-items`/`products` ownership checks.
3. Align `Net Sales` (`coreTotal` vs `totalAmount`) across Sales/Executive/P&L and configure `DATA_SOURCE=database` consistently.
4. Harden `Dockerfile` (non-root user, copy `docs/`), `compose.prod.yaml` (`healthcheck`, log rotation), and test PostgreSQL backup/restore.
5. Resolve the 6 failing test suites and clean up UI stubs/loading-error states.

