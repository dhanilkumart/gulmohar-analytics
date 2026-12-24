import test from "node:test";
import assert from "node:assert/strict";
import { isValidKpiKey, getLastFiveCalendarMonths, VALID_KPI_KEYS } from "../src/app/api/dashboard/kpi-history/route";
import { inr, num } from "../src/lib/format";

test("VALID_KPI_KEYS supports all 10 Tier 1 KPIs and rejects invalid keys", () => {
  assert.equal(VALID_KPI_KEYS.length, 10);
  for (const key of VALID_KPI_KEYS) {
    assert.equal(isValidKpiKey(key), true);
  }
  assert.equal(isValidKpiKey("invalid_kpi"), false);
  assert.equal(isValidKpiKey(null), false);
});

test("getLastFiveCalendarMonths returns 5 chronological months ending at current IST month", () => {
  const months = getLastFiveCalendarMonths("2026-12-24");
  assert.equal(months.length, 5);
  assert.deepEqual(
    months.map((m) => m.month),
    ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]
  );
  assert.equal(months[0].from, "2026-08-01");
  assert.equal(months[0].to, "2026-08-31");
  assert.equal(months[1].to, "2026-09-30");
  assert.equal(months[4].from, "2026-12-01");
  assert.equal(months[4].to, "2026-12-31");
});

test("inr with decimals: 0 formats rounded whole-number INR without decimals", () => {
  assert.equal(inr(5621031.49, { decimals: 0 }), "₹56,21,031");
  assert.equal(inr(5621031.51, { decimals: 0 }), "₹56,21,032");
  assert.equal(num(8273, 0), "8,273");
});
