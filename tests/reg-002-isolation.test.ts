import test from "node:test";
import assert from "node:assert/strict";
import { resolveRestaurantContext, assertRestaurantRecord, type RestaurantContext } from "../src/lib/context/restaurant-context";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache, clearAnalyticsCacheForTests } from "../src/lib/cache/analytics-cache";
import type { AuthenticatedUser } from "../src/lib/auth/scope";

test("Scenario B/D: assertRestaurantRecord rejects records from another outlet", () => {
  const ctxA: RestaurantContext = {
    restaurantName: "Outlet A",
    organizationId: "org-a",
    outletId: "outlet-a",
    outletCode: "OUT-A",
    outlet: { id: "outlet-a", code: "OUT-A", name: "Outlet A", city: "City" },
  };

  assert.doesNotThrow(() => assertRestaurantRecord(ctxA, { outletId: "outlet-a" }));
  assert.throws(
    () => assertRestaurantRecord(ctxA, { outletId: "outlet-b" }),
    /FORBIDDEN: Record does not belong to the configured outlet/
  );
});

test("Scenario D: resolveRestaurantContext rejects inactive users before any DB lookup", async () => {
  const inactiveUser = {
    id: "u-1",
    fullName: "Inactive User",
    role: "admin",
    organizationId: "org-a",
    isActive: false,
  } as unknown as AuthenticatedUser;

  await assert.rejects(
    () => resolveRestaurantContext(inactiveUser),
    /FORBIDDEN: Active user required/
  );
});

test("Scenario A/B/E: analytics cache isolates Organization A vs B and Outlet A vs B", async () => {
  clearAnalyticsCacheForTests();

  const keyOrgA = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-a",
    outletId: "outlet-a",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  const keyOrgB = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-b",
    outletId: "outlet-a",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  const keyOutletB = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: "org-a",
    outletId: "outlet-b",
    from: "2026-11-01",
    to: "2026-11-30",
  });

  assert.notEqual(keyOrgA, keyOrgB);
  assert.notEqual(keyOrgA, keyOutletB);

  const [resA, resB, resOutletB] = await Promise.all([
    getOrSetAnalyticsCache(keyOrgA, async () => ({ org: "org-a", outlet: "outlet-a", netSales: 1000 })),
    getOrSetAnalyticsCache(keyOrgB, async () => ({ org: "org-b", outlet: "outlet-a", netSales: 2000 })),
    getOrSetAnalyticsCache(keyOutletB, async () => ({ org: "org-a", outlet: "outlet-b", netSales: 3000 })),
  ]);

  assert.equal(resA.netSales, 1000);
  assert.equal(resB.netSales, 2000);
  assert.equal(resOutletB.netSales, 3000);

  clearAnalyticsCacheForTests();
});


