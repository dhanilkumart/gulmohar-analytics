# Existing PostgreSQL Database & Data Audit

**Audit Date:** 2026-12-06
**Git Branch:** `dev`
**Scope:** Read-only audit of PostgreSQL schema, `Product` / `ProductMaterialCost` data, creation workflows, UI, and DB administration tools.

---

## 1. Database Architecture & Configuration

- **Database Engine:** PostgreSQL `16-alpine` (`compose.yaml` service `postgres`, container `gulmohar-postgres`).
- **Connection:** Prisma Client (`@prisma/client` `6.19.3`) via `src/lib/db/client.ts` using `DATABASE_URL` in `.env` (no credentials exposed).
- **Schema & Migrations:** `prisma/schema.prisma` (validated via `npx prisma validate`).
- **Data Ingestion / Import:**
  - `scripts/import-petpooja-menu-cost.ts` (imports Petpooja menu CSV and Excel `Costing` worksheet into `Product`, `ProductMaterialCost`, `OutletProductSetting`).
  - `src/lib/petpooja/ingestion-service.ts` & `src/lib/petpooja/daily-sync.ts` (ingests `SalesOrder` and `SalesOrderItem`).

---

## 2. Relevant Table Relationships

- `Category` (`categories`) `1 -> N` `Product` (`products`) via `categoryId` (`Uuid`).
- `Product` (`products`) `1 -> N` `ProductMaterialCost` (`product_material_costs`) via `productId` (`Uuid`).
- `Product` (`products`) `1 -> N` `OutletProductSetting` (`outlet_product_settings`) via `productId` (`Uuid`), `Outlet` (`outlets`) `1 -> N` `OutletProductSetting` via `outletId` (`Uuid`).
- `SalesOrder` (`sales_orders`) `1 -> N` `SalesOrderItem` (`sales_order_items`) via `salesOrderId` (`Uuid`).
- `Product` (`products`) `1 -> N` `SalesOrderItem` (`sales_order_items`) via `productId` (`Uuid?`, nullable for unmapped historical items).

---

## 3. Product Creation & Cost-Entry Workflow

- **Product Creation:** `/dashboard/master-data` (`src/components/admin/products-section.tsx`) -> `POST /api/admin/products` (`src/app/api/admin/products/route.ts`), or bulk-imported via `scripts/import-petpooja-menu-cost.ts`.
- **Material Cost Entry:** `/dashboard/menu-cost` (`src/components/dashboard/menu-cost-dashboard.tsx`) -> `POST /api/dashboard/menu-cost` -> `recordDishCost()` (`src/lib/analytics/menu-cost.ts`), which inserts a new `ProductMaterialCost` row with `effectiveFrom` and syncs `Product.foodCost` when `effectiveFrom` is today (IST).
- **Cost Resolution:** `resolveApplicableDishCost(costs, targetDate)` (`src/lib/analytics/menu-cost.ts`) selects the latest `(effectiveFrom, createdAt)` where `effectiveFrom <= targetDate`.

---

## 4. Existing Product & Material-Cost Statistics (Verified 2026-12-06)

- **Total `Product` rows:** **701** (`701` active, `0` inactive)
  - `NORMAL`: **264**
  - `TAKEAWAY`: **223**
  - `DELIVERY`: **186**
  - `DAY_SPECIAL`: **28**
- **Total `ProductMaterialCost` rows:** **608**
  - Distinct products with costs: **608**
  - Products without costs: **93** (`701 - 608`)
  - `effectiveFrom` dates: All **608** rows have `effectiveFrom = 2026-11-01T00:00:00.000Z`.
- **Sample `ProductMaterialCost` records:**
  - `PP-512` (`Gobi Manchurian Dry (single)`): `₹22.21` (`effectiveFrom: 2026-11-01`)
  - `PP-328` (`Ds-paneer Pasanda`): `₹130.42` (`effectiveFrom: 2026-11-01`)
  - `PP-316` (`Missi Rotti`): `₹10.72` (`effectiveFrom: 2026-11-01`)
  - `PP-313` (`Ds-amrthsari Thali`): `₹205.92` (`effectiveFrom: 2026-11-01`)
  - `PP-228_[T]` (`Cheese Dosa [T]`): `₹67.91` (`effectiveFrom: 2026-11-01`)

---

## 5. Pending Product List Audit (46+ Products)

All queried products already exist in `Product` with `isActive = true` and `materialCosts = []` (zero conflicting cost records):

1. **11 Fixed-Cost Products (all `menuType = NORMAL`, no cost record):**
   - `PP-149` (`Boost`), `PP-574` (`Pappad`), `PP-320` (`Kadai Veg`), `PP-321` (`Paneer 65`), `PP-318` (`Curd`), `PP-523` (`Rasmalai`), `PP-137` (`Pesto Grilled Cottage Cheese Steak`), `PP-319` (`Sambar`), `PP-335` (`Mix Veg Raita`), `PP-336` (`Kulfi`), `PP-520` (`Payasam`).
2. **10 Portion-Based / Derived-Cost Products (all `menuType = NORMAL`, no cost record):**
   - `PP-300` (`Iddli Single`), `PP-304` (`Thattudosa Single`), `PP-323` (`Tayir Vada Single`), `PP-325` (`Ghee Podi Iddly Single`), `PP-152` (`Filter Coffee`), `PP-301` (`Bhature Single`), `PP-317` (`Vada Sambar Single`), `PP-343` (`Paneer Pollichadu (Single)`), `PP-344` (`Gobi 65 (Single)`), `PP-303` (`Puri Single`).
3. **Day Special Products:**
   - **28** `Ds-` products already have `menuType = DAY_SPECIAL`.
   - **8** client-confirmed Day Specials (`PP-312`, `PP-576`, `PP-522`, `PP-571`, `PP-570`, `PP-521`, `PP-572`, `PP-324`) currently have `menuType = NORMAL` and require updating to `DAY_SPECIAL`.
4. **Discontinued Historical Products:** `PP-314` (`Southindian Thali (parcel)`), `PP-322` (`Northindian Meal (parcel)`) — exist in `Product` for historical sales only.
5. **Pending Classification:** `PP-302` (`Minaral Water`), `PP-315` (`Parcel Charge`), `PP-331` (`Onion Slice`) — currently `menuType = NORMAL`, no cost record.

---

## 6. Cost-History Behaviour

`ProductMaterialCost` supports multiple historical records per `Product.id` (`Uuid`). Adding a new cost via `recordDishCost()` appends a row with `effectiveFrom` rather than overwriting historical rows.

---

## 7. Current Menu-Cost UI Workflow

- **Route:** `/dashboard/menu-cost` (`src/app/dashboard/menu-cost/page.tsx` -> `MenuCostDashboard` in `src/components/dashboard/menu-cost-dashboard.tsx`).
- **Capabilities:** Lists products with current effective-dated cost, allows recording a new `ProductMaterialCost` (`effectiveFrom` + `materialCost`), and displays cost history.
- **Gap:** Does not expose `menuType` (`NORMAL`, `DELIVERY`, `TAKEAWAY`, `DAY_SPECIAL`) or `variationName` editing.

---

## 8. Database Administration Tools

`compose.yaml` and `compose.prod.yaml` include **no** `pgAdmin`, `Adminer`, or other web-based PostgreSQL administration UI.

---

## 9. Gaps, Risks & Recommendations

1. **Zero Cost Conflicts:** None of the 21 fixed/derived-cost products have existing `ProductMaterialCost` rows, so inserting `effectiveFrom = 2026-11-01` records will not overwrite anything.
2. **Day Special Misclassification:** Update `menuType` from `NORMAL` to `DAY_SPECIAL` for the 8 non-`Ds-` Day Special products.
3. **Petpooja Mapping:** `OutletProductSetting.petpoojaItemId` is `null` for imported items; resolution relies on `productCode` / exact name + channel.
