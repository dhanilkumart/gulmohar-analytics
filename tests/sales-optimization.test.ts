import test from "node:test";
import assert from "node:assert/strict";
import {
  getNetSales,
  getGrossSales,
  getTotalDiscount,
  getTotalTax,
  getOrderCount,
  getItemQuantitySold,
  getSalesSummary,
  getSalesTrend,
  getOrdersTrend,
  getSalesByOrderType,
  getSalesByPaymentMethod,
  getHourlySales,
  getItemSalesRanking,
} from "../src/lib/analytics/sales";
import type { Sale, SaleItem } from "../src/types";

const RANGE = { from: "2026-11-01", to: "2026-11-02" };

const SAMPLE_SALES = [
  {
    id: "s1",
    date: "2026-11-01",
    time: "12:15",
    order_type: "Dine-in",
    payment_method: "UPI",
    gross_amount: 500,
    discount: 50,
    net_amount: 450,
    tax: 22.5,
  },
  {
    id: "s2",
    date: "2026-11-02",
    time: "19:45",
    order_type: "Delivery",
    payment_method: "Card",
    gross_amount: 300,
    discount: 0,
    net_amount: 300,
    tax: 15,
  },
] as unknown as Sale[];

const SAMPLE_ITEMS = [
  {
    id: "i1",
    product_id: "p1",
    item_name: "Gobi 65",
    date: "2026-11-01",
    quantity: 2,
    amount: 450,
  },
  {
    id: "i2",
    product_id: "",
    item_name: "Unmapped Special",
    date: "2026-11-02",
    quantity: 1,
    amount: 300,
  },
] as unknown as SaleItem[];

test("prefetchedSales and prefetchedSaleItems preserve exact Sales calculation parity", async () => {
  const summary = await getSalesSummary(RANGE, undefined, {
    sales: SAMPLE_SALES,
    saleItems: SAMPLE_ITEMS,
  });
  assert.equal(summary.orderCount, 2);
  assert.equal(summary.grossSales, 800);
  assert.equal(summary.netSales, 750);
  assert.equal(summary.totalDiscount, 50);
  assert.equal(summary.totalTax, 37.5);
  assert.equal(summary.itemQuantitySold, 3);
  assert.equal(summary.isComplete, true);

  const [salesTrend, ordersTrend, byType, byPayment, hourly, ranking] = await Promise.all([
    getSalesTrend(RANGE, "day", undefined, SAMPLE_SALES),
    getOrdersTrend(RANGE, "day", undefined, SAMPLE_SALES),
    getSalesByOrderType(RANGE, undefined, SAMPLE_SALES),
    getSalesByPaymentMethod(RANGE, undefined, SAMPLE_SALES),
    getHourlySales(RANGE, undefined, SAMPLE_SALES),
    getItemSalesRanking(RANGE, undefined, SAMPLE_ITEMS),
  ]);

  assert.deepEqual(salesTrend, [
    { period: "2026-11-01", netSales: 450 },
    { period: "2026-11-02", netSales: 300 },
  ]);
  assert.deepEqual(ordersTrend, [
    { period: "2026-11-01", orderCount: 1 },
    { period: "2026-11-02", orderCount: 1 },
  ]);
  assert.equal(byType.length, 2);
  assert.equal(byPayment.length, 2);
  assert.equal(hourly[12].netSales, 450);
  assert.equal(hourly[19].netSales, 300);
  assert.equal(ranking[0].itemName, "Gobi 65");
  assert.equal(ranking[1].itemName, "Unmapped Special");
});

test("null and incomplete sales amounts propagate null safely", () => {
  const incomplete = [
    ...SAMPLE_SALES,
    {
      id: "s3",
      date: "2026-11-02",
      time: "20:00",
      order_type: "Takeaway",
      payment_method: "Cash",
      gross_amount: null,
      discount: null,
      net_amount: null,
      tax: null,
    },
  ] as unknown as Sale[];

  assert.equal(getNetSales(incomplete), null);
  assert.equal(getGrossSales(incomplete), null);
  assert.equal(getTotalDiscount(incomplete), null);
  assert.equal(getTotalTax(incomplete), 37.5);
  assert.equal(getOrderCount(incomplete), 3);
  assert.equal(getItemQuantitySold(SAMPLE_ITEMS), 3);
});

test("current and previous period sales loads remain isolated", async () => {
  const prevRange = { from: "2026-10-30", to: "2026-10-31" };
  const prevSales = [
    {
      id: "p1",
      date: "2026-10-30",
      time: "11:00",
      order_type: "Dine-in",
      payment_method: "Cash",
      gross_amount: 200,
      discount: 0,
      net_amount: 200,
      tax: 10,
    },
  ] as unknown as Sale[];

  const [currSummary, prevSummary, currTrend, prevTrend] = await Promise.all([
    getSalesSummary(RANGE, undefined, { sales: SAMPLE_SALES, saleItems: SAMPLE_ITEMS }),
    getSalesSummary(prevRange, undefined, { sales: prevSales, saleItems: [] }),
    getSalesTrend(RANGE, "day", undefined, SAMPLE_SALES),
    getSalesTrend(prevRange, "day", undefined, prevSales),
  ]);

  assert.equal(currSummary.netSales, 750);
  assert.equal(prevSummary.netSales, 200);
  assert.equal(currTrend[0].period, "2026-11-01");
  assert.equal(prevTrend[0].period, "2026-10-30");
});

import { buildAnalyticsCacheKey, getOrSetAnalyticsCache, clearAnalyticsCacheForTests } from "../src/lib/cache/analytics-cache";

test("shared order-health cache key deduplicates same scope/range and isolates different ones", async () => {
  clearAnalyticsCacheForTests();
  let calls = 0;
  const loader = async (tag: string) => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return { tag, totalOrders: calls };
  };

  const keyA = `${buildAnalyticsCacheKey({ domain: "sales", organizationId: "org1", outletId: "out1", from: "2026-11-01", to: "2026-11-30" })}:order-health`;
  const keyB = `${buildAnalyticsCacheKey({ domain: "sales", organizationId: "org1", outletId: "out1", from: "2026-10-01", to: "2026-10-31" })}:order-health`;
  const keyC = `${buildAnalyticsCacheKey({ domain: "sales", organizationId: "org2", outletId: "out1", from: "2026-11-01", to: "2026-11-30" })}:order-health`;

  const [a1, a2] = await Promise.all([
    getOrSetAnalyticsCache(keyA, () => loader("A")),
    getOrSetAnalyticsCache(keyA, () => loader("A")),
  ]);
  assert.equal(a1.totalOrders, 1);
  assert.equal(a2.totalOrders, 1);
  assert.equal(calls, 1);

  const [b, c] = await Promise.all([
    getOrSetAnalyticsCache(keyB, () => loader("B")),
    getOrSetAnalyticsCache(keyC, () => loader("C")),
  ]);
  assert.equal(b.tag, "B");
  assert.equal(c.tag, "C");
  assert.equal(calls, 3);
  clearAnalyticsCacheForTests();
});

test("profitability cache key isolates organization, outlet, date range, and menuType", async () => {
  clearAnalyticsCacheForTests();
  const keyRegular = `${buildAnalyticsCacheKey({ domain: "analytics", organizationId: "org1", outletId: "out1", from: "2026-11-01", to: "2026-11-30" })}:profitability:regular`;
  const keySpecial = `${buildAnalyticsCacheKey({ domain: "analytics", organizationId: "org1", outletId: "out1", from: "2026-11-01", to: "2026-11-30" })}:profitability:day_special`;
  const keyAll = `${buildAnalyticsCacheKey({ domain: "analytics", organizationId: "org1", outletId: "out1", from: "2026-11-01", to: "2026-11-30" })}:profitability:all`;

  assert.notEqual(keyRegular, keySpecial);
  assert.notEqual(keyRegular, keyAll);

  const [r, s] = await Promise.all([
    getOrSetAnalyticsCache(keyRegular, async () => ({ menuType: "regular" })),
    getOrSetAnalyticsCache(keySpecial, async () => ({ menuType: "day_special" })),
  ]);
  assert.equal(r.menuType, "regular");
  assert.equal(s.menuType, "day_special");
  clearAnalyticsCacheForTests();
});

test("getItemSalesRanking filters by orderType (Dine-in, Takeaway, Delivery) without altering totals", async () => {
  const modeSales = [
    { bill_id: "m1", date: "2026-11-01", time: "12:00", order_type: "Dine-in", payment_method: "Cash", gross_amount: 100, discount: 0, net_amount: 100, tax: 5 },
    { bill_id: "m2", date: "2026-11-01", time: "13:00", order_type: "Takeaway", payment_method: "UPI", gross_amount: 200, discount: 0, net_amount: 200, tax: 10 },
    { bill_id: "m3", date: "2026-11-01", time: "14:00", order_type: "Delivery", payment_method: "Card", gross_amount: 300, discount: 0, net_amount: 300, tax: 15 },
  ] as unknown as Sale[];

  const modeItems = [
    { bill_id: "m1", product_id: "p1", item_name: "Dosa", date: "2026-11-01", quantity: 2, amount: 100 },
    { bill_id: "m2", product_id: "p2", item_name: "Dosa [T]", date: "2026-11-01", quantity: 3, amount: 200 },
    { bill_id: "m3", product_id: "p3", item_name: "Dosa [D]", date: "2026-11-01", quantity: 4, amount: 300 },
  ] as unknown as SaleItem[];

  const [dineIn, takeaway, delivery] = await Promise.all([
    getItemSalesRanking(RANGE, undefined, modeItems, { sales: modeSales, orderType: "Dine-in" }),
    getItemSalesRanking(RANGE, undefined, modeItems, { sales: modeSales, orderType: "Takeaway" }),
    getItemSalesRanking(RANGE, undefined, modeItems, { sales: modeSales, orderType: "Delivery" }),
  ]);

  assert.equal(dineIn.length, 1);
  assert.equal(dineIn[0].itemName, "Dosa");
  assert.equal(dineIn[0].quantitySold, 2);

  assert.equal(takeaway.length, 1);
  assert.equal(takeaway[0].itemName, "Dosa [T]");
  assert.equal(takeaway[0].quantitySold, 3);

  assert.equal(delivery.length, 1);
  assert.equal(delivery[0].itemName, "Dosa [D]");
  assert.equal(delivery[0].quantitySold, 4);
});
