# Version 1 Module Feasibility

| Module | Feasibility Status | What Exists | What Needs to Be Added |
|---|---|---|---|
| **A. Management Dashboard** | **Partial (Sales ready; Cost/Result pending)** | `SalesOrder` totals, AOV, APC (`no_of_persons > 0`), cancelled & complimentary totals | Dish material-cost consumption, monthly purchases, monthly operating expenses |
| **B. Sales & Order Analytics** | **Ready Now** | Daily/monthly/yearly sales, status separation, `order_type`, `payment_type`, tax, discount, pax, `cancel_order_description` | UI/query wiring for new enrichment fields (`payment_type`, `no_of_persons`, `cancel_order_description`) |
| **C. Menu & Category Analytics** | **Partial** | `sales_order_items` (`item_name`, `quantity`, `total_amount`), `order_type` | `[D]`/`[T]` suffix normalization; complete `Product` + `Category` master for zero-selling & category rollups |
| **D. Food Cost & Contribution** | **Requires Client Sheet + Schema** | `SalesOrderItem` quantities & revenue; `OutletProductSetting` | Effective-dated `ProductMaterialCost` table + client dish-wise cost sheet |
| **E. Purchase Management** | **Requires Schema + UI** | None | `PurchaseCategory` master + `MonthlyPurchaseEntry` (with future line-item expansion) |
| **F. Operating Expenses** | **Requires Schema + UI** | Mock `operating-costs.ts` only | `ExpenseCategory` master + `MonthlyExpenseEntry` (separate from purchases) |
| **G. Wastage Management** | **Nearly Ready** | `WastageRecord` (date, session, product, qty, reason, user) + `OPERATOR`/`MANAGER` RBAC | Dish-level material cost lookup for wastage value; ensure Kitchen Manager role access |
| **H. Crockery & Breakage** | **Partial** | `BreakageItem`, `BreakageReason`, `BreakageRecord` | Monthly stock fields (`opening`, `purchased`, `issued`, `closing`, `minStock`, `auditCompleted`) + client master import |
| **I. Manpower (Future Phase)** | **Deferred** | `Department` (`6` rows), `Employee` (`0` rows), mock `attendance.ts` | Petpooja payroll/biometric integration or manual attendance import |
| **Management Attention** | **Ready to Extend** | `ManagementAttention` & `ItemsNeedingAttention` UI | Rule-based alert evaluators for missing monthly entries, low stock, zero-selling, high wastage/cancellations |

