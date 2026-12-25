import { NextResponse } from "next/server";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { canManageMasterData } from "@/lib/auth/permissions";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { SyncLockBusyError, withSyncLock } from "@/lib/petpooja/sync-lock";
import { prisma } from "@/lib/db/client";
import { clampInventoryFromDate } from "@/lib/petpooja/inventory-client";
import {
  syncConsumptionInvoices,
  syncPurchaseInvoices,
  type InventorySyncResult,
} from "@/lib/petpooja/inventory-sync";

const activeSyncLocks = new Set<string>();

function formatTodayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    if (!canManageMasterData(user.role)) {
      return NextResponse.json(
        { error: "Forbidden: Inventory sync requires Admin or Operation Manager role." },
        { status: 403 }
      );
    }

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) {
      return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      target?: "purchases" | "consumption" | "both";
      fromDate?: string;
      toDate?: string;
    };

    const target = body.target ?? "both";
    if (!["purchases", "consumption", "both"].includes(target)) {
      return NextResponse.json({ error: "Invalid sync target." }, { status: 400 });
    }

    const fromDate = clampInventoryFromDate(body.fromDate ?? "01-11-2026");
    const toDate = body.toDate?.trim() || formatTodayDDMMYYYY();

    const lockKey = `${outlet.id}:${target}`;
    if (activeSyncLocks.has(lockKey) || activeSyncLocks.has(`${outlet.id}:both`)) {
      return NextResponse.json(
        { error: "A sync for this outlet and dataset is already in progress." },
        { status: 409 }
      );
    }

    activeSyncLocks.add(lockKey);
    try {
      const databaseUrl = process.env.DATABASE_URL;
      if (!databaseUrl) {
        return NextResponse.json(
          { error: "Database configuration missing." },
          { status: 500 }
        );
      }
      const runSync = async () => {
        const results: InventorySyncResult[] = [];
        const errors: Array<{ set: "purchases" | "consumption"; message: string }> = [];

        if (target === "purchases" || target === "both") {
          try {
            results.push(
              await syncPurchaseInvoices({
                organizationId: user.organizationId,
                outletId: outlet.id,
                fromDate,
                toDate,
              })
            );
          } catch (err) {
            errors.push({
              set: "purchases",
              message: err instanceof Error ? err.message : "Purchase sync failed.",
            });
          }
        }

        if (target === "consumption" || target === "both") {
          try {
            results.push(
              await syncConsumptionInvoices({
                organizationId: user.organizationId,
                outletId: outlet.id,
                fromDate,
                toDate,
              })
            );
          } catch (err) {
            errors.push({
              set: "consumption",
              message: err instanceof Error ? err.message : "Consumption sync failed.",
            });
          }
        }

        if (results.length > 0) {
          invalidateAnalyticsCache(user.organizationId);
        }

        const status = errors.length > 0 && results.length === 0 ? 502 : 200;
        return NextResponse.json(
          {
            success: errors.length === 0,
            fromDate,
            toDate,
            results,
            errors,
          },
          { status }
        );
      };

      return await withSyncLock(databaseUrl, 1800_000, runSync);
    } catch (err) {
      if (err instanceof SyncLockBusyError) {
        return NextResponse.json(
          { error: "A sync for this outlet and dataset is already in progress." },
          { status: 409 }
        );
      }
      throw err;
    } finally {
      activeSyncLocks.delete(lockKey);
    }
  } catch (err) {
    console.error("POST /api/dashboard/petpooja-inventory/sync error:", err);
    return NextResponse.json({ error: "Failed to run inventory sync." }, { status: 500 });
  }
}
