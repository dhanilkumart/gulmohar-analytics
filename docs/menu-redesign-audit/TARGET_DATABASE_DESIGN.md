# Target Database Design (Revised)

## 1. Recommended Schema: `Dish` + `Product` (Sellable Menu Item / Variant)
- **`Dish` (`dishes`):** Logical dish for grouping (`id`, `organizationId`, `categoryId`, `cleanName`, `isActive`).
- **`Product` (`products`) — Sellable Menu Item / Variant:**
  - Keeps all existing FKs (`SalesOrderItem`, `ProductMaterialCost`, `WastageRecord`, `OutletProductSetting`, `RecipeItem`).
  - Add: `dishId String? @db.Uuid`, `menuType String @default("NORMAL")` (`NORMAL` | `DELIVERY` | `TAKEAWAY` | `DAY_SPECIAL`), `petpoojaName String?`, `petpoojaShortCode String?`, `variationName String?` (`Regular`, `Cheesy`, `Dry`, `Gravy`), `petpoojaCategoryName String?`.
  - **Day Special rule:** `menuType = "DAY_SPECIAL"` on the `Product` row; `Dish.cleanName` strips `Ds-` without affecting other `NORMAL`/`DELIVERY`/`TAKEAWAY` products for the same `Dish`.
- **`ProductMaterialCost` (`product_material_costs`):**
  - Effective-dated `materialCost Decimal(10, 2)` per `Product` (sellable variant). Uncosted items have **no row** (resolved as `null`, never `0`).
- **`SalesOrderItem` (`sales_order_items`):**
  - Add `petpoojaItemId String? @map("petpooja_item_id")` and `petpoojaItemCode String? @map("petpooja_item_code")` for future exact-ID mapping.
