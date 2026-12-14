# Mapping V1 Changelog

## 2026-12-14 — Initial Mapping V1 Implementation
- **Resolver:** Fixed `resolveProductWithContext()` in `src/lib/petpooja/resolver.ts` to check `outletItemSettingsMap` (Priority 1) before unique `petpoojaShortCode` fallback (Priority 2).
- **Backend:** Added `src/lib/mapping/reprocess-sales-items.ts` and `src/app/api/dashboard/mapping/route.ts` (`GET`, `POST` link/create/reprocess) with `recordActivity("MAPPING", ...)`.
- **UI & Navigation:** Added `/dashboard/mapping`, `MappingDashboard`, `MappingDialog`, sidebar link, route metadata, and `OPERATION_MANAGER` route permission.
- **Tests:** Added `tests/mapping-v1.test.ts`.
