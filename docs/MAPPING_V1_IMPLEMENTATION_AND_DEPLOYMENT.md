# Mapping V1 — Implementation & Deployment Record

## 1. Scope and Approved Requirements
- Single-outlet (`KOZ-001`) Petpooja product mapping, material costing, historical sales-item reprocessing, and issue monitoring at `/dashboard/mapping`.
- Groups sales items by `(outletId, petpoojaItemCode, itemName)` without merging Regular and Day Special (`Ds-`) items.

## 2. Architecture and Data Flow
- `GET /api/dashboard/mapping` queries `sales_order_items` joined with `sales_orders`, `products`, `outlet_product_settings`, and `product_material_costs`, computing summary counts (`total`, `unmapped`, `costMissing`, `complete`) and issue classifications.
- `POST /api/dashboard/mapping` supports `link_existing`, `create_new`, and `reprocess`, saving `OutletProductSetting` + optional `ProductMaterialCost` + `ActivityLog` (`module: "MAPPING"`) atomically, then running `reprocessHistoricalSalesItems()`.

## 3. Files Created
- `src/lib/mapping/reprocess-sales-items.ts`
- `src/app/api/dashboard/mapping/route.ts`
- `src/app/dashboard/mapping/page.tsx`
- `src/components/dashboard/mapping-dashboard.tsx`
- `src/components/dashboard/mapping-dialog.tsx`
- `tests/mapping-v1.test.ts`
- `docs/MAPPING_V1_IMPLEMENTATION_AND_DEPLOYMENT.md`
- `docs/MAPPING_V1_CHANGELOG.md`

## 4. Files Modified
- `src/lib/petpooja/resolver.ts` (`resolveProductWithContext` Priority 1 + Priority 2)
- `src/lib/audit/activity-log.ts` (added `"MAPPING"` to `ActivityModule` and `OPERATION_MANAGER_MODULES`)
- `src/lib/auth/permissions.ts` (added `/dashboard/mapping` for `operation_manager`)
- `src/components/layout/nav-items.ts` (added `Mapping` sidebar link)
- `src/components/layout/dashboard-route-meta.ts` (added `/dashboard/mapping` metadata)

## 5. Files Deleted
- None.

## 6. Database / Schema Changes
- **Not required:** Existing `products`, `outlet_product_settings`, `product_material_costs`, `sales_order_items`, and `activity_logs` tables already support all Mapping V1 operations.

## 7. Prisma Migrations Created
- **Not required:** No schema changes.

## 8. Environment Variables Added, Removed, or Changed
- **Not required:** Uses existing `DATABASE_URL` and session configuration.

## 9. Configuration Changes
- **Not required.**

## 10. Dependencies Added or Removed
- **Not required.**

## 11. API Endpoints and Permissions
- `GET /api/dashboard/mapping` — `ADMIN`, `OPERATION_MANAGER` (`canManageMasterData`)
- `POST /api/dashboard/mapping` — `ADMIN`, `OPERATION_MANAGER` (`canManageMasterData`)

## 12. Audit Logging Changes
- Added `"MAPPING"` to `ActivityModule` in `src/lib/audit/activity-log.ts`; all link, create, cost, and reprocess actions call `recordActivity()`.

## 13. Local Setup Requirements and Commands
- `npx tsx --test tests/mapping-v1.test.ts`
- `npx tsc --noEmit`
- `npm run build`

## 14. Tests and Verification Results
- Recorded in `docs/MAPPING_V1_CHANGELOG.md`.

## 15. Known Limitations and Unresolved Issues
- No bulk mapping in V1 (by design).

## 16. Remaining Implementation Tasks
- None for V1 scope.

## 17. Deployment Prerequisites
- **Required:** Deploy updated application code (`npm run build`).
- **Not required:** No new Prisma migrations, environment variables, or packages.

## 18. Future VPS Configuration Changes
- **Not required.**

## 19. Database Migration and Backfill Steps
- **Not required** for schema; historical unmapped `sales_order_items` can be reprocessed directly from `/dashboard/mapping`.

## 20. Rollback Considerations
- Revert the Mapping V1 commit; no database schema rollback is needed.
