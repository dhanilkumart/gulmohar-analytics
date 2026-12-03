import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApplicableDishCost } from "../src/lib/analytics/menu-cost";
import { calculatePlMetrics } from "../src/lib/analytics/pl";
import { calculateConsumptionPercentage } from "../src/lib/analytics/purchases-expenses";

test("effective-dated dish cost resolves historical cost and returns null when missing", () => {
  const costs = [
    { materialCost: 35, effectiveFrom: "2026-01-01", createdAt: "2026-01-01T00:00:00Z" },
    { materialCost: 40, effectiveFrom: "2026-03-01", createdAt: "2026-03-01T00:00:00Z" },
  ];
  assert.equal(resolveApplicableDishCost(costs, "2025-12-31"), null);
  assert.equal(resolveApplicableDishCost(costs, "2026-02-15"), 35);
  assert.equal(resolveApplicableDishCost(costs, "2026-03-01"), 40);
});

test("P&L metrics compute Gross Profit and Estimated Operating Result and return null on missing inputs", () => {
  assert.deepEqual(
    calculatePlMetrics({ netSales: 100000, actualConsumption: 35000, operatingExpenses: 40000 }),
    {
      netSales: 100000,
      actualConsumption: 35000,
      grossProfit: 65000,
      operatingExpenses: 40000,
      estimatedOperatingResult: 25000,
    }
  );

  assert.deepEqual(
    calculatePlMetrics({ netSales: 100000, actualConsumption: null, operatingExpenses: 40000 }),
    {
      netSales: 100000,
      actualConsumption: null,
      grossProfit: null,
      operatingExpenses: 40000,
      estimatedOperatingResult: null,
    }
  );
});

test("consumption percentage uses Net Sales (coreTotal) and handles zero/missing sales", () => {
  assert.equal(calculateConsumptionPercentage(30000, 100000), 30);
  assert.equal(calculateConsumptionPercentage(30000, 0), null);
  assert.equal(calculateConsumptionPercentage(30000, null), null);
});
