import { NextResponse } from "next/server";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";
import { getMonthlyPlOverview } from "@/lib/analytics/pl";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    if (user.role !== "superuser" && user.role !== "admin" && user.role !== "manager") {
      return NextResponse.json(
        { error: "Only administrators or managers can view P&L." },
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

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? new Date().toISOString().slice(0, 7);

    const data = await getMonthlyPlOverview(outlet.id, month);
    return NextResponse.json({ success: true, outletName: outlet.name, ...data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load P&L overview.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

