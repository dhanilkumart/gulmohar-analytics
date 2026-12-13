import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDashboardRouteMeta } from "../src/components/layout/dashboard-route-meta";

describe("Dashboard Route Meta", () => {
  it("resolves all dashboard routes to their specific titles", () => {
    assert.equal(getDashboardRouteMeta("/dashboard").title, "Executive Dashboard");
    assert.equal(getDashboardRouteMeta("/dashboard/analytics").title, "Analytics");
    assert.equal(getDashboardRouteMeta("/dashboard/sales").title, "Sales Analytics");
    assert.equal(getDashboardRouteMeta("/dashboard/purchases-consumption").title, "Purchases & Consumption");
    assert.equal(getDashboardRouteMeta("/dashboard/operating-expenses").title, "Operating Expenses");
    assert.equal(getDashboardRouteMeta("/dashboard/wastage").title, "Wastage Register");
    assert.equal(getDashboardRouteMeta("/dashboard/menu-cost").title, "Menu Cost");
    assert.equal(getDashboardRouteMeta("/dashboard/pl").title, "Profit & Loss");
  });

  it("supports nested/dynamic subroutes", () => {
    assert.equal(getDashboardRouteMeta("/dashboard/sales/123").title, "Sales Analytics");
    assert.equal(getDashboardRouteMeta("/dashboard/operating-expenses/edit").title, "Operating Expenses");
  });
});
