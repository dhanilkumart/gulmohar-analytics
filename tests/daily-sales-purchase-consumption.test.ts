import assert from "node:assert/strict";
import {
  buildDailySalesPurchaseConsumption,
  enumerateCalendarDates,
} from "@/lib/analytics/daily-sales-purchase-consumption";

const novDates = enumerateCalendarDates("2026-11-01", "2026-11-30");
assert.equal(novDates.length, 30);
assert.equal(novDates[0], "2026-11-01");
assert.equal(novDates[29], "2026-11-30");

const dates = ["2026-11-01", "2026-11-02", "2026-11-03"];
const sales = new Map([
  ["2026-11-01", 100000],
  ["2026-11-02", 120000],
  ["2026-11-03", 90000],
]);
const purchases = new Map([
  ["2026-11-01", 40000],
  ["2026-11-02", 42000],
]);
const consumption = new Map([
  ["2026-11-01", 35000],
  ["2026-11-02", 30000],
]);

const res = buildDailySalesPurchaseConsumption(dates, sales, purchases, consumption);
assert.equal(res.rows[0].consumptionPct, 35);
assert.equal(res.rows[1].consumptionPct, 25);
assert.equal(res.rows[2].totalPurchases, null);
assert.equal(res.rows[2].totalConsumption, null);
assert.equal(res.rows[2].consumptionPct, null);
assert.equal(res.totals.totalSales, 310000);
assert.equal(res.totals.totalPurchases, 82000);
assert.equal(res.totals.totalConsumption, 65000);
assert.ok(Math.abs(res.totals.consumptionPct! - (65000 / 310000) * 100) < 1e-6);
assert.equal(res.hasIncompleteDailyData, true);

console.log("✅ All Daily Sales, Purchase & Consumption tests passed.");

