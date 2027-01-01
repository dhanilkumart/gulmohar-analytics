import assert from "node:assert/strict";
import { test } from "node:test";
import { computeCategoryMaterialCosts } from "../src/lib/analytics/category-sales-margin";

test("computeCategoryMaterialCosts resolves historical costs and tracks distinct missing products", () => {
  const soldItems = [
    // cat-1: two products, one with mid-period cost change
    { categoryId: "cat-1", productId: "p1", orderDate: "2026-11-10", quantity: 10 }, // 10 * 120 = 1200
    { categoryId: "cat-1", productId: "p1", orderDate: "2026-11-20", quantity: 20 }, // 20 * 135 = 2700
    { categoryId: "cat-1", productId: "p2", orderDate: "2026-11-15", quantity: 5 },  // 5 * 50 = 250
    // cat-2: one costed product, one product with no cost record (sold twice), one with future-only cost
    { categoryId: "cat-2", productId: "p3", orderDate: "2026-11-15", quantity: 4 },  // 4 * 80 = 320
    { categoryId: "cat-2", productId: "p4", orderDate: "2026-11-10", quantity: 2 },  // missing
    { categoryId: "cat-2", productId: "p4", orderDate: "2026-11-12", quantity: 3 },  // missing (same product)
    { categoryId: "cat-2", productId: "p5", orderDate: "2026-11-10", quantity: 1 },  // future-only cost -> missing
  ];

  const costsByProductId = new Map([
    [
      "p1",
      [
        { materialCost: 120, effectiveFrom: "2026-11-01", createdAt: "2026-11-01T00:00:00Z" },
        { materialCost: 135, effectiveFrom: "2026-11-16", createdAt: "2026-11-16T00:00:00Z" },
      ],
    ],
    [
      "p2",
      [{ materialCost: 50, effectiveFrom: "2026-10-01", createdAt: "2026-10-01T00:00:00Z" }],
    ],
    [
      "p3",
      [{ materialCost: 80, effectiveFrom: "2026-11-01", createdAt: "2026-11-01T00:00:00Z" }],
    ],
    [
      "p5",
      [{ materialCost: 100, effectiveFrom: "2026-12-01", createdAt: "2026-12-01T00:00:00Z" }],
    ],
  ]);

  const result = computeCategoryMaterialCosts(soldItems, costsByProductId);

  assert.deepEqual(result.get("cat-1"), {
    materialCost: 4150,
    missingCostCount: 0,
  });
  assert.deepEqual(result.get("cat-2"), {
    materialCost: 320,
    missingCostCount: 2,
  });
});
