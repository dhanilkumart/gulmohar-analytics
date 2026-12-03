# Historical Data Integrity Audit (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Read-only verification of PostgreSQL historical sales, product mappings, and effective-dated costing

---

## 1. Actual Database Counts (Verified 2026-12-03)

Queried directly against PostgreSQL via Prisma (`src/lib/db/client.ts`):

| Table / Metric | Actual Count | Reference Count | Status |
|---|---|---|---|
| `SalesOrder` | **91,607** | ~91,607 | **Complete** (exact match) |
| `SalesOrderItem` | **319,498** | ~319,498 | **Complete** (exact match) |
| Mapped `SalesOrderItem` (`productId IS NOT NULL`) | **293,729** | 293,729 | **Complete** (exact match) |
| Unmapped `SalesOrderItem` (`productId IS NULL`) | **25,769** | 25,769 | **Complete** (exact match) |
| `Product` | **701** | — | **Complete** |
| `ProductMaterialCost` | **608** | — | **Complete** |
| `OutletProductSetting` | **697** | — | **Complete** |

---

## 2. Integrity Verification

1. **Historical Sales Values Preserved**:
   - `SalesOrder` (91,607) and `SalesOrderItem` (319,498) counts match the Stage 3 post-mapping baseline with zero duplicate orders or items created.
   - `getSaleItemsInRange` (`src/lib/analytics/profitability.ts`) reads historical `SalesOrderItem.totalAmount` and `quantity`; `Product.defaultSellingPrice` is never used to recalculate historical revenue.
2. **Unmapped Historical Items Preserved**:
   - All **25,769** unmapped `SalesOrderItem` records remain with `productId = NULL` and are surfaced in `getUnmappedSalesSummary()` (`src/lib/analytics/profitability.ts:182`).
3. **Effective-Dated Costing (`2026-11-01`)**:
   - `resolveApplicableDishCost(costs, targetDate)` (`src/lib/analytics/menu-cost.ts:14-27`) returns `null` for any `targetDate` before `2026-11-01` (verified by unit test in `tests/stage5-profitability.test.ts`).
   - Note: While the costing logic in `menu-cost.ts` is verified, `getProductProfitability()` in `src/lib/analytics/profitability.ts` currently fails to load `ProductMaterialCost` rows because it passes `productCode` instead of `Product.id` (UUID) into `prisma.productMaterialCost.findMany`.

