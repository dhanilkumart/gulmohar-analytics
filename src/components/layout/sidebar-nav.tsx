"use client";

import { useEffect, useState } from "react";
import { NAV_GROUPS } from "./nav-items";
import { NavLink } from "./nav-link";
import { canAccessDashboardRoute } from "@/lib/auth/permissions";

/**
 * Filter navigation groups based on the user's active role.
 *
 * Rules:
 * - Admin & Manager (CEO): Full navigation (Main, Operations, Reports, Administration).
 * - Operator: Dedicated Operator Portal only.
 */
export function SidebarNav({
  collapsed,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user?.role) {
          setRole(data.user.role);
        }
      })
      .catch(() => {});
  }, []);

  // Filter groups according to role
  const visibleGroups = NAV_GROUPS.map((group) => {
    if (role === "superuser") {
      return { ...group, items: group.items };
    }
    if (role === "admin" || role === "manager") {
      const items = group.items.filter((item) => !item.hidden);
      return items.length > 0 ? { ...group, items } : null;
    }

    if (role === "operation_manager" || role === "staff") {
      const items = group.items.filter((item) => !item.hidden && canAccessDashboardRoute(role, item.href));
      return items.length > 0 ? { ...group, items } : null;
    }

    if (role === "operator") {
      // Operator portal handled on dedicated screen
      return null;
    }

    return null;
  }).filter(Boolean) as typeof NAV_GROUPS;

  return (
    <nav className="flex flex-col gap-6 px-2">
      {visibleGroups.map((group) => (
        <div key={group.label}>
          {!collapsed ? (
            <p className="text-muted-foreground mb-2 px-3 text-[10px] font-semibold tracking-widest uppercase">
              {group.label}
            </p>
          ) : (
            <div className="bg-sidebar-border mx-3 mb-2 h-px" />
          )}
          <ul className="space-y-1">
            {group.items.map((item) => (
              <li key={item.href}>
                <NavLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
