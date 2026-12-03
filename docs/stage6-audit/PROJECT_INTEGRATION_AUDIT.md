# Project Integration Audit (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Read-only cross-module integration audit of `gulmohar-analytic-dashboard`

---

## 1. Module Implementation Status Matrix

| # | Module | Status | Data Source | Key Evidence |
|---|---|---|---|---|
| 1 | **Petpooja sales ingestion** | **Complete** | PostgreSQL (`sales_orders`, `sales_order_items`, `sales_order_part_payments`) | `src/lib/petpooja/get-orders-client.ts`, `normalizer.ts`, `resolver.ts`, `ingestion-service.ts`, `sync.ts`, `daily-sync.ts`, `enrich-backfill.ts`, `validator.ts` |
| 2 | **Menu & product management** | **Complete** | PostgreSQL (`Product`, `Category`, `OutletProductSetting`) for UI/APIs; `getProducts`/`getCategories` switch on `DATA_SOURCE` | `src/components/dashboard/menu-cost-dashboard.tsx`, `src/app/api/dashboard/menu-cost/route.ts`, `src/app/api/admin/products/route.ts` |
| 3 | **Product variants & channels** | **Partial** | PostgreSQL (`Product.menuType`, `variationName`, `petpoojaName`, `petpoojaShortCode`) | Imported by `scripts/import-petpooja-menu-cost.ts`; resolved by `PetpoojaResolver.resolveProductWithContext`. **Gaps:** Not exposed in `/api/dashboard/menu-cost`, `/api/admin/products`, or `MenuCostDashboard`; broken in `getProductProfitability` (`src/lib/analytics/profitability.ts`) due to UUID vs `productCode` mismatch |
| 4 | **Material costing** | **Partial** | PostgreSQL (`ProductMaterialCost`, `Product.foodCost`) + Mock (`ingredients.json`, `recipes.json`) | `src/lib/analytics/menu-cost.ts` (`resolveApplicableDishCost`, `recordDishCost`). **Gaps:** `runImport` writes `ProductMaterialCost` without updating `Product.foodCost`; `getProductProfitability` fails to join `ProductMaterialCost` (passes `productCode` to UUID column); `Ingredient`/`RecipeItem` CRUD is disconnected from `ProductMaterialCost` |
| 5 | **Purchases** | **Complete** | PostgreSQL (`PurchaseConsumptionCategory`, `MonthlyPurchaseEntry`) | `src/app/api/dashboard/purchases-consumption/route.ts`, `src/lib/analytics/purchases-expenses.ts` (`getPurchasesConsumptionOverview`) |
| 6 | **Inventory & consumption** | **Partial** | PostgreSQL (`MonthlyConsumptionEntry`) | Monetary consumption complete; automated ingredient inventory, stock-on-hand, and POS recipe depletion are **Missing** (deferred per `mock_data/business-rules.md`) |
| 7 | **Wastage** | **Partial** | PostgreSQL (`/dashboard/wastage`, APIs); `DATA_SOURCE`-gated (default `mock`) in `summary.ts` | `src/lib/analytics/live-wastage-prep.ts`, `src/app/api/dashboard/wastage/route.ts`, `src/lib/data/wastage.ts` |
| 8 | **Preparation** | **Partial** | PostgreSQL (`PreparationLog`, `PreparationItem`); Mock (`preparation.json`) in legacy analytics | `src/app/api/dashboard/preparation/route.ts`, `src/lib/analytics/preparation.ts`. Rule-based prep recommendations are **Missing** |
| 9 | **Crockery & breakage** | **Complete** | PostgreSQL (CRUD); `DATA_SOURCE`-gated (default `mock`) for `getBreakage()` analytics | `src/app/api/dashboard/breakage/route.ts`, `src/app/api/operator/breakage/route.ts`, `src/lib/data/breakage.ts` |
| 10 | **Manpower & attendance** | **Partial** | PostgreSQL API (`live-manpower.ts`) unused by UI; active pages read Mock (`employees.json`, `attendance.json`) | `src/components/dashboard/manpower-management.tsx` is never imported; `src/app/dashboard/manpower/page.tsx` reads `mock_data/*.json` |
| 11 | **Profitability** | **Partial** | PostgreSQL (`SalesOrderItem`, `Product`, `ProductMaterialCost`) | `src/app/dashboard/profitability/page.tsx`, `src/lib/analytics/profitability.ts` (`getProductProfitability` broken by UUID vs `productCode` mismatch) |
| 12 | **P&L** | **Complete** | PostgreSQL (`SalesOrder`, `MonthlyConsumptionEntry`, `OperatingExpenseEntry`) | `src/app/dashboard/pl/page.tsx`, `src/lib/analytics/pl.ts` (`calculatePlMetrics`, `getMonthlyPlOverview`) |
| 13 | **Executive dashboard & reports** | **Partial** | Mixed (PostgreSQL + `DATA_SOURCE`-gated + hardcoded Mock) | `src/app/dashboard/page.tsx`, `src/app/dashboard/reports/page.tsx`, `src/lib/analytics/summary.ts` |

---

## 2. Critical Cross-Module Integration Findings

1. **Critical — `getProductProfitability` UUID vs `productCode` Mismatch (`src/lib/analytics/profitability.ts:77-132`)**:
   - `getProductsFromDatabase` (`src/lib/data/products.ts:104`) and `getSaleItems` (`src/lib/data/sale-items.ts:73`) set `product_id = p.productCode || p.id`.
   - `getProductProfitability` passes `productIds` (`productCode` strings) into `prisma.productMaterialCost.findMany({ where: { productId: { in: productIds } } })` against a `@db.Uuid` column, and looks up `costsByProductId` and `dbMetaById` (keyed by UUID `id`) using `productCode` — breaking effective-dated dish costs, `variationName`, and `menuType` channel filtering.
2. **Multi-Outlet Leakage in `getOperationalContributionForRange` (`src/lib/analytics/summary.ts:40`)**:
   - Calls `getOperatingCostsInRange(range)` (`src/lib/analytics/operating-costs.ts:7`) without `scope?.outletId`, summing `OperatingExpenseEntry` across all outlets.
3. **`DATA_SOURCE` Split & Hardcoded Mock Loaders**:
   - `getDataSourceMode()` (`src/lib/data/reader.ts:29`) defaults to `"mock"` when `DATA_SOURCE` is unset, causing Executive Dashboard, Reports, and Breakage KPIs to read `mock_data/*.json` while Sales, Preparation Logs, Menu Cost, and Operating Expenses read PostgreSQL.
   - `getAttendance()`, `getEmployees()`, `getPreparation()`, `getIngredients()`, and `getRecipes()` always read `mock_data/*.json` regardless of `DATA_SOURCE`.
4. **Preparation vs Sales Item Disconnection (`src/lib/analytics/preparation.ts:53-84`)**:
   - `PreparationItem` has no FK to `Product`. `getPreparationVsSoldVsWasted` outputs disjoint `prep:<id>` rows (sold=0) and `product:<id>` rows (prepared=0, wasted=0).
5. **Unmounted Live Manpower UI**:
   - `ManpowerManagement` (`src/components/dashboard/manpower-management.tsx`) + `/api/dashboard/manpower` are wired to PostgreSQL but not rendered on `/dashboard/manpower/page.tsx`.

