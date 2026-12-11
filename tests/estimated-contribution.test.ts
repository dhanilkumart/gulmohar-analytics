import assert from "node:assert/strict";
import { getEstimatedOperationalContribution } from "@/lib/analytics/operational-contribution";

// 1. Net Sales - Total Material Cost (operatingCosts, wastageCost, breakageCost not deducted)
const result = getEstimatedOperationalContribution({
  netSales: 10000,
  foodCost: 3500, // Success + Complimentary + Cancelled material cost
  wastageCost: 500,
  breakageCost: 200,
  operatingCosts: 1500,
});
assert.equal(result, 6500);

// 2. Missing foodCost -> null (never silently coerced to 0)
const missingFood = getEstimatedOperationalContribution({
  netSales: 10000,
  foodCost: null,
  wastageCost: 0,
  breakageCost: 0,
  operatingCosts: 1500,
});
assert.equal(missingFood, null);

// 3. Missing netSales -> null
const missingSales = getEstimatedOperationalContribution({
  netSales: null,
  foodCost: 3500,
  wastageCost: 0,
  breakageCost: 0,
  operatingCosts: 0,
});
assert.equal(missingSales, null);

console.log("✅ All Estimated Contribution tests passed.");

