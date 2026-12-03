# Current Schema & Application Audit

**Source:** `prisma/schema.prisma` and local PostgreSQL `gulmohar_analytics`.

## 1. Current Record Counts
- `categories`: **26**
- `products`: **5**
- `product_material_costs`: **0**
- `outlet_product_settings`: **1**
- `sales_orders`: **91,607**
- `sales_order_items`: **319,498** (`0` mapped to `products`)

## 2. Existing Models & Dependencies
- **`Category`:** `id`, `organizationId`, `categoryCode`, `name`, `displayOrder`, `isActive`. Referenced by `Product.categoryId` (`onDelete: Restrict`).
- **`Product`:** `id`, `organizationId`, `categoryId`, `productCode`, `name`, `defaultSellingPrice`, `foodCost`, `unit`, `preparationType`, `notes`, `isActive`. Referenced by:
  - `RecipeItem.productId`
  - `OutletProductSetting.productId` (holds `petpoojaItemId` per outlet)
  - `SalesOrderItem.productId` (`onDelete: SetNull`)
  - `ProductMaterialCost.productId` (`onDelete: Cascade`)
  - `WastageRecord.productId`
- **`SalesOrderItem`:** Stores `itemName`, `quantity`, `unitPrice`, `totalAmount`, `itemTax`, `itemDiscount`, `specialNotes`, `itemTaxInfo`. **Does NOT currently store `petpoojaItemId` or `petpoojaItemCode`**, which limits historical backfill to `itemName` + `orderType` matching.

