import assert from "node:assert/strict";
import { test } from "node:test";
import {
  consolidateAndPartitionItemPerformance,
  type RawProductPerformanceRow,
} from "../src/lib/analytics/item-performance";

test("consolidateAndPartitionItemPerformance includes Day Specials in nonMoving, separates Normal vs Day Special, and flags Unmapped via BOOL_OR", () => {
  const rows: RawProductPerformanceRow[] = [
    // Regular non-moving, mapped
    { productId: "1", itemName: "Idli", menuType: "REGULAR", isUnmapped: false, quantity: 0, amount: 0 },
    // Regular non-moving, mixed variants (one mapped, one unmapped -> isUnmapped = true)
    { productId: "2", itemName: "Dosa", menuType: "REGULAR", isUnmapped: false, quantity: 0, amount: 0 },
    { productId: "3", itemName: "Dosa [D]", menuType: "DELIVERY", isUnmapped: true, quantity: 0, amount: 0 },
    // Day Special non-moving, unmapped
    { productId: "4", itemName: "Ds-Pongal", menuType: "DAY_SPECIAL", isUnmapped: true, quantity: 0, amount: 0 },
    // Day Special with sales -> in topSelling, excluded from lowestSelling and nonMoving
    { productId: "5", itemName: "Ds-Biryani", menuType: "DAY_SPECIAL", isUnmapped: false, quantity: 10, amount: 2500 },
    // Regular with sales -> in topSelling and lowestSelling
    { productId: "6", itemName: "Tea", menuType: "REGULAR", isUnmapped: false, quantity: 5, amount: 150 },
  ];

  const res = consolidateAndPartitionItemPerformance(rows, 10);

  // Non-moving includes Idli, Dosa, and Ds-Pongal (3 total: 2 Normal, 1 Day Special)
  assert.equal(res.nonMoving.length, 3);
  const normalNonMoving = res.nonMoving.filter((i) => !i.isDaySpecial);
  const dsNonMoving = res.nonMoving.filter((i) => i.isDaySpecial);
  assert.equal(normalNonMoving.length, 2);
  assert.equal(dsNonMoving.length, 1);

  const idli = res.nonMoving.find((i) => i.dishName === "Idli");
  const dosa = res.nonMoving.find((i) => i.dishName === "Dosa");
  const pongal = dsNonMoving[0];
  assert.equal(idli?.isUnmapped, false);
  assert.equal(dosa?.isUnmapped, true);
  assert.equal(pongal?.isDaySpecial, true);
  assert.equal(pongal?.isUnmapped, true);

  // Lowest Selling still excludes Day Specials (only Tea)
  assert.equal(res.lowestSelling.length, 1);
  assert.equal(res.lowestSelling[0].dishName, "Tea");

  // Top Selling includes Day Specials (Ds-Biryani + Tea)
  assert.equal(res.topSelling.length, 2);
});

test("consolidateAndPartitionItemPerformance keeps same canonical dish name separate between Normal and Day Special in nonMoving", () => {
  const rows: RawProductPerformanceRow[] = [
    { productId: "10", itemName: "Special Thali", canonicalDishName: "Special Thali", menuType: "REGULAR", isUnmapped: false, quantity: 0, amount: 0 },
    { productId: "11", itemName: "Ds-Special Thali", canonicalDishName: "Special Thali", menuType: "DAY_SPECIAL", isUnmapped: true, quantity: 0, amount: 0 },
  ];

  const res = consolidateAndPartitionItemPerformance(rows, 10);
  assert.equal(res.nonMoving.length, 2);
  assert.equal(res.nonMoving.filter((i) => !i.isDaySpecial).length, 1);
  assert.equal(res.nonMoving.filter((i) => i.isDaySpecial).length, 1);
});
