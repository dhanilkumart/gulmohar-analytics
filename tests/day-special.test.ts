import test from "node:test";
import assert from "node:assert/strict";
import { isDaySpecialItemName } from "../src/lib/mapping/day-special";
import { consolidateAndPartitionItemPerformance } from "../src/lib/analytics/item-performance";

test("isDaySpecialItemName detects Ds- and Ds - prefixes case-insensitively", () => {
  assert.equal(isDaySpecialItemName("Ds-Chicken Roast"), true);
  assert.equal(isDaySpecialItemName("Ds - Chicken Roast"), true);
  assert.equal(isDaySpecialItemName("ds-Fish Curry"), true);
  assert.equal(isDaySpecialItemName("ds - Special Biryani"), true);
  assert.equal(isDaySpecialItemName("  DS  -  Mutton Fry"), true);
});

test("isDaySpecialItemName does not match mid-name Ds or normal items", () => {
  assert.equal(isDaySpecialItemName("Chicken Ds-Roast"), false);
  assert.equal(isDaySpecialItemName("Special Ds - Biryani"), false);
  assert.equal(isDaySpecialItemName("Masala Dosa"), false);
  assert.equal(isDaySpecialItemName(""), false);
  assert.equal(isDaySpecialItemName(null), false);
});

test("consolidateAndPartitionItemPerformance excludes DAY_SPECIAL from lowestSelling and nonMoving but keeps topSelling", () => {
  const result = consolidateAndPartitionItemPerformance([
    { productId: "p1", itemName: "Ds-Chicken Roast", menuType: "DAY_SPECIAL", quantity: 15, amount: 3000 },
    { productId: "p2", itemName: "Ds-Fish Curry", menuType: "DAY_SPECIAL", quantity: 0, amount: 0 },
    { productId: "p3", itemName: "Masala Dosa", menuType: "NORMAL", quantity: 20, amount: 2000 },
    { productId: "p4", itemName: "Idli", menuType: "NORMAL", quantity: 2, amount: 120 },
    { productId: "p5", itemName: "Vada", menuType: "NORMAL", quantity: 0, amount: 0 },
  ]);

  assert.deepEqual(
    result.topSelling.map((i) => i.dishName),
    ["Masala Dosa", "Ds-Chicken Roast", "Idli"]
  );
  assert.deepEqual(
    result.lowestSelling.map((i) => i.dishName),
    ["Idli", "Masala Dosa"]
  );
  assert.deepEqual(
    result.nonMoving.map((i) => i.dishName),
    ["Vada"]
  );
});

test("consolidateAndPartitionItemPerformance handles mixed canonical dish variants safely", () => {
  const result = consolidateAndPartitionItemPerformance([
    { productId: "p1", itemName: "Chicken Biryani", menuType: "NORMAL", quantity: 5, amount: 1000 },
    { productId: "p2", itemName: "Chicken Biryani", menuType: "DAY_SPECIAL", quantity: 10, amount: 2000 },
  ]);

  assert.equal(result.topSelling.length, 1);
  assert.equal(result.topSelling[0].totalQty, 15);
  assert.equal(result.topSelling[0].amount, 3000);

  assert.equal(result.lowestSelling.length, 1);
  assert.equal(result.lowestSelling[0].totalQty, 5);
  assert.equal(result.lowestSelling[0].amount, 1000);
});
