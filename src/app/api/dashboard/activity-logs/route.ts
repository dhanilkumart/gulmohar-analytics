import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/scope";
import { resolveRestaurantContext } from "@/lib/context/restaurant-context";
import {
  queryActivityLogs,
  resolveActivityVisibility,
} from "@/lib/audit/activity-log";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let outletId: string | null = null;
    try {
      const ctx = await resolveRestaurantContext(user);
      outletId = ctx.outletId;
    } catch {
      outletId = null;
    }

    const visibility = resolveActivityVisibility(user, outletId);
    if (!visibility.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const result = await queryActivityLogs({
      visibility,
      moduleFilter: searchParams.get("module") ?? "all",
      actionFilter: searchParams.get("action") ?? "all",
      actorFilter: searchParams.get("actorId") ?? "all",
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      page: Number(searchParams.get("page") ?? "1"),
      pageSize: Number(searchParams.get("pageSize") ?? "25"),
    });

    return NextResponse.json({
      success: true,
      canFilterByUser: visibility.actorUserId === null,
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load activity logs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
