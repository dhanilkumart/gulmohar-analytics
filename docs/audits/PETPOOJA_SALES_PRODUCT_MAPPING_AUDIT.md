# Petpooja Sales-to-Product Mapping Audit

**Audit Date:** 2026-12-06
**Scope:** Read-only audit of Petpooja menu-to-sales mapping (`2026-11-01` sales data)

---

## 1. Matching Logic (`src/lib/petpooja/resolver.ts`)

`PetpoojaResolver.resolveProductWithContext()` matches an incoming Petpooja `OrderItem` to `Product` in strict priority order:
1. **Outlet ID + Petpooja Item ID** (`OrderItem.itemid` ↔ `OutletProductSetting.petpoojaItemId`)
2. **Outlet ID + Petpooja Item Code** (`OrderItem.itemcode` ↔ `Product.productCode` + verified `menuType` channel)
3. **Outlet ID + Exact Dish Name** (`OrderItem.name` ↔ `Product.name` + verified `menuType` + `variationName`)

If zero or multiple candidates match, `SalesOrderItem.productId` is left `NULL` (no fuzzy matching, no price matching).

---

## 2. November 1, 2026 Database Coverage

- **Total `SalesOrderItem` rows (`2026-11-01`):** `1,305`
- **Mapped rows (`productId IS NOT NULL`):** `1,303` (**99.85%**) across `285` distinct `Product`s
- **Unmapped rows (`productId IS NULL`):** `2` (`2` distinct item names)
- **Selling price differences:** `8` rows
- **Missing applicable material costs:** `158` rows

---

## 3. Explicit Conclusions

1. **Does `OrderItem.itemcode` match CSV `Short_Code`?** Yes, conceptually; `Product.productCode` stores `PP-<Short_Code>` (with channel/variation suffixes).
2. **Is `Short_Code` stored in `Product.productCode`?** Yes (prefixed with `PP-`, e.g., `PP-217`, `PP-228_[T]`).
3. **Is Petpooja `itemid` stored?** `OutletProductSetting.petpoojaItemId` and `SalesOrderItem.petpoojaItemId` exist in the schema, though historical rows have `null` (`0` populated on `2026-11-01`).
4. **Does the resolver match API sales items to Products?** Yes, via `PetpoojaResolver.resolveProductWithContext()`.
5. **Are Nov 1 sales items linked to Products?** Yes (`1,303 / 1,305` = `99.85%`).
6. **Are there unmapped items?** Yes (`2` rows on `2026-11-01`).
7. **Are there duplicate/ambiguous mappings?** `0` ambiguous mappings on `2026-11-01` (ambiguous items are left `NULL`).
8. **Can mapped items retrieve historical material costs?** Yes, via `SalesOrderItem.productId` → `Product.id` → `ProductMaterialCost.productId` (`158` rows on `2026-11-01` lack a `ProductMaterialCost` record).
9. **Overall status:** **Partially Working** (99.85% of Nov 1 items are linked; `petpoojaItemId` is not yet populated on historical/imported settings).
