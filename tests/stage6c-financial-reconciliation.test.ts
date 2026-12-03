import assert from "node:assert/strict";
import { test } from "node:test";
import { getSalesInRange, getNetSales } from "../src/lib/analytics/sales";
import { getMonthlyPlOverview } from "../src/lib/analytics/pl";
import { getOperationalContributionForRange } from "../src/lib/analytics/summary";
import { getOperatingCostsInRange } from "../src/lib/analytics/operating-costs";
import { getEstimatedOperationalContribution } from "../src/lib/analytics/operational-contribution";
import { prisma } from "../src/lib/db/client";

test("GST-exclusive Net Sales in getSalesInRange reconciles with P&L coreTotal", async () => {
  const sampleOrder = await prisma.salesOrder.findFirst({
    where: { status: "Success" },
    select: { outletId: true, outlet: { select: { organizationId: true } } },
  });
  if (!sampleOrder) return;

  const range = { from: "2026-11-01", to: "2026-11-30" };
  const scope = { outletId: sampleOrder.outletId, organizationId: sampleOrder.outlet.organizationId };

  const [sales, pl] = await Promise.all([
    getSalesInRange(range, scope),
    getMonthlyPlOverview(sampleOrder.outletId, "2026-11"),
  ]);

  const dashboardNetSales = getNetSales(sales);
  const plNetSales = pl.metrics.netSales;
  if (dashboardNetSales !== null && plNetSales !== null) {
    assert.ok(
      Math.abs(dashboardNetSales - plNetSales) < 0.01,
      `Expected dashboard Net Sales (${dashboardNetSales}) to match P&L coreTotal (${plNetSales})`
    );
  }
});

test("getOperationalContributionForRange keeps foodCost null before 2026-11-01 and scopes operating expenses", async () => {
  const sampleOrder = await prisma.salesOrder.findFirst({
    where: {
      status: "Success",
      orderDate: { gte: new Date("2026-10-01T00:00:00.000Z"), lte: new Date("2026-10-31T00:00:00.000Z") },
    },
    select: { outletId: true, outlet: { select: { organizationId: true } } },
  });
  if (!sampleOrder) return;

  const range = { from: "2026-10-01", to: "2026-10-31" };
  const scope = { outletId: sampleOrder.outletId, organizationId: sampleOrder.outlet.organizationId };

  const [summary, scopedCosts] = await Promise.all([
    getOperationalContributionForRange(range, scope),
    getOperatingCostsInRange(range, sampleOrder.outletId),
  ]);

  assert.equal(summary.foodCost, null);
  assert.equal(summary.contribution, null);
  assert.equal(summary.isComplete, false);

  const expectedOpCosts = scopedCosts.reduce((sum, c) => sum + c.amount, 0);
  assert.ok(Math.abs(summary.operatingCosts - expectedOpCosts) < 0.01);
});

test("getEstimatedOperationalContribution computes Net Sales - Food Cost - Wastage - Breakage - Operating Expenses", () => {
  const complete = getEstimatedOperationalContribution({
    netSales: 100000,
    foodCost: 35000,
    wastageCost: 2000,
    breakageCost: 500,
    operatingCosts: 25000,
    isWastageCostComplete: true,
    isBreakageCostComplete: true,
  });
  assert.equal(complete, 37500);

  const incomplete = getEstimatedOperationalContribution({
    netSales: 100000,
    foodCost: null,
    wastageCost: 2000,
    breakageCost: 500,
    operatingCosts: 25000,
    isWastageCostComplete: true,
    isBreakageCostComplete: true,
  });
  assert.equal(incomplete, null);
});
