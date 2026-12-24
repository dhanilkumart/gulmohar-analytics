export interface DashboardRouteMeta {
  title: string;
  description: string;
}

export const DASHBOARD_ROUTES_META: Record<string, DashboardRouteMeta> = {
  "/orders": {
    title: "Orders",
    description: "Database orders and read-only Petpooja response inspection",
  },
  "/dashboard": {
    title: "Dashboard",
    description: "Core sales, guest, purchasing, consumption, and contribution KPIs",
  },
  "/dashboard/executive": {
    title: "Executive Dashboard",
    description: "Restaurant performance overview and management analytics",
  },
  "/dashboard/sales": {
    title: "Sales Analytics",
    description: "Understand restaurant revenue and order behaviour",
  },
  "/dashboard/profitability": {
    title: "Profitability",
    description: "Product margins based on product-level food cost",
  },
  "/dashboard/wastage": {
    title: "Wastage Register",
    description: "Track quantity-only kitchen wastage by date, session, and master item.",
  },
  "/dashboard/purchases-consumption": {
    title: "Purchases & Consumption",
    description: "Track daily purchases and consumption entries by category.",
  },
  "/dashboard/operating-expenses": {
    title: "Operating Expenses",
    description: "Manage Staff Welfare and Admin Expenses.",
  },
  "/dashboard/menu-cost": {
    title: "Menu Cost",
    description: "Manage product material costs and effective-dated costing.",
  },
  "/dashboard/pl": {
    title: "Profit & Loss",
    description: "Monthly Profit & Loss statement and EBITDA overview.",
  },
  "/dashboard/activity-logs": {
    title: "Activity Log",
    description: "Read-only audit trail of operational and master-data changes.",
  },
  "/dashboard/manpower": {
    title: "Manpower",
    description: "Attendance, department headcount vs. benchmark, and labor-cost estimates.",
  },
  "/dashboard/breakage": {
    title: "Breakage",
    description: "Manual breakage cost by item, reason and department.",
  },
  "/dashboard/reports": {
    title: "Reports",
    description: "Consolidated management report — sales, profitability, wastage, breakage and attendance for the selected period.",
  },
  "/dashboard/master-data": {
    title: "Master Data Management",
    description: "Admin Master Data Management for Departments, Products, Ingredients, Recipes, Breakage Items, and Reasons",
  },
  "/dashboard/mapping": {
    title: "Mapping",
    description: "Petpooja product mapping, material costing, and sales-item issue monitoring.",
  },
  "/dashboard/users": {
    title: "User Management",
    description: "Manage application accounts, system roles, and outlet floor access for your organization.",
  },
  "/dashboard/documentation": {
    title: "User Documentation",
    description: "Standard Operating Procedures and User Guide for Wastage & Preparation.",
  },
};

export function getDashboardRouteMeta(pathname: string): DashboardRouteMeta {
  // Direct match
  if (DASHBOARD_ROUTES_META[pathname]) {
    return DASHBOARD_ROUTES_META[pathname];
  }

  // Prefix match (for nested subroutes if any)
  for (const [route, meta] of Object.entries(DASHBOARD_ROUTES_META)) {
    if (route !== "/dashboard" && (pathname === route || pathname.startsWith(`${route}/`))) {
      return meta;
    }
  }

  return {
    title: "Dashboard",
    description: "Gulmohar Restaurant Analytics & Operations Management",
  };
}


const GLOBAL_DATE_FILTER_ROUTES = [
  "/dashboard",
  "/dashboard/executive",
  "/dashboard/sales",
  "/dashboard/profitability",
  "/dashboard/pl",
  "/dashboard/reports",
  "/dashboard/wastage",
  "/dashboard/breakage",
  "/dashboard/manpower",
] as const;

export function shouldShowGlobalDateFilter(pathname: string): boolean {
  if (pathname === "/dashboard") return true;
  return GLOBAL_DATE_FILTER_ROUTES.some(
    (route) => route !== "/dashboard" && (pathname === route || pathname.startsWith(`${route}/`))
  );
}
