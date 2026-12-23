# CACHE-002 — Petpooja Ingestion-to-Dashboard Cache Freshness Audit

**Date:** 2026-12-23  
**Task ID:** `CACHE-002`  
**Branch / Commit:** `performance` / `a2aad9f`  

---

## 1. Initial Problem & Root Cause
- `petpooja-sync` (`scripts/petpooja-daily-sync.ts`) runs as a separate systemd/Docker process (`23:00 Asia/Kolkata` daily or manual backfill) and writes directly to PostgreSQL.
- The Next.js web application uses a process-local in-memory `Map` (`src/lib/cache/analytics-cache.ts`), so `petpooja-sync` cannot call `invalidateAnalyticsCache()` in the web process.

## 2. Existing Cache Timing Semantics (`src/lib/cache/analytics-cache.ts:8-9`)
- **Fresh TTL (`STALE_TIME_MS`):** `5 * 60 * 1000` (5 minutes). Requests within 5 minutes receive the cached value without hitting PostgreSQL.
- **Stale-While-Revalidate (`GC_TIME_MS`):** `30 * 60 * 1000` (30 minutes). Between 5 and 30 minutes, the **first** request receives the stale value immediately and triggers a deduplicated background refresh; subsequent requests after the refresh completes receive the fresh data.
- **Expiry:** At `>= 30` minutes, the entry is deleted and refetched synchronously.

## 3. Selected Solution & Rationale
- **Retain the existing 5-minute `STALE_TIME_MS` / 30-minute `GC_TIME_MS` SWR strategy without adding Redis, pub/sub, schema changes, or VPS worker changes.**
- Because `petpooja-sync` is a once-daily 23:00 IST batch job, a 5-minute freshness window (plus one SWR background refresh) is an acceptable, bounded freshness guarantee with zero infrastructure overhead and zero impact on normal web-app cache performance or tenant/outlet isolation.

## 4. Verification & Limitations
- `npx tsx --conditions=react-server --test tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts tests/sales-optimization.test.ts tests/route-authorization.test.ts`: **17/17 passed**.
- **Limitation:** Unit tests verify in-memory cache/SWR/deduplication/isolation; live cross-process VPS worker-to-web timing was not executed locally.
