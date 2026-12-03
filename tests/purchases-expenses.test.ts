import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateConsumptionPercentage, monthKeyToRange } from "../src/lib/analytics/purchases-expenses";

test("calculateConsumptionPercentage uses (Total Consumption / Total Sales) * 100 and handles missing/zero sales", () => {
  assert.equal(calculateConsumptionPercentage(25000, 100000), 25);
  assert.equal(calculateConsumptionPercentage(33333, 100000), 33.33);
  assert.equal(calculateConsumptionPercentage(10000, 0), null);
  assert.equal(calculateConsumptionPercentage(10000, null), null);
  assert.equal(calculateConsumptionPercentage(10000, undefined), null);
});

test("monthKeyToRange parses YYYY-MM into UTC month boundaries", () => {
  const { start, endExclusive } = monthKeyToRange("2026-11");
  assert.equal(start.toISOString(), "2026-11-01T00:00:00.000Z");
  assert.equal(endExclusive.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.throws(() => monthKeyToRange("2026-13-01"), /YYYY-MM/);
});

