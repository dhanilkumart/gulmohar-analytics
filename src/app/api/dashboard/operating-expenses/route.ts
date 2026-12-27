import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { canManageMasterData, isOwnRecordRequired } from "@/lib/auth/permissions";
import { recordActivity } from "@/lib/audit/activity-log";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { prisma } from "@/lib/db/client";
import { getOperatingExpensesOverview } from "@/lib/analytics/purchases-expenses";

async function requireAuthorizedUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (!["superuser", "admin", "manager", "operation_manager", "staff"].includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Only administrators or managers can manage operating expenses." },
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

    const data = await getOperatingExpensesOverview(user!.organizationId, outlet.id, month);
    return NextResponse.json({ success: true, outletName: outlet.name, ...data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load operating expenses.";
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
      if (!canManageMasterData(user!.role)) {
        return NextResponse.json({ error: "Forbidden: Master data management requires Operation Manager or Admin." }, { status: 403 });
      }
      const name = String(body.name ?? "").trim();
      if (!name) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
      const group = body.group === "STAFF_WELFARE" ? "STAFF_WELFARE" : "ADMIN_EXPENSE";
      const created = await prisma.expenseCategory.create({
        data: { organizationId: user!.organizationId, name, group, isActive: true },
      });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: "MASTER_DATA",
        entityId: created.id,
        afterData: { name: created.name, group: created.group, isActive: created.isActive },
      });
      return NextResponse.json({ success: true, category: created }, { status: 201 });
    }

    if (action === "update_category") {
      const id = String(body.id ?? "");
      const existing = await prisma.expenseCategory.findFirst({
        where: { id, organizationId: user!.organizationId },
      });
      if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      const updated = await prisma.expenseCategory.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, category: updated });
    }

    if (action === "create_expense" || action === "update_expense") {
      const categoryId = String(body.categoryId ?? "");
      const expenseDateStr = String(body.expenseDate ?? "");
      const amount = Number(body.amount);
      const description = body.description ? String(body.description).trim() : null;
      const referenceNo = body.referenceNo ? String(body.referenceNo).trim() : null;

      if (!categoryId) return NextResponse.json({ error: "Expense category is required." }, { status: 400 });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDateStr)) {
        return NextResponse.json({ error: "Expense date must be YYYY-MM-DD." }, { status: 400 });
      }
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }

      const cat = await prisma.expenseCategory.findFirst({
        where: { id: categoryId, organizationId: user!.organizationId },
      });
      if (!cat) return NextResponse.json({ error: "Expense category not found." }, { status: 404 });

      const expenseDate = new Date(`${expenseDateStr}T00:00:00.000Z`);

      if (action === "create_expense") {
        const created = await prisma.operatingExpenseEntry.create({
          data: {
            outletId: outlet.id,
            categoryId,
            expenseDate,
            amount: new Prisma.Decimal(amount.toFixed(2)),
            description,
            referenceNo,
            source: "MANUAL",
            recordedById: user!.id,
            updatedById: user!.id,
          },
        });
        await recordActivity(prisma, {
          organizationId: user!.organizationId,
          outletId: outlet.id,
          actorUserId: user!.id,
          actorRole: user!.role,
          action: "CREATE",
          module: "EXPENSE",
          entityId: created.id,
          afterData: {
            categoryId: created.categoryId,
            amount: Number(created.amount),
            expenseDate: created.expenseDate.toISOString().slice(0, 10),
          },
        });
        invalidateAnalyticsCache(user!.organizationId, "analytics");
        return NextResponse.json({ success: true, expense: created }, { status: 201 });
      } else {
        const id = String(body.id ?? "");
        const existing = await prisma.operatingExpenseEntry.findFirst({ where: { id, outletId: outlet.id } });
        if (!existing) return NextResponse.json({ error: "Expense entry not found." }, { status: 404 });
        if (isOwnRecordRequired(user!.role) && existing.recordedById !== user!.id) {
          return NextResponse.json({ error: "Forbidden: Staff can only edit their own expense entries." }, { status: 403 });
        }
        const updated = await prisma.operatingExpenseEntry.update({
          where: { id },
          data: {
            categoryId,
            expenseDate,
            amount: new Prisma.Decimal(amount.toFixed(2)),
            description,
            referenceNo,
            updatedById: user!.id,
          },
        });
        await recordActivity(prisma, {
          organizationId: user!.organizationId,
          outletId: outlet.id,
          actorUserId: user!.id,
          actorRole: user!.role,
          action: "UPDATE",
          module: "EXPENSE",
          entityId: updated.id,
          beforeData: {
            categoryId: existing.categoryId,
            amount: Number(existing.amount),
            expenseDate: existing.expenseDate.toISOString().slice(0, 10),
          },
          afterData: {
            categoryId: updated.categoryId,
            amount: Number(updated.amount),
            expenseDate: updated.expenseDate.toISOString().slice(0, 10),
          },
        });
        invalidateAnalyticsCache(user!.organizationId, "analytics");
        return NextResponse.json({ success: true, expense: updated });
      }
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A category with this name already exists." }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : "Unable to save changes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}


export async function DELETE(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") ?? "").trim();
    if (!id) return NextResponse.json({ error: "Expense entry ID is required." }, { status: 400 });

    const existing = await prisma.operatingExpenseEntry.findFirst({
      where: { id, outletId: outlet.id },
      select: { id: true, recordedById: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Expense entry not found for this outlet." }, { status: 404 });
    }
    if (isOwnRecordRequired(user!.role) && existing.recordedById !== user!.id) {
      return NextResponse.json({ error: "Forbidden: Staff can only delete their own expense entries." }, { status: 403 });
    }

        await prisma.operatingExpenseEntry.delete({ where: { id: existing.id } });
    await recordActivity(prisma, {
      organizationId: user!.organizationId,
      outletId: outlet.id,
      actorUserId: user!.id,
      actorRole: user!.role,
      action: "DELETE",
      module: "EXPENSE",
      entityId: existing.id,
    });
    invalidateAnalyticsCache(user!.organizationId, "analytics");
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete expense entry.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
