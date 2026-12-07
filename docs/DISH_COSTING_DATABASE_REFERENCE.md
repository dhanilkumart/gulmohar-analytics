# Dish Costing & Product Classification Database Reference

**Last Audit Date:** 2026-12-05
**Git Branch:** `dev`
**Environment:** Local PostgreSQL (`gulmohar-analytic-dashboard`)
**Scope:** Permanent reference for Petpooja menu products, internal dishes, product mappings, effective-dated material costs, classifications, and Estimated Contribution calculations.

---

## 1. Document Purpose and Scope

This document is the canonical reference for how menu items, dish-wise material costs, and order-item quantities are stored, linked, and aggregated in Gulmohar Restaurant Analytics.

**Dependent Modules:**
- **Analytics (`/dashboard/analytics`):** Tier 1 `Estimated Contribution` (`src/lib/analytics/summary.ts`, `src/lib/analytics/analytics-kpis.ts`)
- **Profitability (`/dashboard/profitability`):** `getProductProfitability()` (`src/lib/analytics/profitability.ts`)
- **Menu Costing (`/dashboard/menu-cost`):** `resolveApplicableDishCost()`, `recordDishCost()` (`src/lib/analytics/menu-cost.ts`)
- **Petpooja Ingestion:** `PetpoojaResolver`, `PetpoojaIngestionService` (`src/lib/petpooja/resolver.ts`, `src/lib/petpooja/ingestion-service.ts`)

---

## 2. Database Structure (Relevant Tables)

```mermaid
erDiagram
    Category ||--o{ Product : categorizes
    Product ||--o{ ProductMaterialCost : "has effective-dated costs"
    Product ||--o{ OutletProductSetting : "has outlet overrides"
    Product ||--o{ SalesOrderItem : "mapped to"
    SalesOrder ||--o{ SalesOrderItem : contains
    Outlet ||--o{ SalesOrder : "scopes"
    Outlet ||--o{ OutletProductSetting : "scopes"
```

| Table (Prisma Model) | Primary Key | Important Columns | Foreign Keys / Unique Constraints |
|---|---|---|---|
| `categories` (`Category`) | `id` (`Uuid`) | `organizationId`, `categoryCode`, `name`, `isActive` | Unique `(organizationId, categoryCode)` |
| `products` (`Product`) | `id` (`Uuid`) | `organizationId`, `categoryId`, `productCode`, `name`, `menuType` (`NORMAL` \| `DELIVERY` \| `TAKEAWAY` \| `DAY_SPECIAL`), `variationName`, `defaultSellingPrice`, `foodCost` (legacy), `isActive` | FK `categoryId -> categories.id`; Unique `(organizationId, productCode)` |
| `product_material_costs` (`ProductMaterialCost`) | `id` (`Uuid`) | `productId`, `materialCost` (`Decimal`), `effectiveFrom` (`Date`), `createdAt` | FK `productId -> products.id`; stores complete dish-wise material cost |
| `outlet_product_settings` (`OutletProductSetting`) | `id` (`Uuid`) | `outletId`, `productId`, `petpoojaItemId`, `priceOverride`, `isAvailable` | FK `outletId -> outlets.id`, `productId -> products.id`; Unique `(outletId, productId)` |
| `sales_orders` (`SalesOrder`) | `id` (`Uuid`) | `outletId`, `petpoojaOrderId`, `orderDate` (`Date`), `status` (`Success` \| `Cancelled` \| `Complimentary`), `coreTotal` (GST-excl.), `totalAmount` (GST-incl.) | FK `outletId -> outlets.id` |
| `sales_order_items` (`SalesOrderItem`) | `id` (`Uuid`) | `salesOrderId`, `productId` (`Uuid?`), `itemName`, `quantity` (`Decimal`), `unitPrice`, `totalAmount` | FK `salesOrderId -> sales_orders.id`, `productId -> products.id` |

---

## 3. Product Identification and Mapping

- **Internal Identity:** `Product.id` (`Uuid`) is the canonical primary key used by `ProductMaterialCost.productId` and `SalesOrderItem.productId`.
- **Display / Petpooja Code:** `Product.productCode` (e.g., `PP-152`) is used by `getProductsFromDatabase()` and `getSaleItems()` as `product_id`, so analytics joins (`getProductProfitability()`) must map `productCode || id` back to `Product.id` (`Uuid`) before querying `ProductMaterialCost`.
- **Unmapped Historical Items:** `SalesOrderItem.productId = NULL` represents historical items that could not be safely matched (`25,769` all-time rows; `58` rows since `2026-11-01`).

---

## 4. Material-Cost Structure

- **Storage:** `ProductMaterialCost` stores **complete dish-wise material cost** (`materialCost`), not individual ingredient costs.
- **Effective Dating:** `resolveApplicableDishCost(costs, targetDate)` (`src/lib/analytics/menu-cost.ts`) selects the latest `(effectiveFrom, createdAt)` where `effectiveFrom <= targetDate`.
- **Initial Costing Boundary:** All `608` imported `ProductMaterialCost` records have `effectiveFrom = 2026-11-01`. Sales prior to `2026-11-01` return `null` (cost unavailable).
- **GST:** Material costs are stored as raw dish-wise cost amounts (no separate GST flag on `ProductMaterialCost`).

---

## 5. Product Classifications (`Product.menuType`)

- `NORMAL`: Standard dine-in / regular menu dishes.
- `DELIVERY`: Delivery-channel menu items (`[D]` suffix in Petpooja).
- `TAKEAWAY`: Takeaway-channel menu items (`[T]` suffix in Petpooja).
- `DAY_SPECIAL`: Variable-cost Day Special dishes (`Ds-` prefix or client-confirmed Day Specials).
- **Not yet modeled in `Product.menuType`:** `Non-dish item` (`Minaral Water`), `Service/packing charge` (`Parcel Charge`), and `Accompaniment` (`Onion Slice`) are currently stored as `NORMAL`.

---

## 6. Confirmed Costing Rules

### Fixed Material Costs (Client-Confirmed)
| Dish | Code | Cost | Dish | Code | Cost |
|---|---|---:|---|---|---:|
| Boost | `PP-149` | ₹29 | Pesto Grilled Cottage Cheese Steak | `PP-137` | ₹100 |
| Pappad | `PP-574` | ₹18 | Sambar | `PP-319` | ₹15 |
| Kadai Veg | `PP-320` | ₹110 | Mix Veg Raita | `PP-335` | ₹35 |
| Paneer 65 | `PP-321` | ₹75 | Kulfi | `PP-336` | ₹17 |
| Curd | `PP-318` | ₹25 | Payasam | `PP-520` | ₹75 |
| Rasmalai | `PP-523` | ₹47 | | | |

### Portion-Based & Derived Costing Rules (Client-Confirmed)
- `Iddli Single` (`PP-300`): `Steamed Idli (3 pcs)` cost ÷ 3
- `Thattudosa Single` (`PP-304`): `Thattu Dosa` cost (same)
- `Tayir Vada Single` (`PP-323`): `Tayir Vada` cost ÷ 2
- `Ghee Podi Iddly Single` (`PP-325`): `Ghee Podi Idli (3 Pcs)` cost ÷ 3
- `Filter Coffee` (`PP-152`): `Coffee` cost (same)
- `Bhature Single` (`PP-301`): ₹8
- `Vada Sambar Single` (`PP-317`): `Sambar Vada` cost ÷ 2
- `Paneer Pollichadu (Single)` (`PP-343`): `Paneer Pollichadu` cost ÷ 2
- `Gobi 65 (Single)` (`PP-344`): `Gobi 65` cost ÷ 2
- `Puri Single` (`PP-303`): ₹8

---

## 7. Day Special Rules

- All `Ds-` prefix products plus 8 client-confirmed items (`PP-312`, `PP-576`, `PP-522`, `PP-571`, `PP-570`, `PP-521`, `PP-572`, `PP-324`) must be classified as `DAY_SPECIAL`.
- Material cost is **variable** and entered manually by the client (effective-dated in `ProductMaterialCost`). Never invent or fix Day Special costs.
- **UI Requirement (Not Yet Implemented):** When a Day Special dish has sales in a selected period without an applicable cost, display a clear warning (`"Day Special dish cost has not been added for this period."`) and mark `Estimated Contribution` incomplete.

---

## 8. Sales & Contribution Calculation Rules

- **Net Sales:** `SUM(SalesOrder.coreTotal)` where `status = 'Success'` (GST-exclusive).
- **Variable Material Cost (Client Target):** `SUM(eligible quantity × applicable dish material cost)` across **Successful** and **Complimentary** orders (`Cancelled` orders excluded).
- **Estimated Contribution (Client Target):** `Net Sales − Variable Material Cost` (do **not** deduct `OperatingExpenseEntry`, `Wastage`, `Breakage`, or `MonthlyConsumptionEntry`).
- **Current Code Gap:** `getOperationalContributionForRange()` (`src/lib/analytics/summary.ts`) currently deducts `OperatingExpenseEntry` and `getSaleItemsInRange()` (`src/lib/data/sale-items.ts`) excludes `Complimentary` items.

---

## 9. Missing and Unresolved Items (2026-12-05 Audit)

- **Discontinued Menu Items (Do Not Create/Cost):** `Southindian Thali (parcel)` (`PP-314`), `Northindian Meal (parcel)` (`PP-322`) — exist in `Product` for historical sales only.
- **Pending Client Classification:**
  - `Minaral Water` (`PP-302`, 542 qty) — Non-dish item?
  - `Parcel Charge` (`PP-315`, 441 qty) — Service/packing charge?
  - `Onion Slice` (`PP-331`, 8 qty) — Accompaniment without separate cost?

---

## 10. Data Integrity and Safety Rules

1. Never use `Product.productCode` to query `ProductMaterialCost.productId` (`@db.Uuid`).
2. Never overwrite historical `ProductMaterialCost` rows; insert new rows with `effectiveFrom`.
3. Never coerce missing costs to `0` or fall back to `mock_data/*.json`.
4. Never deduct both `ProductMaterialCost` and `MonthlyConsumptionEntry`.
5. Never modify historical `SalesOrder` or `SalesOrderItem` values.

---

## 11. Future Development Instructions

Before modifying product mapping, dish costing, or `Estimated Contribution`:
1. Read this document and `AGENTS.md`.
2. Verify `Product.id` (`Uuid`) vs `Product.productCode` joins.
3. Confirm whether `Complimentary` items are included in material cost and `OperatingExpenseEntry` is excluded from Contribution.

---

## 12. Last Audit Details

- **Date:** 2026-12-05
- **Branch:** `dev`
- **Database Counts:** `91,607` `SalesOrder`, `319,498` `SalesOrderItem`, `701` `Product`, `608` `ProductMaterialCost` (all `effectiveFrom = 2026-11-01`).
- **Files Inspected:** `prisma/schema.prisma`, `src/lib/analytics/summary.ts`, `src/lib/analytics/profitability.ts`, `src/lib/analytics/menu-cost.ts`, `src/lib/data/sale-items.ts`.
