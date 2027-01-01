"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, ShieldCheck, Store } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { restaurantConfig } from "@/config/restaurant";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserInfo {
  username: string;
  displayName: string;
  role: "superuser" | "admin" | "manager" | "operator";
  assignedOutlets: {
    id: string;
    code: string;
    name: string;
    city: string;
  }[];
}

export function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Logged out successfully");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Logout failed. Please try again.");
    }
  };

  const roleLabel = user
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "User";

  const outletLabel =
    user?.role === "superuser" || user?.role === "admin" || user?.role === "manager"
      ? "All Outlets (Consolidated)"
      : user?.assignedOutlets?.[0]?.code || "Assigned Outlet";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="bg-card h-auto min-w-0 gap-2.5 rounded-xl py-1.5 pr-2 pl-1.5 sm:pr-3 border-border"
        >
          <span className="bg-primary/10 text-primary grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold">
            {restaurantConfig.brandInitials}
          </span>
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block truncate text-xs font-semibold">
              {user?.displayName || "Account"}
            </span>
            <span className="text-muted-foreground block truncate text-[11px] font-normal">
              {roleLabel}
            </span>
          </span>
          <ChevronDown className="text-muted-foreground hidden sm:block h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 rounded-2xl border border-border/60 bg-white p-2 shadow-[0_12px_36px_rgba(15,23,42,0.08)]"
      >
        <DropdownMenuLabel className="px-3 py-2.5">
          <span className="block text-sm font-semibold text-foreground">
            {user?.displayName || "Authenticated"}
          </span>
          <span className="mt-1.5 flex items-center gap-2 text-xs font-normal text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Role: <strong className="font-medium capitalize text-foreground">{user?.role || "Staff"}</strong>
            </span>
          </span>
          <span className="mt-1 flex items-center gap-2 text-[11px] font-normal text-muted-foreground">
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{outletLabel}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1.5 bg-border/60" />
        <DropdownMenuItem
          variant="destructive"
          className="cursor-pointer gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-destructive focus:bg-destructive/10 focus:text-destructive"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
