import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  History,
  LayoutDashboard,
  TrendingUp,
  HandCoins,
  Trash2,
  Users,
  UserCheck,
  GaugeCircle,
  FileBarChart2,
  Database,
  Link2,
  ReceiptText,
  UtensilsCrossed,
  ShoppingBag,
  Wallet,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  hidden?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Grouped sidebar navigation, adapted from the Lovable UI shell's
 * `NAV_GROUPS` (gulmohar-analytics-ui/src/components/app/app-shell.tsx).
 * Routes point at the existing Next.js App Router paths under
 * `/dashboard` — the route structure itself is unchanged.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Main",
    items: [
      { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
      { label: "Executive Dashboard", href: "/dashboard", icon: LayoutDashboard, hidden: true },
      { label: "Sales Analytics", href: "/dashboard/sales", icon: TrendingUp },
      { label: "Orders", href: "/orders", icon: ReceiptText },
      { label: "Profitability", href: "/dashboard/profitability", icon: HandCoins },
      { label: "P&L Overview", href: "/dashboard/pl", icon: FileBarChart2 },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Purchases & Consumption", href: "/dashboard/purchases-consumption", icon: ShoppingBag },
      { label: "Operating Expenses", href: "/dashboard/operating-expenses", icon: Wallet },
      { label: "Wastage & Preparation", href: "/dashboard/wastage", icon: Trash2 },
      { label: "Manpower", href: "/dashboard/manpower", icon: Users, hidden: true },
      { label: "Breakage", href: "/dashboard/breakage", icon: GaugeCircle },
      { label: "Activity Log", href: "/dashboard/activity-logs", icon: History },
    ],
  },
  {
    label: "Reports",
    items: [{ label: "Reports", href: "/dashboard/reports", icon: FileBarChart2, hidden: true }],
  },
  {
    label: "Administration",
    items: [
      { label: "Menu & Cost Management", href: "/dashboard/menu-cost", icon: UtensilsCrossed },
      { label: "Master Data", href: "/dashboard/master-data", icon: Database },
      { label: "Mapping", href: "/dashboard/mapping", icon: Link2 },
      { label: "User Management", href: "/dashboard/users", icon: UserCheck },
    ],
  },
];
