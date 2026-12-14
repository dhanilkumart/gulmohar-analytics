import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { canManageMasterData, isOwnRecordRequired } from "@/lib/auth/permissions";
import { recordActivity } from "@/lib/audit/activity-log";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { prisma } from "@/lib/db/client";
import { getPurchasesConsumptionOverview, monthKeyToRange } from "@/lib/analytics/purchases-expenses";

async function requireAuthorizedUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (!["admin", "manager", "operation_manager", "staff"].includes(user.role)) {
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
    const { start, endExclusive } = monthKeyToRange(month);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = endExclusive.toISOString().slice(0, 10);

    const [dailyPurchases, dailyConsumption] = await Promise.all([
      prisma.$queryRawUnsafe<
        Array<{ id: string; category_id: string; category_name: string; transaction_date: string; amount: number; notes: string | null }>
      >(
        `SELECT d.id::text, d.category_id::text, c.name AS category_name, d.transaction_date::text, d.amount::float, d.notes
         FROM daily_purchase_entries d
         JOIN purchase_consumption_categories c ON c.id = d.category_id
         WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
         ORDER BY d.transaction_date DESC, d.created_at DESC`,
        outlet.id,
        startStr,
        endStr
      ),
      prisma.$queryRawUnsafe<
        Array<{ id: string; category_id: string; category_name: string; transaction_date: string; amount: number; notes: string | null }>
      >(
        `SELECT d.id::text, d.category_id::text, c.name AS category_name, d.transaction_date::text, d.amount::float, d.notes
         FROM daily_consumption_entries d
         JOIN purchase_consumption_categories c ON c.id = d.category_id
         WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
         ORDER BY d.transaction_date DESC, d.created_at DESC`,
        outlet.id,
        startStr,
        endStr
      ),
    ]);

    return NextResponse.json({
      success: true,
      outletName: outlet.name,
      dailyPurchases,
      dailyConsumption,
      ...data,
    });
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
      if (!canManageMasterData(user!.role)) {
        return NextResponse.json({ error: "Forbidden: Master data management requires Operation Manager or Admin." }, { status: 403 });
      }
      const name = String(body.name ?? "").trim();
      if (!name) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
      const created = await prisma.purchaseConsumptionCategory.create({
        data: { organizationId: user!.organizationId, name, isActive: true },
      });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: "MASTER_DATA",
        entityId: created.id,
        afterData: { name: created.name, isActive: created.isActive },
      });
      return NextResponse.json({ success: true, category: created }, { status: 201 });
    }

    if (action === "update_category") {
      if (!canManageMasterData(user!.role)) {
        return NextResponse.json({ error: "Forbidden: Master data management requires Operation Manager or Admin." }, { status: 403 });
      }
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
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: body.isActive !== undefined && body.name === undefined ? "STATUS_CHANGE" : "UPDATE",
        module: "MASTER_DATA",
        entityId: updated.id,
        beforeData: { name: existing.name, isActive: existing.isActive },
        afterData: { name: updated.name, isActive: updated.isActive },
      });
      return NextResponse.json({ success: true, category: updated });
    }

    if (action === "create_purchase" || action === "create_consumption") {
      const categoryId = String(body.categoryId ?? "");
      const transactionDate = body.transactionDate ? String(body.transactionDate).trim() : "";
      const monthKey = String(body.month ?? "");
      const amount = Number(body.amount);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!categoryId) return NextResponse.json({ error: "Category is required." }, { status: 400 });
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }

      const cat = await prisma.purchaseConsumptionCategory.findFirst({
        where: { id: categoryId, organizationId: user!.organizationId },
      });
      if (!cat) return NextResponse.json({ error: "Category not found." }, { status: 404 });

      if (!transactionDate || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Valid transactionDate (YYYY-MM-DD) is required." }, { status: 400 });
      }
      const table = action === "create_purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
      const inserted = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `INSERT INTO ${table} (outlet_id, category_id, transaction_date, amount, notes, recorded_by_id, updated_by_id)
         VALUES ($1::uuid, $2::uuid, $3::date, $4::numeric, $5, $6::uuid, $6::uuid)
         RETURNING id::text`,
        outlet.id,
        categoryId,
        transactionDate,
        amount,
        notes,
        user!.id
      );
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: action === "create_purchase" ? "PURCHASE" : "CONSUMPTION",
        entityId: inserted[0].id,
        afterData: { categoryId, transactionDate, amount, notes },
      });
      invalidateAnalyticsCache(user!.organizationId, "analytics");
      return NextResponse.json({ success: true, id: inserted[0].id }, { status: 201 });
    }

    if (action === "update_purchase" || action === "update_consumption") {
      const id = String(body.id ?? "").trim();
      const amount = Number(body.amount);
      const transactionDate = body.transactionDate ? String(body.transactionDate).trim() : null;
      const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : null;
      if (!id) return NextResponse.json({ error: "Entry ID is required." }, { status: 400 });
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }
      if (transactionDate && !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Invalid transactionDate format (YYYY-MM-DD)." }, { status: 400 });
      }

      const table = action === "update_purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
      if (isOwnRecordRequired(user!.role)) {
        const ownerRows = await prisma.$queryRawUnsafe<Array<{ recorded_by_id: string | null }>>(
          `SELECT recorded_by_id::text FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid LIMIT 1`,
          id,
          outlet.id
        );
        if (ownerRows.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
        if (ownerRows[0].recorded_by_id !== user!.id) {
          return NextResponse.json({ error: "Forbidden: Staff can only edit their own entries." }, { status: 403 });
        }
      }
      const updated = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `UPDATE ${table}
         SET amount = $1::numeric,
             transaction_date = COALESCE($2::date, transaction_date),
             notes = COALESCE($3, notes),
             updated_by_id = $4::uuid,
             updated_at = NOW()
         WHERE id = $5::uuid AND outlet_id = $6::uuid
         RETURNING id::text`,
        amount,
        transactionDate,
        notes,
        user!.id,
        id,
        outlet.id
      );
      if (updated.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "UPDATE",
        module: action === "update_purchase" ? "PURCHASE" : "CONSUMPTION",
        entityId: updated[0].id,
        afterData: { amount, transactionDate, notes },
      });
      invalidateAnalyticsCache(user!.organizationId, "analytics");
      return NextResponse.json({ success: true, id: updated[0].id });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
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
    const type = String(searchParams.get("type") ?? "").trim();
    if (!id || (type !== "purchase" && type !== "consumption")) {
      return NextResponse.json({ error: "Valid id and type (purchase|consumption) are required." }, { status: 400 });
    }

    const table = type === "purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
    if (isOwnRecordRequired(user!.role)) {
      const ownerRows = await prisma.$queryRawUnsafe<Array<{ recorded_by_id: string | null }>>(
        `SELECT recorded_by_id::text FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid LIMIT 1`,
        id,
        outlet.id
      );
      if (ownerRows.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
      if (ownerRows[0].recorded_by_id !== user!.id) {
        return NextResponse.json({ error: "Forbidden: Staff can only delete their own entries." }, { status: 403 });
      }
    }
    const deleted = await prisma.$executeRawUnsafe(
      `DELETE FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid`,
      id,
      outlet.id
    );
    if (deleted === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    await recordActivity(prisma, {
      organizationId: user!.organizationId,
      outletId: outlet.id,
      actorUserId: user!.id,
      actorRole: user!.role,
      action: "DELETE",
      module: type === "purchase" ? "PURCHASE" : "CONSUMPTION",
      entityId: id,
    });
    invalidateAnalyticsCache(user!.organizationId, "analytics");
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete entry.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

