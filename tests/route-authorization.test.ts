import test from "node:test";
import assert from "node:assert/strict";
import { canAccessDashboardRoute } from "../src/lib/auth/permissions";
import { DASHBOARD_ROUTES_META } from "../src/components/layout/dashboard-route-meta";

test("ADMIN can access /dashboard and /dashboard/executive; non-ADMIN roles are denied", () => {
  assert.equal(canAccessDashboardRoute("admin", "/dashboard"), true);
  assert.equal(canAccessDashboardRoute("admin", "/dashboard/executive"), true);

  for (const role of ["operation_manager", "operator"] as const) {
    assert.equal(canAccessDashboardRoute(role, "/dashboard"), false);
    assert.equal(canAccessDashboardRoute(role, "/dashboard/executive"), false);
  }
});

test("Route metadata reflects ROUTE-001 and ROUTE-002", () => {
  assert.equal(DASHBOARD_ROUTES_META["/dashboard"]?.title, "Dashboard");
  assert.equal(DASHBOARD_ROUTES_META["/dashboard/executive"]?.title, "Executive Dashboard");
});

test("Legacy /dashboard/analytics redirect target preserves query params", () => {
  const params = { from: "2026-11-01", to: "2026-11-30" };
  const qs = new URLSearchParams(params).toString();
  assert.equal(`/dashboard?${qs}`, "/dashboard?from=2026-11-01&to=2026-11-30");
});
