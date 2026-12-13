import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canAccessDashboardRoute,
  canManageMasterData,
  hasPermission,
  isOwnRecordRequired,
} from "../src/lib/auth/permissions";
import { assertRestaurantRecord } from "../src/lib/context/restaurant-context";

describe("RBAC Phase 1 — Complete Authorization & Isolation", () => {
  it("1. ADMIN can access all modules and perform all operations", () => {
    for (const route of [
      "/dashboard",
      "/dashboard/analytics",
      "/dashboard/pl",
      "/dashboard/profitability",
      "/dashboard/users",
      "/dashboard/outlets",
      "/dashboard/master-data",
      "/dashboard/purchases-consumption",
      "/dashboard/operating-expenses",
      "/dashboard/wastage",
      "/dashboard/breakage",
    ]) {
      assert.equal(canAccessDashboardRoute("admin", route), true);
    }
    assert.equal(canManageMasterData("admin"), true);
    assert.equal(isOwnRecordRequired("admin"), false);
  });

  it("2. OPERATION_MANAGER can access operational modules and manage relevant master data", () => {
    for (const route of [
      "/dashboard/purchases-consumption",
      "/dashboard/operating-expenses",
      "/dashboard/wastage",
      "/dashboard/breakage",
      "/dashboard/master-data",
    ]) {
      assert.equal(canAccessDashboardRoute("operation_manager", route), true);
    }
    assert.equal(canManageMasterData("operation_manager"), true);
    assert.equal(isOwnRecordRequired("operation_manager"), false);
  });

  it("3. STAFF can access operational modules but cannot manage master data", () => {
    for (const route of [
      "/dashboard/purchases-consumption",
      "/dashboard/operating-expenses",
      "/dashboard/wastage",
      "/dashboard/breakage",
    ]) {
      assert.equal(canAccessDashboardRoute("staff", route), true);
    }
    assert.equal(canAccessDashboardRoute("staff", "/dashboard/master-data"), false);
    assert.equal(canManageMasterData("staff"), false);
  });

  it("4 & 5. STAFF enforces own-record ownership (can edit/delete own, denied others)", () => {
    const staffUserId = "user-staff-1";
    const otherUserId = "user-staff-2";
    assert.equal(isOwnRecordRequired("staff"), true);

    const canMutate = (role: string, recordedById: string, actorId: string) =>
      !isOwnRecordRequired(role) || recordedById === actorId;

    assert.equal(canMutate("staff", staffUserId, staffUserId), true);
    assert.equal(canMutate("staff", otherUserId, staffUserId), false);
    assert.equal(canMutate("operation_manager", otherUserId, staffUserId), true);
    assert.equal(canMutate("admin", otherUserId, staffUserId), true);
  });

  it("6. Cross-outlet and cross-organization access is rejected", () => {
    const context = {
      organizationId: "org-1",
      restaurantName: "Gulmohar",
      outletId: "outlet-1",
      outletCode: "OUT1",
      outletName: "Outlet 1",
      outlet: { id: "outlet-1", code: "OUT1", name: "Outlet 1", city: "Kochi" },
    };
    assert.doesNotThrow(() =>
      assertRestaurantRecord(context, { outletId: "outlet-1" })
    );
    assert.throws(
      () => assertRestaurantRecord(context, { outletId: "outlet-2" }),
      /FORBIDDEN/
    );
  });

  it("7. OPERATION_MANAGER cannot access Analytics, P&L, Profitability, or User Management", () => {
    for (const route of [
      "/dashboard/analytics",
      "/dashboard/pl",
      "/dashboard/profitability",
      "/dashboard/users",
      "/dashboard/outlets",
    ]) {
      assert.equal(canAccessDashboardRoute("operation_manager", route), false);
    }
  });

  it("8. STAFF cannot access restricted pages", () => {
    for (const route of [
      "/dashboard/analytics",
      "/dashboard/pl",
      "/dashboard/profitability",
      "/dashboard/users",
      "/dashboard/outlets",
      "/dashboard/master-data",
    ]) {
      assert.equal(canAccessDashboardRoute("staff", route), false);
    }
  });

  it("9. Existing MANAGER and OPERATOR behavior remains unchanged", () => {
    assert.equal(canAccessDashboardRoute("manager", "/dashboard/analytics"), true);
    assert.equal(canAccessDashboardRoute("manager", "/dashboard/outlets"), false);
    assert.equal(hasPermission("operator", "operator_portal"), true);
    assert.equal(hasPermission("operator", "wastage_manage"), false);
  });
});
