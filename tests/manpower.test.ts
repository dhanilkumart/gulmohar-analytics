import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateAttendanceSummary } from "../src/lib/analytics/live-manpower";

test("calculateAttendanceSummary computes counts and rate, returning null when empty", () => {
  assert.deepEqual(calculateAttendanceSummary([]), {
    presentCount: 0,
    absentCount: 0,
    leaveCount: 0,
    total: 0,
    attendanceRate: null,
  });

  assert.deepEqual(
    calculateAttendanceSummary([
      { status: "present" },
      { status: "present" },
      { status: "absent" },
      { status: "leave" },
    ]),
    {
      presentCount: 2,
      absentCount: 1,
      leaveCount: 1,
      total: 4,
      attendanceRate: 50,
    }
  );
});

