import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";
import { getPurchasesConsumptionOverview, monthKeyToRange } from "@/lib/analytics/purchases-expenses";

async function requireAuthorizedUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (user.role !== "admin" && user.role !== "manager") {
    return {
      errorResponse: NextResponse.json(
        { error: "Only administrators or managers can manage purchases and consumption." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? new Date().toISOString().slice(0, 7);

    const data = await getPurchasesConsumptionOverview(user!.organizationId, outlet.id, month);
    return NextResponse.json({ success: true, outletName: outlet.name, ...data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load purchases & consumption.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const body = await request.json();
    const action = String(body?.action ?? "");

    if (action === "create_category") {
      const name = String(body.name ?? "").trim();
      if (!name) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
      const created = await prisma.purchaseConsumptionCategory.create({
        data: { organizationId: user!.organizationId, name, isActive: true },
      });
      return NextResponse.json({ success: true, category: created }, { status: 201 });
    }

    if (action === "update_category") {
      const id = String(body.id ?? "");
      const existing = await prisma.purchaseConsumptionCategory.findFirst({
        where: { id, organizationId: user!.organizationId },
      });
      if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      const updated = await prisma.purchaseConsumptionCategory.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, category: updated });
    }

    if (action === "create_purchase" || action === "create_consumption") {
      const categoryId = String(body.categoryId ?? "");
      const monthKey = String(body.month ?? "");
      const amount = Number(body.amount);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!categoryId) return NextResponse.json({ error: "Category is required." }, { status: 400 });
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }
      const { start } = monthKeyToRange(monthKey);

      const cat = await prisma.purchaseConsumptionCategory.findFirst({
        where: { id: categoryId, organizationId: user!.organizationId },
      });
      if (!cat) return NextResponse.json({ error: "Category not found." }, { status: 404 });

      const data = {
        outletId: outlet.id,
        categoryId,
        month: start,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        notes,
        recordedById: user!.id,
        updatedById: user!.id,
      };

      const created =
        action === "create_purchase"
          ? await prisma.monthlyPurchaseEntry.create({ data })
          : await prisma.monthlyConsumptionEntry.create({ data });

      return NextResponse.json({ success: true, entry: created }, { status: 201 });
    }

    if (action === "update_purchase" || action === "update_consumption") {
      const id = String(body.id ?? "");
      const amount = Number(body.amount);
      const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : undefined;
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }

      if (action === "update_purchase") {
        const existing = await prisma.monthlyPurchaseEntry.findFirst({ where: { id, outletId: outlet.id } });
        if (!existing) return NextResponse.json({ error: "Purchase entry not found." }, { status: 404 });
        const updated = await prisma.monthlyPurchaseEntry.update({
          where: { id },
          data: { amount: new Prisma.Decimal(amount.toFixed(2)), ...(notes !== undefined ? { notes } : {}), updatedById: user!.id },
        });
        return NextResponse.json({ success: true, entry: updated });
      } else {
        const existing = await prisma.monthlyConsumptionEntry.findFirst({ where: { id, outletId: outlet.id } });
        if (!existing) return NextResponse.json({ error: "Consumption entry not found." }, { status: 404 });
        const updated = await prisma.monthlyConsumptionEntry.update({
          where: { id },
          data: { amount: new Prisma.Decimal(amount.toFixed(2)), ...(notes !== undefined ? { notes } : {}), updatedById: user!.id },
        });
        return NextResponse.json({ success: true, entry: updated });
      }
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "An entry for this category and month already exists." }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : "Unable to save changes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

