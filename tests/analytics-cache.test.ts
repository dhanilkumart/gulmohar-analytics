import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAnalyticsCacheKey,
  clearAnalyticsCacheForTests,
  GC_TIME_MS,
  getOrSetAnalyticsCache,
  invalidateAnalyticsCache,
  STALE_TIME_MS,
} from "../src/lib/cache/analytics-cache";

test("fresh cache hit returns cached value without invoking fetcher", async () => {
  clearAnalyticsCacheForTests();
  let calls = 0;
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-1",
    outletId: "out-1",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  const first = await getOrSetAnalyticsCache(key, async () => {
    calls++;
    return { total: 100 };
  });
  const second = await getOrSetAnalyticsCache(key, async () => {
    calls++;
    return { total: 200 };
  });
  assert.equal(calls, 1);
  assert.deepEqual(first, { total: 100 });
  assert.deepEqual(second, { total: 100 });
});

test("stale cache hit returns stale data and refreshes in background", async () => {
  clearAnalyticsCacheForTests();
  let calls = 0;
  const key = buildAnalyticsCacheKey({
    domain: "sales",
    organizationId: "org-1",
    outletId: "out-1",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  await getOrSetAnalyticsCache(key, async () => {
    calls++;
    return { total: 100 };
  });

  const staleTime = Date.now() + STALE_TIME_MS + 1000;
  const staleRes = await getOrSetAnalyticsCache(
    key,
    async () => {
      calls++;
      return { total: 250 };
    },
    { now: staleTime }
  );
  assert.deepEqual(staleRes, { total: 100 });

  await new Promise((r) => setTimeout(r, 20));
  const refreshed = await getOrSetAnalyticsCache(key, async () => {
    calls++;
    return { total: 999 };
  });
  assert.equal(calls, 2);
  assert.deepEqual(refreshed, { total: 250 });
});

test("expired cache entry is deleted and refetched synchronously", async () => {
  clearAnalyticsCacheForTests();
  let calls = 0;
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-1",
    from: "2026-12-01",
    to: "2026-12-13",
  });
  await getOrSetAnalyticsCache(key, async () => {
    calls++;
    return { v: 1 };
  });
  const expiredNow = Date.now() + GC_TIME_MS + 1000;
  const res = await getOrSetAnalyticsCache(
    key,
    async () => {
      calls++;
      return { v: 2 };
    },
    { now: expiredNow }
  );
  assert.equal(calls, 2);
  assert.deepEqual(res, { v: 2 });
});

test("concurrent requests for same key deduplicate to one fetcher call", async () => {
  clearAnalyticsCacheForTests();
  let calls = 0;
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-1",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  const [a, b] = await Promise.all([
    getOrSetAnalyticsCache(key, async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true };
    }),
    getOrSetAnalyticsCache(key, async () => {
      calls++;
      return { ok: false };
    }),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(a, { ok: true });
  assert.deepEqual(b, { ok: true });
});

test("targeted invalidation and org/outlet isolation", async () => {
  clearAnalyticsCacheForTests();
  const k1 = buildAnalyticsCacheKey({ domain: "analytics", organizationId: "org-1", outletId: "o1", from: "2026-11-01", to: "2026-11-30" });
  const k2 = buildAnalyticsCacheKey({ domain: "analytics", organizationId: "org-2", outletId: "o2", from: "2026-11-01", to: "2026-11-30" });
  await getOrSetAnalyticsCache(k1, async () => 1);
  await getOrSetAnalyticsCache(k2, async () => 2);

  invalidateAnalyticsCache("org-1", "analytics");
  let c1 = 0;
  let c2 = 0;
  await getOrSetAnalyticsCache(k1, async () => { c1++; return 10; });
  await getOrSetAnalyticsCache(k2, async () => { c2++; return 20; });
  assert.equal(c1, 1);
  assert.equal(c2, 0);
});

test("failed background refresh preserves stale data without unhandled rejection", async () => {
  clearAnalyticsCacheForTests();
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-1",
    outletId: "out-1",
    from: "2026-11-01",
    to: "2026-11-30",
    extra: "tier1",
  });
  await getOrSetAnalyticsCache(key, async () => ({ total: 100 }));

  const staleNow = Date.now() + STALE_TIME_MS + 1000;
  const staleRes = await getOrSetAnalyticsCache(
    key,
    async () => {
      throw new Error("simulated DB failure");
    },
    { now: staleNow }
  );
  assert.deepEqual(staleRes, { total: 100 });

  await new Promise((r) => setTimeout(r, 20));
  const afterFailure = await getOrSetAnalyticsCache(key, async () => ({ total: 999 }));
  assert.deepEqual(afterFailure, { total: 100 });
});
