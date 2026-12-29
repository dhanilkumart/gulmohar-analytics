import { NextResponse } from "next/server";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";
import {
  getDailySummaryMonthAnalysis,
  getMonthlyMajorStoreItems,
} from "@/lib/analytics/daily-summary-month-analysis";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    if (!["superuser", "admin", "manager", "operation_manager", "staff"].includes(user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to view month analysis." },
        { status: 403 }
      );
    }

    const outlet = await prisma.outlet.findFirst({
      where: {
        organizationId: user.organizationId,
        code: restaurantConfig.outletCode,
        isActive: true,
      },
      select: { id: true },
    });
    if (!outlet) {
      return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month")?.trim();

    if (month) {
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return NextResponse.json(
          { error: "Invalid month format. Expected YYYY-MM." },
          { status: 400 }
        );
      }
      const result = await getMonthlyMajorStoreItems(outlet.id, month);
      return NextResponse.json(result);
    }

    const result = await getDailySummaryMonthAnalysis(outlet.id);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to load daily summary month analysis:", error);
    return NextResponse.json(
      { error: "Failed to load month analysis." },
      { status: 500 }
    );
  }
}
