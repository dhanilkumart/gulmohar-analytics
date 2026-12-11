import assert from "node:assert/strict";
import { consolidateAndPartitionItemPerformance } from "@/lib/analytics/item-performance";

const sample = [
  { productId: "1", itemName: "Tea", menuType: "NORMAL", quantity: 50, amount: 1000 },
  { productId: "2", itemName: "Tea [D]", menuType: "DELIVERY", quantity: 20, amount: 500 },
  { productId: "3", itemName: "Tea [T]", menuType: "TAKEAWAY", quantity: 30, amount: 600 },
  { productId: "4", itemName: "Dosa", menuType: "NORMAL", quantity: 10, amount: 1500 },
  { productId: "5", itemName: "Upma", menuType: "NORMAL", quantity: 0, amount: 0 },
  { productId: "6", itemName: "Upma [D]", menuType: "DELIVERY", quantity: 0, amount: 0 },
];

const res = consolidateAndPartitionItemPerformance(sample, 1);

// Top Selling: Tea consolidated (50 + 20 + 30 = 100)
assert.equal(res.topSelling.length, 1);
assert.equal(res.topSelling[0].dishName, "Tea");
assert.equal(res.topSelling[0].dineInQty, 50);
assert.equal(res.topSelling[0].deliveryQty, 20);
assert.equal(res.topSelling[0].takeawayQty, 30);
assert.equal(res.topSelling[0].totalQty, 100);
assert.equal(res.topSelling[0].amount, 2100);

// Lowest Selling: complete non-zero list ascending (Dosa=10, Tea=100)
assert.deepEqual(res.lowestSelling.map((i) => i.dishName), ["Dosa", "Tea"]);

// Non-moving: Upma consolidated once with 0 across all modes
assert.equal(res.nonMoving.length, 1);
assert.equal(res.nonMoving[0].dishName, "Upma");
assert.equal(res.nonMoving[0].totalQty, 0);

console.log("✅ All consolidated Item Performance tests passed.");
