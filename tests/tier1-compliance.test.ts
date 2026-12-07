import assert from "node:assert/strict";
import { test } from "node:test";
import { countInclusiveCalendarDays } from "../src/lib/analytics/analytics-kpis";
import { getEstimatedOperationalContribution } from "../src/lib/analytics/operational-contribution";
import { inr } from "../src/lib/format";

test("countInclusiveCalendarDays handles full months, partial months, single days, and invalid ranges", () => {
  assert.equal(countInclusiveCalendarDays({ from: "2026-11-01", to: "2026-11-30" }), 30);
  assert.equal(countInclusiveCalendarDays({ from: "2026-11-15", to: "2026-11-30" }), 16);
  assert.equal(countInclusiveCalendarDays({ from: "2026-11-01", to: "2026-11-01" }), 1);
  assert.equal(countInclusiveCalendarDays({ from: "2026-11-30", to: "2026-11-01" }), 0);
  assert.equal(countInclusiveCalendarDays({ from: "invalid", to: "2026-11-30" }), 0);
});

test("inr() formats Indian Rupee amounts with Indian grouping and 2 decimal places by default", () => {
  assert.equal(inr(5000), "₹5,000.00");
  assert.equal(inr(150000), "₹1,50,000.00");
  assert.equal(inr(12500000), "₹1,25,00,000.00");
  assert.equal(inr(null), "—");
});

test("Estimated Contribution excludes wastage and breakage monetary deductions", () => {
  const contribution = getEstimatedOperationalContribution({
    netSales: 100000,
    foodCost: 35000,
    wastageCost: 0,
    breakageCost: 0,
    operatingCosts: 25000,
    isWastageCostComplete: true,
    isBreakageCostComplete: true,
  });
  assert.equal(contribution, 40000);
});
