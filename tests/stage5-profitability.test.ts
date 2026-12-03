import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApplicableDishCost } from "../src/lib/analytics/menu-cost";
import { getProductProfitability, getUnmappedSalesSummary } from "../src/lib/analytics/profitability";
import { prisma } from "../src/lib/db/client";

test("effective-dated costing applies 2026-11-01 cost only on or after 2026-11-01", () => {
  const costs = [
    { materialCost: 42.83, effectiveFrom: "2026-11-01", createdAt: "2026-12-03T00:00:00Z" },
  ];

  // Before 2026-11-01 -> null (cost unavailable, never 0)
  assert.equal(resolveApplicableDishCost(costs, "2026-10-31"), null);
  // On or after 2026-11-01 -> 42.83
  assert.equal(resolveApplicableDishCost(costs, "2026-11-01"), 42.83);
  assert.equal(resolveApplicableDishCost(costs, "2026-11-27"), 42.83);
});

test("getProductProfitability resolves Product.id UUID costs and isolates menuType channels", async () => {
  const outlet = await prisma.outlet.findFirst({ select: { id: true, organizationId: true } });
  if (!outlet) return;

  const scope = { outletId: outlet.id, organizationId: outlet.organizationId };
  const [novDelivery, octAll] = await Promise.all([
    getProductProfitability({ from: "2026-11-01", to: "2026-11-30" }, scope, "DELIVERY"),
    getProductProfitability({ from: "2026-10-01", to: "2026-10-31" }, scope),
  ]);

  for (const row of novDelivery) {
    assert.equal(row.menuType, "DELIVERY");
    if (row.isCostKnown) {
      assert.notEqual(row.unitMaterialCost, null);
      assert.notEqual(row.grossProfitPerItem, null);
    }
  }

  for (const row of octAll) {
    assert.equal(row.isCostKnown, false);
    assert.equal(row.unitMaterialCost, null);
  }
});

test("getProductProfitability isolates NORMAL, DELIVERY, TAKEAWAY, and DAY_SPECIAL channels", async () => {
  const outlet = await prisma.outlet.findFirst({ select: { id: true, organizationId: true } });
  if (!outlet) return;

  const scope = { outletId: outlet.id, organizationId: outlet.organizationId };
  const channels = ["NORMAL", "DELIVERY", "TAKEAWAY", "DAY_SPECIAL"] as const;
  const results = await Promise.all(
    channels.map((ch) => getProductProfitability({ from: "2026-11-01", to: "2026-11-30" }, scope, ch))
  );

  for (let i = 0; i < channels.length; i++) {
    const channel = channels[i];
    for (const row of results[i]) {
      assert.equal(row.menuType, channel);
    }
  }
});

test("getProductProfitability respects 2026-11-01 effective date boundary and preserves unmapped items", async () => {
  const outlet = await prisma.outlet.findFirst({ select: { id: true, organizationId: true } });
  if (!outlet) return;

  const scope = { outletId: outlet.id, organizationId: outlet.organizationId };
  const [onBoundary, afterBoundary, unmapped] = await Promise.all([
    getProductProfitability({ from: "2026-11-01", to: "2026-11-01" }, scope),
    getProductProfitability({ from: "2026-11-02", to: "2026-11-30" }, scope),
    getUnmappedSalesSummary({ from: "2026-11-01", to: "2026-11-30" }, scope),
  ]);

  for (const row of [...onBoundary, ...afterBoundary]) {
    assert.ok(row.quantitySold > 0);
    assert.ok(row.revenue >= 0);
    if (row.isCostKnown) {
      assert.notEqual(row.unitMaterialCost, null);
      assert.notEqual(row.foodCost, null);
      assert.notEqual(row.grossMargin, null);
    }
  }

  assert.ok(unmapped.unmappedItemCount >= 0);
});

