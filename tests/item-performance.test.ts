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

// Authoritative CanonicalDish.name resolution & fallback regression checks
{
  const canonicalResult = consolidateAndPartitionItemPerformance([
    {
      productId: "c1",
      itemName: "16",
      canonicalDishName: "Chicken Manchurian (Dry)",
      menuType: "NORMAL",
      quantity: 4,
      amount: 800,
    },
    {
      productId: "c2",
      itemName: "16[D]",
      canonicalDishName: "Chicken Manchurian (Dry)",
      menuType: "DELIVERY",
      quantity: 3,
      amount: 600,
    },
    {
      productId: "c3",
      itemName: "16[T]",
      canonicalDishName: "Chicken Manchurian (Dry)",
      menuType: "TAKEAWAY",
      quantity: 2,
      amount: 400,
    },
    {
      productId: "c4",
      itemName: "Chicken Manchurian (Gravy)",
      canonicalDishName: "Chicken Manchurian (Gravy)",
      menuType: "NORMAL",
      quantity: 5,
      amount: 1000,
    },
    {
      productId: "s1",
      itemName: "Standalone Masala Dosa [D]",
      canonicalDishName: null,
      menuType: "DELIVERY",
      quantity: 1,
      amount: 120,
    },
  ]);

  assert.equal(canonicalResult.lowestSelling.length, 3);
  assert.equal(canonicalResult.lowestSelling[0].dishName, "Standalone Masala Dosa");
  assert.equal(canonicalResult.lowestSelling[1].dishName, "Chicken Manchurian (Gravy)");
  assert.equal(canonicalResult.lowestSelling[2].dishName, "Chicken Manchurian (Dry)");
  assert.equal(canonicalResult.lowestSelling[2].dineInQty, 4);
  assert.equal(canonicalResult.lowestSelling[2].deliveryQty, 3);
  assert.equal(canonicalResult.lowestSelling[2].takeawayQty, 2);
  assert.equal(canonicalResult.lowestSelling[2].totalQty, 9);
  assert.equal(canonicalResult.lowestSelling[2].amount, 1800);
}
