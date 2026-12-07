# Gulmohar Restaurant Analytics — Business Workflow & System Guide

**Document Date:** 2026-12-07
**Audience:** Restaurant Owners, Operations Managers, and Finance Teams
**Scope:** End-to-end business workflow, data sources, calculations, automation vs. manual entry, and verified implementation status.

---

## 1. Executive Summary

Gulmohar Restaurant Analytics brings together **automated POS sales data from Petpooja** and **manually entered operational & financial records** (dish material costs, monthly purchases, monthly consumption, operating expenses, kitchen preparation, wastage, and crockery breakage) into a single PostgreSQL-backed management dashboard.

- **Automated:** Petpooja sales order ingestion (`91,607` historical orders / `319,498` order items verified in PostgreSQL) and scheduled daily sync capability (`compose.sync.yaml`).
- **Manual:** Dish-wise material costs, monthly purchases, monthly consumption, operating expenses, preparation logs, wastage, and breakage.
- **Deferred / Not Implemented:** Automated ingredient inventory/stock-on-hand, POS recipe depletion, Manpower & Attendance live UI, and Maintenance Log.

---

## 2. Application Architecture in Simple Terms

1. **Data Collection:** Petpooja sends/serves order and menu data; managers and operators enter monthly financial totals and daily kitchen logs through web forms.
2. **Central Database (PostgreSQL):** All verified records are stored in PostgreSQL (`Product`, `ProductMaterialCost`, `SalesOrder`, `SalesOrderItem`, `MonthlyPurchaseEntry`, `MonthlyConsumptionEntry`, `OperatingExpenseEntry`, `PreparationLog`, `WastageRecord`, `BreakageRecord`).
3. **Analytics & Dashboards:** Server-side calculations read PostgreSQL (or `mock_data/*.json` for legacy modules when `DATA_SOURCE` is unset) and display KPIs, trends, and tables across `/dashboard/analytics`, `/dashboard/sales`, `/dashboard/profitability`, `/dashboard/pl`, and operational pages.

---

## 3. Data Sources

| Data Area | Primary Source | Storage | Entry Method |
|---|---|---|---|
| **Sales & Orders** | Petpooja Get Orders API / Webhook | PostgreSQL (`sales_orders`, `sales_order_items`) | Automated sync + historical backfill |
| **Menu & Products** | Petpooja Menu CSV | PostgreSQL (`products`, `categories`, `outlet_product_settings`) | Menu import script + Menu & Cost UI |
| **Dish Material Costs** | Costing Workbook / Manager Entry | PostgreSQL (`product_material_costs`) | Initial Excel import (`2026-11-01`) + UI |
| **Purchases & Consumption** | Monthly Accounting Totals | PostgreSQL (`monthly_purchase_entries`, `monthly_consumption_entries`) | Manual monthly entry (`/dashboard/purchases-consumption`) |
| **Operating Expenses** | Monthly Expense Totals | PostgreSQL (`operating_expense_entries`) | Manual monthly entry (`/dashboard/operating-expenses`) |
| **Preparation, Wastage, Breakage** | Kitchen & Floor Logs | PostgreSQL (`preparation_logs`, `wastage_records`, `breakage_records`) | Manual entry (`/operator/entry`, `/dashboard/wastage`, `/dashboard/breakage`) |
| **Manpower & Attendance** | Sample Fixtures | `mock_data/employees.json`, `attendance.json` | Mock data (live UI deferred) |

---

## 4. Complete Application Workflow Diagram

```mermaid
flowchart LR
    PP["Petpooja POS\n(Orders API + Menu CSV)"] -->|"Daily Sync / Import"| DB[("PostgreSQL Database")]
    MGR["Manager / Accountant\n(Costs, Purchases, Consumption, Expenses)"] -->|"Web Forms"| DB
    OP["Kitchen / Floor Operator\n(Prep, Wastage, Breakage)"] -->|"Operator Portal"| DB
    DB -->|"Tier 1 & 2"| AN["Analytics (/dashboard/analytics)"]
    DB -->|"Dish Margins"| PR["Profitability (/dashboard/profitability)"]
    DB -->|"Monthly P&L"| PL["P&L (/dashboard/pl)"]
    DB -->|"Order Details"| SA["Sales & Orders (/dashboard/sales, /orders)"]
```

---

## 5. Module-by-Module Business Explanation

- **A. Petpooja Integration & Sales Import:** Fetches orders via `PetpoojaGetOrdersClient`, normalizes totals/taxes/discounts/charges, prevents duplicates by `petpoojaOrderId`, and stores `Success`, `Cancelled`, and `Complimentary` orders. Daily automatic sync is implemented in `daily-sync.ts` and `compose.sync.yaml` (runs when the sync container/cron is active).
- **B. Menu & Product Master:** Imports Petpooja menu items into `Product` (`PP-<Short_Code>`), classifying `NORMAL`, `DELIVERY` (`[D]`), `TAKEAWAY` (`[T]`), and `DAY_SPECIAL` (`Ds-`). `PetpoojaResolver` matches incoming sales items by: (1) `OutletProductSetting.petpoojaItemId`, (2) `Product.productCode` + channel, (3) exact `Product.name` + channel + variation. Unmatched items remain `productId = NULL`.
- **C. Dish Material Costing:** `ProductMaterialCost` stores complete dish-wise material costs with `effectiveFrom` dates (`2026-11-01` onwards). Updating a cost appends a new row and preserves history.
- **D. Sales Analytics:** Reports GST-inclusive `Total Sales`, GST-exclusive `Net Sales`, `Net Orders`, `Total Pax`, `APC`, `Average Order Value`, `Average Sales`, `Cancelled Invoice Value`, and `Complimentary Value` separately.
- **E. Purchases:** Tracks monthly purchase totals by category (`MonthlyPurchaseEntry`) for reporting.
- **F. Consumption:** Tracks monthly actual consumption totals (`MonthlyConsumptionEntry`) used in P&L Gross Profit (separate from Purchases; no automated stock depletion).
- **G. Wastage:** Quantity-only tracking (`WastageRecord` + `PreparationLog`). Not deducted from `Estimated Contribution` or P&L.
- **H. Preparation:** Tracks kitchen batch preparation (`PreparationLog`). Currently disconnected from `Product` (no FK between `PreparationItem` and `Product`).
- **I. Crockery & Breakage:** Quantity-only tracking (`BreakageRecord`). Not deducted from `Estimated Contribution` or P&L.
- **J. Operating Expenses:** Monthly rent, utilities, staff, and other operating expenses (`OperatingExpenseEntry`) used in P&L.
- **K. Profitability & Estimated Contribution:** `Contribution = Net Sales (GST-exclusive, Success only) − Variable Material Cost`. *(Note: Current code in `summary.ts` still deducts `OperatingExpenseEntry` and excludes `Complimentary` quantities from material cost — flagged as a pending alignment.)*
- **L. Profit & Loss (`/dashboard/pl`):** `Gross Profit = Net Sales (coreTotal) − Actual Consumption`; `Estimated Operating Result = Gross Profit − Operating Expenses`.
- **M. Executive Dashboard & Reports:** `/dashboard/analytics` implements **Tier 1 (10 KPI cards)** and **Tier 2 (Sales Performance Trend + Category-wise Sales)**; Tiers 3–5 are pending.

---

## 6. Module Integration & Data Relationships

- `Category` → `Product` (`productCode` = `PP-<Short_Code>`) → `ProductMaterialCost` (`effectiveFrom`)
- `SalesOrder` (`status`: `Success` | `Cancelled` | `Complimentary`) → `SalesOrderItem` (`productId` → `Product.id`)
- `Outlet` scopes all sales, purchases, consumption, operating expenses, and `OutletProductSetting`.

---

## 7. Business Calculations & Definitions

- **Total Sales:** `SUM(SalesOrder.totalAmount)` where `status = 'Success'` (GST-inclusive)
- **Net Sales:** `SUM(SalesOrder.coreTotal)` where `status = 'Success'` (GST-exclusive)
- **Average Sales:** `Total Sales ÷ Inclusive Calendar Days` (including closed days)
- **APC:** `Total Sales ÷ Total Recorded Pax`
- **Average Order Value:** `Total Sales ÷ Net Orders`
- **P&L Gross Profit:** `Net Sales − Monthly Consumption`
- **P&L Estimated Operating Result:** `Gross Profit − Operating Expenses`

---

## 8. Practical End-to-End Examples

1. **Successful Dish Sale:** `Nei Masala Dosa` (`PP-215`, ₹150.00) sold on `2026-11-15` → `SalesOrder` (`Success`) + `SalesOrderItem` (`productId` → `PP-215`) → resolves `ProductMaterialCost` (`₹42.83` effective `2026-11-01`) → contributes ₹150.00 to `Total Sales` and ₹42.83 to material cost.
2. **Complimentary Dish:** `SalesOrder` (`Complimentary`) → excluded from `Total Sales`, `Net Sales`, and `Net Orders`; tracked separately as `Complimentary Value`. (Target rule: include its material cost in `Estimated Contribution`.)
3. **Cancelled Order:** `SalesOrder` (`Cancelled`) → excluded from realized sales and material cost; tracked separately as `Cancelled Invoice Value`.
4. **Monthly Purchase & Consumption:** Entered once per accounting month on `/dashboard/purchases-consumption` → `Total Purchases` and `Total Consumption` appear in Tier 1 KPIs; `Total Consumption` feeds `/dashboard/pl` Gross Profit.
5. **Wastage & Breakage:** Recorded in quantities by operators/managers → shown on `/dashboard/wastage` and `/dashboard/breakage`, and excluded from `Estimated Contribution` and P&L monetary deductions.

---

## 9. Automation vs. Manual Processes

- **Automated:** Petpooja order sync (`daily-sync.ts`), order item resolution (`PetpoojaResolver`), effective-dated cost lookup (`resolveApplicableDishCost`).
- **Manual:** Dish material cost updates, monthly purchases, monthly consumption, operating expenses, kitchen preparation, wastage, and breakage entries.

---

## 10. Implementation Status Matrix

| Module | Status | Notes |
|---|---|---|
| **Petpooja Sales Ingestion** | **Complete and verified** | `91,607` orders, `319,498` items in PostgreSQL |
| **Analytics Tier 1 & Tier 2** | **Complete and verified** | 10 KPIs + Sales Performance Trend + Category-wise Sales |
| **P&L & Purchases/Consumption** | **Complete and verified** | PostgreSQL-backed monthly P&L |
| **Menu & Dish Costing** | **Implemented, partially verified** | Search, sort, missing-cost-first order; `8` Day Specials need `DAY_SPECIAL` classification |
| **Profitability & Estimated Contribution** | **Partially implemented** | `summary.ts` still deducts `OperatingExpenseEntry` and excludes `Complimentary` material cost |
| **Wastage, Preparation, Breakage** | **Partially implemented** | `DATA_SOURCE` defaults to `mock` in legacy `summary.ts` readers; `PreparationItem` has no FK to `Product` |
| **Manpower & Attendance** | **Uses mock/sample data** | Active UI reads `mock_data/*.json` (deferred) |
| **Inventory / Recipe Depletion** | **Deferred** | Not implemented in current phase |

---

## 11. Known Issues & Risks

1. `summary.ts` (`getOperationalContributionForRange`) deducts `OperatingExpenseEntry` and excludes `Complimentary` quantities from material cost.
2. `63` mapped dishes sold since `2026-11-01` and `32` unmapped item names (`54` rows) lack material costs.
3. `8` non-`Ds-` Day Special products (`PP-312`, `PP-576`, `PP-522`, `PP-571`, `PP-570`, `PP-521`, `PP-572`, `PP-324`) are still `menuType = NORMAL`.
4. `DISH-509169` (`Nei Masala Dosa`, Breakfast) duplicates `PP-215` (Dosa) and holds `petpoojaItemId: "215"`.

---

## 12. Prioritised Pending Work

1. **Menu Cleanup:** Remove `DISH-509169`, deactivate `PP-314` and `PP-322`, reclassify the `8` Day Specials, and insert the `11` fixed + `10` derived dish costs.
2. **Estimated Contribution Alignment:** Update `getOperationalContributionForRange()` to `Net Sales − Variable Material Cost` (including `Complimentary`, excluding `OperatingExpenseEntry`).
3. **Tier 3–5 Analytics:** Implement remaining Analytics tiers after Tier 1–2 sign-off.

---

## 13. Glossary

- **Total Sales:** Successful orders, GST-inclusive (`SalesOrder.totalAmount`).
- **Net Sales:** Successful orders, GST-exclusive (`SalesOrder.coreTotal`).
- **APC:** Average Per Cover (`Total Sales ÷ Total Recorded Pax`).
- **Estimated Contribution:** `Net Sales − Variable Material Cost` (not Net Profit).
- **Effective Date (`effectiveFrom`):** The date from which a dish's material cost applies.
