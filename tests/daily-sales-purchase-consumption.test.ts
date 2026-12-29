import assert from "node:assert/strict";
import {
  buildDailySalesPurchaseConsumption,
  enumerateCalendarDates,
} from "@/lib/analytics/daily-sales-purchase-consumption";
import {
  buildMonthAnalysis,
  getMonthDateBounds,
  resolvePetpoojaUnitLabel,
  selectMajorStoreItems,
} from "@/lib/analytics/daily-summary-month-analysis";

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

// Store vs Gas/Fuel breakdown & cancelled reconciliation
const cancelledConsumption = new Map([
  ["2026-11-01", 5000],
  ["2026-11-02", 1200],
]);
const activeGas = new Map([
  ["2026-11-01", 7000],
  ["2026-11-02", 6000],
]);
const cancelledGas = new Map([
  ["2026-11-01", 1500],
  ["2026-11-02", 0],
]);

const splitRes = buildDailySalesPurchaseConsumption(
  dates,
  sales,
  purchases,
  consumption,
  cancelledConsumption,
  activeGas,
  cancelledGas
);

assert.equal(splitRes.rows[0].gasConsumption, 7000);
assert.equal(splitRes.rows[0].storeConsumption, 28000);
assert.equal(splitRes.rows[0].storeConsumption! + splitRes.rows[0].gasConsumption!, splitRes.rows[0].totalConsumption);
assert.equal(splitRes.rows[0].cancelledGasConsumption, 1500);
assert.equal(splitRes.rows[0].cancelledStoreConsumption, 3500);
assert.equal(
  splitRes.rows[0].cancelledStoreConsumption! + splitRes.rows[0].cancelledGasConsumption!,
  splitRes.rows[0].cancelledConsumption
);
assert.ok(Math.abs(splitRes.rows[0].storePct! - 28) < 1e-6);
assert.ok(Math.abs(splitRes.rows[0].gasPct! - 7) < 1e-6);

assert.equal(splitRes.rows[1].gasConsumption, 6000);
assert.equal(splitRes.rows[1].storeConsumption, 24000);
assert.ok(Math.abs(splitRes.rows[1].storePct! - 20) < 1e-6);
assert.ok(Math.abs(splitRes.rows[1].gasPct! - 5) < 1e-6);

assert.equal(splitRes.rows[2].storeConsumption, null);
assert.equal(splitRes.rows[2].gasConsumption, null);
assert.equal(splitRes.rows[2].storePct, null);
assert.equal(splitRes.rows[2].gasPct, null);

assert.equal(splitRes.totals.storeConsumption, 52000);
assert.equal(splitRes.totals.gasConsumption, 13000);
assert.equal(splitRes.totals.cancelledStoreConsumption, 4700);
assert.equal(splitRes.totals.cancelledGasConsumption, 1500);
assert.ok(Math.abs(splitRes.totals.storePct! - (52000 / 310000) * 100) < 1e-6);
assert.ok(Math.abs(splitRes.totals.gasPct! - (13000 / 310000) * 100) < 1e-6);

// Month date bounds
assert.deepEqual(getMonthDateBounds("2026-11"), {
  startDate: "2026-11-01",
  endDate: "2026-11-30",
});
assert.deepEqual(getMonthDateBounds("2024-02"), {
  startDate: "2024-02-01",
  endDate: "2024-02-29",
});

// Major Store items selection: reaches >= 70% before 15 items
const sampleItems = [
  { itemId: "1", itemName: "Paneer", unit: "Kg", totalQty: 100, totalAmount: 45000 },
  { itemId: "2", itemName: "Oil", unit: "L", totalQty: 200, totalAmount: 30000 },
  { itemId: "3", itemName: "Rice", unit: "Kg", totalQty: 150, totalAmount: 25000 },
];
const major70 = selectMajorStoreItems(sampleItems, 100000);
assert.equal(major70.items.length, 2);
assert.equal(major70.achievedAmount, 75000);
assert.equal(major70.coveragePct, 75);

// Major Store items selection: caps at 15 items when 70% not reached
const manyItems = Array.from({ length: 25 }, (_, i) => ({
  itemId: String(i + 1),
  itemName: `Item ${i + 1}`,
  unit: "Kg",
  totalQty: 10,
  totalAmount: 1000,
}));
const majorCap15 = selectMajorStoreItems(manyItems, 25000);
assert.equal(majorCap15.items.length, 15);
assert.equal(majorCap15.achievedAmount, 15000);
assert.equal(majorCap15.coveragePct, 60);

// Month Analysis builder: totals, Store/Gas split, cancelled split, aggregate %
const monthRes = buildMonthAnalysis(
  ["2026-12", "2026-11"],
  new Map([
    ["2026-11", 1000000],
    ["2026-12", 2000000],
  ]),
  new Map([
    ["2026-11", 400000],
    ["2026-12", 750000],
  ]),
  new Map([
    ["2026-11", 300000],
    ["2026-12", 500000],
  ]),
  new Map([
    ["2026-11", 20000],
    ["2026-12", 10000],
  ]),
  new Map([
    ["2026-11", 50000],
    ["2026-12", 100000],
  ]),
  new Map([
    ["2026-11", 5000],
    ["2026-12", 0],
  ])
);

assert.equal(monthRes.months[0].month, "2026-11");
assert.equal(monthRes.months[1].month, "2026-12");
assert.equal(monthRes.months[0].storeConsumption, 250000);
assert.equal(monthRes.months[0].gasConsumption, 50000);
assert.equal(monthRes.months[0].cancelledStoreConsumption, 15000);
assert.equal(monthRes.months[0].cancelledGasConsumption, 5000);
assert.ok(Math.abs(monthRes.months[0].storePct! - 25) < 1e-6);
assert.ok(Math.abs(monthRes.months[0].gasPct! - 5) < 1e-6);

assert.equal(monthRes.totals.totalSales, 3000000);
assert.equal(monthRes.totals.totalPurchases, 1150000);
assert.equal(monthRes.totals.storeConsumption, 650000);
assert.equal(monthRes.totals.gasConsumption, 150000);
assert.equal(monthRes.totals.cancelledStoreConsumption, 25000);
assert.equal(monthRes.totals.cancelledGasConsumption, 5000);
assert.ok(Math.abs(monthRes.totals.storePct! - (650000 / 3000000) * 100) < 1e-6);
assert.ok(Math.abs(monthRes.totals.gasPct! - (150000 / 3000000) * 100) < 1e-6);

// Petpooja unit ID resolution
assert.equal(resolvePetpoojaUnitLabel("1149709"), "Kg");
assert.equal(resolvePetpoojaUnitLabel("1149710"), "Ltr");
assert.equal(resolvePetpoojaUnitLabel("1149716"), null);
assert.equal(resolvePetpoojaUnitLabel("Nos"), "Nos");
assert.equal(resolvePetpoojaUnitLabel(null), null);

console.log("✅ All Daily Sales, Purchase & Consumption tests passed.");

