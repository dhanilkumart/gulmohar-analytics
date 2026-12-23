import test from "node:test";
import assert from "node:assert/strict";
import { resolveApplicableDishCost, type DishCostEntry } from "../src/lib/analytics/menu-cost";

test("resolveApplicableDishCost respects effectiveFrom <= targetDate and createdAt tie-breaking", () => {
  const costs: DishCostEntry[] = [
    { materialCost: 40, effectiveFrom: "2026-10-01", createdAt: "2026-10-01T08:00:00Z" },
    { materialCost: 50, effectiveFrom: "2026-11-01", createdAt: "2026-11-01T08:00:00Z" },
    { materialCost: 55, effectiveFrom: "2026-11-01", createdAt: "2026-11-01T10:00:00Z" },
    { materialCost: 60, effectiveFrom: "2026-12-01", createdAt: "2026-12-01T08:00:00Z" },
  ];

  // Before any effectiveFrom
  assert.equal(resolveApplicableDishCost(costs, "2026-09-30"), null);
  // Effective before transaction date
  assert.equal(resolveApplicableDishCost(costs, "2026-10-15"), 40);
  // Effective exactly on transaction date with same-day createdAt tie-break
  assert.equal(resolveApplicableDishCost(costs, "2026-11-01"), 55);
  // Future effectiveFrom (2026-12-01) must not apply to 2026-11-30
  assert.equal(resolveApplicableDishCost(costs, "2026-11-30"), 55);
  // Empty cost list
  assert.equal(resolveApplicableDishCost([], "2026-11-15"), null);
});
