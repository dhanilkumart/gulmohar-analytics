import test from "node:test";
import assert from "node:assert/strict";
import { formatFullMonthLabel, selectComparativeMonthKeys } from "@/lib/analytics/pl";

test("formatFullMonthLabel formats YYYY-MM into Month Year", () => {
  assert.equal(formatFullMonthLabel("2026-11"), "November 2026");
  assert.equal(formatFullMonthLabel("2026-12"), "December 2026");
  assert.equal(formatFullMonthLabel("2027-01"), "January 2027");
});

test("selectComparativeMonthKeys selects up to 4 latest available months within range", () => {
  const points = [
    { monthKey: "2025-10", netSales: 100, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-06", netSales: 200, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-07", netSales: 0, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-08", netSales: 300, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-09", netSales: 400, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-10", netSales: 500, hasConsumptionData: false, hasExpenseData: false },
    { monthKey: "2026-11", netSales: 600, hasConsumptionData: true, hasExpenseData: false },
    { monthKey: "2026-12", netSales: 700, hasConsumptionData: true, hasExpenseData: false },
  ];

  // 2 available months in Nov-Dec 2026
  assert.deepEqual(
    selectComparativeMonthKeys(points, { from: "2026-11-01", to: "2026-12-31" }, 4),
    ["2026-11", "2026-12"]
  );

  // > 12-month range still returns latest 4 available months
  assert.deepEqual(
    selectComparativeMonthKeys(points, { from: "2025-01-01", to: "2026-12-31" }, 4),
    ["2026-09", "2026-10", "2026-11", "2026-12"]
  );

  // Range with no data returns []
  assert.deepEqual(
    selectComparativeMonthKeys(points, { from: "2026-07-01", to: "2026-07-31" }, 4),
    []
  );
});
