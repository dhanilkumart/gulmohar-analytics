# Product Master Data Dictionary

**Audit Date:** 2026-12-06
**Scope:** Read-only inspection of `Product` and related models in `prisma/schema.prisma` and PostgreSQL.

---

## 1. Key Identifiers Summary

- **Primary Key:** `Product.id` (`Uuid`, auto-generated).
- **Meaningful Business Identifier:** `Product.productCode` (e.g., `PP-35`, `PP-4_[d]`, `PP-16-CHEESY`).
- **Selling Price:** `Product.defaultSellingPrice` (`Decimal`), with optional per-outlet `OutletProductSetting.priceOverride`.
- **Material Cost:** `ProductMaterialCost.materialCost` (`Decimal`), effective-dated via `effectiveFrom` (`Date`).
- **Petpooja Item ID:** `OutletProductSetting.petpoojaItemId` (`String?`, currently `null` on most imported rows).
- **Sales Linkage:** `SalesOrderItem.productId` (`Uuid?`) → `Product.id` (`Uuid`).

---

## 2. `Product` Model Fields

| Field | Meaning | Data Type | Example | Nullable? | Source |
|---|---|---|---|---|---|
| `id` | Internal database primary key | `String (Uuid)` | `0186c288-9fd9-482e-9480-51d27248e0b4` | No | Auto UUID |
| `organizationId` | Owning organization FK | `String (Uuid)` | `org-uuid` | No | `Organization` |
| `categoryId` | Menu category FK | `String (Uuid)` | `cat-uuid` | No | `Category` |
| `productCode` | Meaningful business/menu code | `String` | `PP-35` | No | Petpooja CSV / Admin |
| `name` | Dish display name | `String` | `Paneer Nirvana` | No | Petpooja CSV / Admin |
| `menuType` | Channel/special classification | `MenuType` | `NORMAL` | No | Classified on import |
| `variationName` | Portion/variant label | `String?` | `Cheesy` | Yes | Petpooja CSV |
| `defaultSellingPrice` | Base menu selling price | `Decimal` | `350` | No | Petpooja CSV / Admin |
| `foodCost` | Legacy unit food cost | `Decimal?` | `null` | Yes | Legacy / `recordDishCost` |
| `unit` | Selling unit | `String` | `portion` | No | Default / Admin |
| `preparationType` | `BATCH` or `FRESH_DAILY` | `PreparationType` | `BATCH` | No | Default / Admin |
| `isActive` | Active/inactive flag | `Boolean` | `true` | No | Admin / Import |

---

## 3. Related Models

- **`Category` (`categories`):** `Product.categoryId` → `Category.id` (`N:1`, required).
- **`ProductMaterialCost` (`product_material_costs`):** `ProductMaterialCost.productId` → `Product.id` (`N:1`, required). Stores `materialCost`, `effectiveFrom`, `createdAt`. Multiple historical records per product are supported; `resolveApplicableDishCost()` picks the latest `(effectiveFrom, createdAt)` where `effectiveFrom <= saleDate`.
- **`OutletProductSetting` (`outlet_product_settings`):** `OutletProductSetting.productId` → `Product.id` (`N:1`, required). Stores `petpoojaItemId`, `priceOverride`, `isAvailable` per `outletId`.
- **`SalesOrderItem` (`sales_order_items`):** `SalesOrderItem.productId` → `Product.id` (`N:1`, optional/nullable). When unmapped (`productId = NULL`), historical `itemName`, `quantity`, `unitPrice`, and `totalAmount` are preserved.

---

## 4. Five Real Database Examples

1. **NORMAL:** `Paneer Nirvana` (`PP-35`, ID `0186c288-9fd9-482e-9480-51d27248e0b4`, Price `₹350.00`, `1` cost record, `306` order items)
2. **DELIVERY:** `Waldorf Salad [D]` (`PP-4_[d]`, ID `01648c5c-7cb2-43fa-b5d0-005442d6ac3d`, Price `₹290.00`, `1` cost record, `69` order items)
3. **TAKEAWAY:** `Lime Tea [T]` (`PP-144_[T]`, ID `01596247-98cc-4394-8711-6fb03765e10e`, Price `₹25.00`, `1` cost record, `0` order items)
4. **DAY_SPECIAL:** `Ds-paneer Pasanda` (`PP-328`, ID `0f96af26-a569-4593-9eef-072ca39d9515`, Price `₹350.00`, `1` cost record, `4` order items)
5. **Variation:** `French Fries (Cheesy)` (`PP-16-CHEESY`, `variationName: Cheesy`, ID `033f8442-62a7-495e-88dc-c254c1d0a11c`, Price `₹185.00`, `1` cost record, `79` order items)
