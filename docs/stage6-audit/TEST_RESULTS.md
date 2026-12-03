# Automated Test & Verification Results (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Actual command outputs observed during Stage 6 read-only audit

---

## 1. Build, Schema & Typecheck Results

| Check | Command | Exit Code | Result |
|---|---|---|---|
| **Prisma Schema** | `npx prisma validate` | `0` | **Pass** — `prisma/schema.prisma` is valid |
| **TypeScript** | `npx tsc --noEmit` | `0` | **Pass** — zero type errors |
| **Production Build** | `npm run build` | `0` | **Pass** — Next.js 16.3.4 (Turbopack), 47/47 static pages generated |

---

## 2. Full Test Suite Run (`node --import tsx --test tests/*.test.ts`)

- **Command:** `node --import tsx --test tests/*.test.ts`
- **Exit Code:** `1`
- **Summary:** **45 tests run — 39 passed, 6 failed** (0 skipped)

### Passing Suites / Cases (39)
- `tests/manpower.test.ts` — **Pass**
- `tests/menu-cost.test.ts` — **Pass** (2/2)
- `tests/petpooja-daily-sync.test.ts` — **Pass** (all cases)
- `tests/petpooja-enrichment-db.test.ts` — **Pass**
- `tests/petpooja-enrichment.test.ts` — **Pass**
- `tests/petpooja-get-orders-client.test.ts` — **Pass** (10/10)
- `tests/petpooja-normalizer.test.ts` — **Pass**
- `tests/petpooja-resolver-channel.test.ts` — **Pass**
- `tests/purchases-expenses.test.ts` — **Pass**
- `tests/seed-prod.test.ts` — **Pass** (8/8)
- `tests/stage4-profitability-pl.test.ts` — **Pass** (3/3)
- `tests/stage5-profitability.test.ts` — **Pass** (1/1)
- `tests/verify-manager-account.test.ts` — **Pass**
- `tests/verify-manager-role.test.ts` — **Pass**
- `tests/verify-user-management.test.ts` — **Pass**

### Failing Test Files (6)
1. `tests/orders.test.ts` — Fails with `Error: This module cannot be imported from a Client Component module` (`server-only` imported by `src/lib/data/orders.ts` when run under `node --import tsx`).
2. `tests/petpooja-ingestion.test.ts` — Failed (`Unmapped count is 0` assertion).
3. `tests/petpooja-resolver.test.ts` — Failed.
4. `tests/petpooja-sync.test.ts` — Failed.
5. `tests/restaurant-context.test.ts` — Failed.
6. `tests/sales-data-source.test.ts` — Failed.

