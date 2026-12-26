import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessDashboardRoute, canManageMasterData } from "../src/lib/auth/permissions";

test("permissions: superuser has all admin permissions and lower roles are preserved", () => {
  assert.equal(canManageMasterData("superuser"), true);
  assert.equal(canManageMasterData("admin"), true);
  assert.equal(canManageMasterData("manager"), false);
  assert.equal(canManageMasterData("operator"), false);

  assert.equal(canAccessDashboardRoute("superuser", "/dashboard"), true);
  assert.equal(canAccessDashboardRoute("superuser", "/dashboard/manpower"), true);
  assert.equal(canAccessDashboardRoute("superuser", "/dashboard/reports"), true);
  assert.equal(canAccessDashboardRoute("admin", "/dashboard"), true);
});

test("nav-items and sidebar-nav: hidden items visible only to superuser and duplicate Executive Dashboard removed", () => {
  const navItems = readFileSync("src/components/layout/nav-items.ts", "utf8");
  const sidebarNav = readFileSync("src/components/layout/sidebar-nav.tsx", "utf8");

  assert.equal(navItems.includes("Executive Dashboard"), false);
  assert.equal(navItems.includes('href: "/dashboard/manpower"'), true);
  assert.equal(navItems.includes('href: "/dashboard/reports"'), true);
  assert.equal(sidebarNav.includes('if (role === "superuser")'), true);
});

test("server-side guards: manpower and reports pages and manpower API require superuser", () => {
  const manpowerPage = readFileSync("src/app/dashboard/manpower/page.tsx", "utf8");
  const reportsPage = readFileSync("src/app/dashboard/reports/page.tsx", "utf8");
  const manpowerApi = readFileSync("src/app/api/dashboard/manpower/route.ts", "utf8");

  assert.equal(manpowerPage.includes('user.role !== "superuser"'), true);
  assert.equal(reportsPage.includes('user.role !== "superuser"'), true);
  assert.equal(manpowerApi.includes('user.role !== "superuser"'), true);
});

test("user-management APIs: superuser manages admin, admin cannot manage admin/superuser, last superuser protected", () => {
  const usersRoute = readFileSync("src/app/api/admin/users/route.ts", "utf8");
  const statusRoute = readFileSync("src/app/api/admin/users/status/route.ts", "utf8");
  const resetRoute = readFileSync("src/app/api/admin/users/reset-password/route.ts", "utf8");

  assert.equal(usersRoute.includes('where.role = { not: "SUPERUSER" }'), true);
  assert.equal(usersRoute.includes('user!.role !== "superuser" && (targetRole === "SUPERUSER" || targetRole === "ADMIN")'), true);
  assert.equal(statusRoute.includes("Cannot deactivate the last active Superuser account"), true);
  assert.equal(resetRoute.includes('user!.role !== "superuser" && (targetUser.role === "SUPERUSER" || targetUser.role === "ADMIN")'), true);
});

test("bootstrap-superuser: refuses to silently promote or overwrite existing non-superuser account", () => {
  const bootstrap = readFileSync("scripts/bootstrap-superuser.ts", "utf8");
  assert.equal(bootstrap.includes("Refusing to silently promote or overwrite"), true);
});
