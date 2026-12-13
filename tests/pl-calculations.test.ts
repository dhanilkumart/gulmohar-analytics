import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildSixMonthWindowKeys,
  calculatePlLinePercent,
  computePlatformCommission,
} from "../src/lib/analytics/pl";

describe("P&L Calculations", () => {
  it("calculates percentage of Net Sales and returns null when Net Sales is zero", () => {
    assert.equal(calculatePlLinePercent(2250, 10000), 22.5);
    assert.equal(calculatePlLinePercent(500, 0), null);
    assert.equal(calculatePlLinePercent(500, -100), null);
  });

  it("computes platform commissions on GST-inclusive final amount after discount", () => {
    assert.equal(computePlatformCommission(112, 22.5), 25.2); // Potafo 22.5%
    assert.equal(computePlatformCommission(1000, 41), 410); // Zomato 41%
    assert.equal(computePlatformCommission(1000, 40), 400); // Swiggy 40%
    assert.equal(computePlatformCommission(0, 40), 0);
  });

  it("builds 6-month window ending with selected month across year boundaries", () => {
    assert.deepEqual(buildSixMonthWindowKeys("2026-10-31"), [
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    assert.deepEqual(buildSixMonthWindowKeys("2026-09-15"), [
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
    ]);
    assert.deepEqual(buildSixMonthWindowKeys("2027-01-20"), [
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("calculates percentage of Net Sales for negative EBITDA and positive expenses", () => {
    assert.equal(calculatePlLinePercent(35000, 100000), 35);
    assert.equal(calculatePlLinePercent(-12000, 100000), -12);
  });
});
