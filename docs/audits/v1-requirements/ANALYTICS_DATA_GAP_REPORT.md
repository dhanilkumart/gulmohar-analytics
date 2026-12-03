# Analytics Data Gap Report

| Domain | Available Now (PostgreSQL) | Available After Normalization | Requires Manual Client Input | Requires Petpooja Confirmation |
|---|---|---|---|---|
| **Sales & Orders** | `SalesOrder` totals, tax, discount, status, `order_type`, `ordered_at`, `payment_type`, `no_of_persons`, `cancel_order_description` | — | — | Why `payment_type = "Other"` is 65% of orders; whether `order_from` ever includes Swiggy/Zomato |
| **Menu & Categories** | `984` distinct `item_name`s in `sales_order_items`, `3` categories, `4` products | Base dish grouping by stripping `[D]`/`[T]` suffixes | Complete Menu Master & Category mapping (for zero-selling dishes) | Whether Petpooja Menu API or export can supply categories |
| **Food Cost & Contribution** | `SalesOrder` & `SalesOrderItem` revenue | — | Dish-wise material-cost sheet (effective-dated) | — |
| **Purchases** | None | — | Monthly category-wise purchase amounts + category master | — |
| **Operating Expenses** | Mock fixtures only (`operating-costs.ts`) | — | Monthly expense entries (Salary, Electricity, Water, Laundry) | — |
| **Wastage** | `WastageRecord` table exists (`0` rows) | — | Kitchen manager daily/session wastage entries | — |
| **Crockery & Breakage** | `BreakageItem` & `BreakageRecord` exist (`0` rows) | — | Initial crockery master file + monthly stock/breakage | — |
| **Manpower (Future)** | `Department` (`6` rows), `Employee` (`0` rows) | — | Biometric/payroll export or manual entry | Whether Petpooja payroll/attendance API is available |

