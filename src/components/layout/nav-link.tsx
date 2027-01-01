"use client";

import Link, { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

function NavLinkContent({
  item,
  collapsed,
}: {
  item: NavItem;
  collapsed?: boolean;
}) {
  const { pending } = useLinkStatus();
  const Icon = item.icon;

  return (
    <>
      <Icon className={cn("size-[18px] shrink-0", pending && "opacity-75")} />
      {!collapsed ? (
        <>
          <span className="truncate">{item.label}</span>
          {pending ? (
            <Loader2
              aria-hidden="true"
              className="ml-auto size-3.5 shrink-0 animate-spin opacity-70"
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

export function NavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isActive =
    item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);

  // Carry the current query string (global date-range/comparison + any
  // other params) across navigation, so switching pages from the sidebar
  // never resets the selected reporting period.
  const query = searchParams.toString();
  const href = query ? `${item.href}?${query}` : item.href;

  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        isActive
          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[var(--shadow-card)]"
          : "text-sidebar-foreground hover:bg-sidebar-accent",
        collapsed && "justify-center px-0"
      )}
    >
      <NavLinkContent item={item} collapsed={collapsed} />
    </Link>
  );
}
