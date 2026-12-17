import test from "node:test";
import assert from "node:assert/strict";
import { createConcurrencyLimiter } from "../src/lib/analytics/query-scheduler";
import {
  buildAnalyticsCacheKey,
  clearAnalyticsCacheForTests,
  getOrSetAnalyticsCache,
} from "../src/lib/cache/analytics-cache";

test("createConcurrencyLimiter enforces maxConcurrent=2", async () => {
  const limit = createConcurrencyLimiter(2);
  let active = 0;
  let maxObserved = 0;

  const task = () =>
    limit(async () => {
      active++;
      maxObserved = Math.max(maxObserved, active);
      await new Promise((r) => setTimeout(r, 20));
      active--;
      return true;
    });

  await Promise.all([task(), task(), task(), task()]);
  assert.equal(maxObserved, 2);
});

test("createConcurrencyLimiter releases slot on error", async () => {
  const limit = createConcurrencyLimiter(1);
  await assert.rejects(
    limit(async () => {
      throw new Error("boom");
    }),
    /boom/
  );
  const res = await limit(async () => "recovered");
  assert.equal(res, "recovered");
});

test("cache hit does not consume scheduler slot", async () => {
  clearAnalyticsCacheForTests();
  const limit = createConcurrencyLimiter(1);
  let scheduledCalls = 0;
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-1",
    outletId: "out-1",
    from: "2026-11-01",
    to: "2026-11-30",
    extra: "tier1",
  });

  await getOrSetAnalyticsCache(key, () =>
    limit(async () => {
      scheduledCalls++;
      return { ok: 1 };
    })
  );
  const second = await getOrSetAnalyticsCache(key, () =>
    limit(async () => {
      scheduledCalls++;
      return { ok: 2 };
    })
  );

  assert.equal(scheduledCalls, 1);
  assert.deepEqual(second, { ok: 1 });
});
