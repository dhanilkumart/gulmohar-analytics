import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aggregateWastageAnalytics,
  isValidWastageSession,
  toDisplayWastageQuantity,
} from "../src/lib/analytics/wastage-register";
import { formatDisplayDate } from "../src/lib/utils/date";

describe("Wastage Register & Analytics", () => {
  it("validates supported sessions", () => {
    assert.equal(isValidWastageSession("Breakfast"), true);
    assert.equal(isValidWastageSession("Lunch"), true);
    assert.equal(isValidWastageSession("Dinner"), true);
    assert.equal(isValidWastageSession("Brunch"), false);
    assert.equal(isValidWastageSession(null), false);
  });

  it("converts grams to Kg and normalizes No.s to Nos", () => {
    assert.deepEqual(toDisplayWastageQuantity(1500, "grams"), { quantity: 1.5, unit: "Kg" });
    assert.deepEqual(toDisplayWastageQuantity(12, "No.s"), { quantity: 12, unit: "Nos" });
    assert.deepEqual(toDisplayWastageQuantity(5, "grams/No.s"), { quantity: 5, unit: "grams/No.s" });
  });

  it("aggregates weight and count items separately without mixing units", () => {
    const result = aggregateWastageAnalytics([
      { itemId: "1", itemName: "Breakfast Sambar", rawUnit: "grams", wastedQuantity: 1200 },
      { itemId: "1", itemName: "Breakfast Sambar", rawUnit: "grams", wastedQuantity: 800 },
      { itemId: "2", itemName: "Idly", rawUnit: "No.s", wastedQuantity: 10 },
      { itemId: "3", itemName: "Others", rawUnit: "grams/No.s", wastedQuantity: 3 },
    ]);

    assert.deepEqual(result.weightItems, [{ name: "Breakfast Sambar", value: 2, unit: "Kg" }]);
    assert.equal(result.totalWeightKg, 2);
    assert.deepEqual(result.countItems, [{ name: "Idly", value: 10, unit: "Nos" }]);
    assert.equal(result.totalCountNos, 10);
    assert.equal(result.consolidated.length, 3);
  });

  it("aggregates Others entries separately by selected unit (grams vs No.s)", () => {
    const result = aggregateWastageAnalytics([
      { itemId: "others", itemName: "Others", rawUnit: "grams", wastedQuantity: 500 },
      { itemId: "others", itemName: "Others", rawUnit: "No.s", wastedQuantity: 4 },
    ]);

    assert.deepEqual(result.weightItems, [{ name: "Others", value: 0.5, unit: "Kg" }]);
    assert.equal(result.totalWeightKg, 0.5);
    assert.deepEqual(result.countItems, [{ name: "Others", value: 4, unit: "Nos" }]);
    assert.equal(result.totalCountNos, 4);
    assert.equal(result.consolidated.length, 2);
  });

  it("formats display dates as DD-MMM-YYYY without timezone shifts", () => {
    assert.equal(formatDisplayDate("2026-12-10"), "10-Dec-2026");
    assert.equal(formatDisplayDate("2026-01-05"), "05-Jan-2026");
    assert.equal(formatDisplayDate("2026-11-01"), "01-Nov-2026");
    assert.equal(formatDisplayDate(null), "—");
    assert.equal(formatDisplayDate(undefined), "—");
    assert.equal(formatDisplayDate("invalid-date"), "—");
  });

  it("handles empty wastage records gracefully", () => {
    const result = aggregateWastageAnalytics([]);
    assert.deepEqual(result.weightItems, []);
    assert.equal(result.totalWeightKg, 0);
    assert.deepEqual(result.countItems, []);
    assert.equal(result.totalCountNos, 0);
    assert.deepEqual(result.consolidated, []);
  });
});
