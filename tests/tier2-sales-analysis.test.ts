import assert from "node:assert/strict";
import { test } from "node:test";
import { aggregateCategorySales } from "../src/lib/analytics/analytics-kpis";

test("aggregateCategorySales aggregates by category, sorts by amount descending, and includes Uncategorized", () => {
  const products = [
    { categoryId: "cat-1", quantitySold: 10, revenue: 1500 },
    { categoryId: "cat-1", quantitySold: 5, revenue: 750 },
    { categoryId: "cat-2", quantitySold: 20, revenue: 4000 },
  ];
  const names = new Map([
    ["cat-1", "Starters"],
    ["cat-2", "Main Course"],
  ]);
  const unmapped = { unmappedItemCount: 2, unmappedQuantity: 3, unmappedRevenue: 600 };

  const rows = aggregateCategorySales(products, names, unmapped);

  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {
    categoryId: "cat-2",
    categoryName: "Main Course",
    quantity: 20,
    amount: 4000,
  });
  assert.deepEqual(rows[1], {
    categoryId: "cat-1",
    categoryName: "Starters",
    quantity: 15,
    amount: 2250,
  });
  assert.deepEqual(rows[2], {
    categoryId: "__uncategorized__",
    categoryName: "Uncategorized",
    quantity: 3,
    amount: 600,
  });
});
