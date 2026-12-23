# REG-002 — Organization and Outlet Data Isolation Test Report

**Date:** 2026-12-23  
**Task ID:** `REG-002` (Phase 2)  
**Branch / Commit:** `performance` / `a2aad9f`  

---

## 1. Scenarios Covered (`tests/reg-002-isolation.test.ts`)
- **Scenario A/B/E (Organization, Outlet & Cache Isolation):** `analytics cache isolates Organization A vs B and Outlet A vs B` verifies `buildAnalyticsCacheKey` and `getOrSetAnalyticsCache` isolate `(organizationId, outletId, from, to)` across Organization A/B and Outlet A/B.
- **Scenario B/D (Outlet Record Guard):** `assertRestaurantRecord rejects records from another outlet` verifies `assertRestaurantRecord` throws `FORBIDDEN: Record does not belong to the configured outlet` for cross-outlet records.
- **Scenario D (Inactive User Guard):** `resolveRestaurantContext rejects inactive users before any DB lookup` verifies `resolveRestaurantContext` throws `FORBIDDEN: Active user required`.

## 2. Verification & Limitations
- `npx tsx --conditions=react-server --test tests/reg-002-isolation.test.ts tests/reg-001-calculations.test.ts tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **21/21 passed**.
- `npx tsc --noEmit`: **passed** (exit code 0).
- **Limitations:** Multi-organization/multi-outlet live PostgreSQL integration tests (with synthetic DB rows for Org B / Outlet B) were not executed; unit tests verify server-side context guards and cache-key isolation.
- **Prisma `Proxy` Mocking Limitation:** `node:test`'s `mock.method` cannot stub Prisma model delegates (`prisma.outlet.findUnique`, `prisma.salesOrder.groupBy`, `prisma.salesOrderItem.aggregate`) because Prisma delegates are `Proxy` objects (`ERR_INVALID_ARG_VALUE: Received undefined`). Those paths remain verified by code inspection.

---

## 3. Final Closure (`REG-002` — DONE WITH DOCUMENTED TEST LIMITATIONS)
- **Verified Areas (`21/21` combined tests + `npx tsc --noEmit` passed):** cross-outlet record guard (`assertRestaurantRecord`), inactive-user guard (`resolveRestaurantContext`), and organization/outlet cache isolation (`buildAnalyticsCacheKey` + `getOrSetAnalyticsCache`).
- **Execution History:** Initial `mock.method` attempt failed due to Prisma `Proxy` delegates (`ERR_INVALID_ARG_VALUE: Received undefined`); subsequent corrected execution passed (`21/21`).
- **Phase 1 Audit:** Server-side organization/outlet scoping confirmed; no confirmed exposure identified.
- **Explicit Limitation:** Database integration isolation across multiple organizations/outlets remains unverified by automated tests.
