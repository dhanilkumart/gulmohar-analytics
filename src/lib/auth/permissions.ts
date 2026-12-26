export type AppRole = "superuser" | "admin" | "manager" | "operator" | "operation_manager" | "staff";

export type AppModule =
  | "executive_dashboard"
  | "sales_analytics"
  | "profitability"
  | "manpower"
  | "reports"
  | "wastage_dashboard"
  | "wastage_entry"
  | "wastage_manage" // edit/delete
  | "breakage_dashboard"
  | "breakage_entry"
  | "breakage_manage" // edit/delete
  | "staff_management"
  | "user_management"
  | "operator_portal";

const ROLE_PERMISSIONS: Record<AppRole, Set<AppModule>> = {
  superuser: new Set<AppModule>(),
  admin: new Set<AppModule>([
    "executive_dashboard",
    "sales_analytics",
    "profitability",
    "manpower",
    "reports",
    "wastage_dashboard",
    "wastage_entry",
    "wastage_manage",
    "breakage_dashboard",
    "breakage_entry",
    "breakage_manage",
    "staff_management",
    "user_management",
    "operator_portal",
  ]),
  manager: new Set<AppModule>([
    "wastage_dashboard",
    "wastage_entry",
    "wastage_manage",
    "breakage_dashboard",
    "breakage_entry",
    "breakage_manage",
    "operator_portal",
  ]),
  operator: new Set<AppModule>([
    "wastage_entry",
    "breakage_entry",
    "operator_portal",
  ]),
  operation_manager: new Set<AppModule>([
    "wastage_dashboard",
    "wastage_entry",
    "wastage_manage",
    "breakage_dashboard",
    "breakage_entry",
    "breakage_manage",
  ]),
  staff: new Set<AppModule>([
    "wastage_dashboard",
    "wastage_entry",
    "breakage_dashboard",
    "breakage_entry",
  ]),
};

const OPERATION_ALLOWED_PREFIXES = [
  "/dashboard/purchases-consumption",
  "/dashboard/operating-expenses",
  "/dashboard/wastage",
  "/dashboard/breakage",
  "/dashboard/activity-logs",
];

export function canAccessDashboardRoute(role: string, pathname: string): boolean {
  const normalized = role.toLowerCase();
  if (normalized === "superuser" || normalized === "admin") return true;
  if (normalized === "manager") {
    return !pathname.startsWith("/dashboard/outlets");
  }
  if (normalized === "operation_manager") {
    return (
      OPERATION_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
      pathname === "/dashboard/master-data" ||
      pathname.startsWith("/dashboard/master-data/") ||
      pathname === "/dashboard/mapping" ||
      pathname.startsWith("/dashboard/mapping/")
    );
  }
  if (normalized === "staff") {
    return OPERATION_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  return false;
}

export function canManageMasterData(role: string): boolean {
  const normalized = role.toLowerCase();
  return normalized === "superuser" || normalized === "admin" || normalized === "operation_manager";
}

export function isOwnRecordRequired(role: string): boolean {
  return role.toLowerCase() === "staff";
}

/**
 * Checks if a given role has permission to access a specific application module.
 */
export function hasPermission(role: AppRole, module: AppModule): boolean {
  return ROLE_PERMISSIONS[role]?.has(module) ?? false;
}

/**
 * Validates permission, throwing an Error if unauthorized.
 */
export function requirePermission(role: AppRole, module: AppModule): void {
  if (!hasPermission(role, module)) {
    throw new Error(`FORBIDDEN: Role '${role}' lacks permission for '${module}'.`);
  }
}
