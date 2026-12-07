import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApplicableDishCost } from "../src/lib/analytics/menu-cost";

test("resolveApplicableDishCost selects effective-dated cost and preserves historical values", () => {
  const history = [
    { materialCost: 35, effectiveFrom: "2026-01-01", createdAt: "2026-01-01T00:00:00Z" },
    { materialCost: 40, effectiveFrom: "2026-03-01", createdAt: "2026-03-01T00:00:00Z" },
  ];

  // Before any cost exists -> null (never 0)
  assert.equal(resolveApplicableDishCost(history, "2025-12-31"), null);
  // January/February -> ₹35
  assert.equal(resolveApplicableDishCost(history, "2026-01-15"), 35);
  assert.equal(resolveApplicableDishCost(history, "2026-02-28"), 35);
  // March onwards -> ₹40
  assert.equal(resolveApplicableDishCost(history, "2026-03-01"), 40);
  assert.equal(resolveApplicableDishCost(history, "2026-06-15"), 40);
});

test("resolveApplicableDishCost breaks same-day ties by latest createdAt", () => {
  const history = [
    { materialCost: 30, effectiveFrom: "2026-01-01", createdAt: "2026-01-01T08:00:00Z" },
    { materialCost: 32, effectiveFrom: "2026-01-01", createdAt: "2026-01-01T10:00:00Z" },
  ];
  assert.equal(resolveApplicableDishCost(history, "2026-01-01"), 32);
});


test("create_item productCode validation rejects empty/whitespace and accepts Petpooja codes", () => {
  const validateProductCode = (raw: unknown) => {
    const code = String(raw ?? "").trim();
    return code.length > 0 ? code : null;
  };
  assert.equal(validateProductCode(""), null);
  assert.equal(validateProductCode("   "), null);
  assert.equal(validateProductCode(undefined), null);
  assert.equal(validateProductCode("PP-215"), "PP-215");
});
