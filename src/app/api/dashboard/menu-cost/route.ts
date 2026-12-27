import { NextResponse } from "next/server";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/scope";
import { restaurantConfig } from "@/config/restaurant";
import { prisma } from "@/lib/db/client";
import { getMenuCostOverview, recordDishCost } from "@/lib/analytics/menu-cost";

async function requireManagerOrAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (user.role !== "superuser" && user.role !== "admin" && user.role !== "manager") {
    return {
      errorResponse: NextResponse.json(
        { error: "Only administrators or managers can manage menu items and dish costs." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET() {
  try {
    const { user, errorResponse } = await requireManagerOrAdmin();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });
    const data = await getMenuCostOverview(user!.organizationId, outlet.id);
    return NextResponse.json({ success: true, outletName: outlet.name, ...data });
  } catch (error) {
    console.error("[menu-cost GET]", error);
    return NextResponse.json({ error: "Unable to load Menu & Cost Management data." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireManagerOrAdmin();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });
    const body = await request.json();
    const action = body?.action as string | undefined;

    if (action === "create_category") {
      const name = String(body.name ?? "").trim();
      const categoryCode = String(body.categoryCode ?? "").trim() || `CAT-${Date.now().toString().slice(-4)}`;
      if (!name) return NextResponse.json({ error: "Category name is required." }, { status: 400 });

      const created = await prisma.category.create({
        data: {
          organizationId: user!.organizationId,
          categoryCode,
          name,
          displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 0,
          isActive: body.isActive !== false,
        },
      });
      return NextResponse.json({ success: true, category: created }, { status: 201 });
    }

    if (action === "update_category") {
      const id = String(body.id ?? "");
      const existing = await prisma.category.findFirst({ where: { id, organizationId: user!.organizationId } });
      if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });

      const updated = await prisma.category.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, category: updated });
    }

    if (action === "delete_category") {
      const id = String(body.id ?? "");
      const existing = await prisma.category.findFirst({
        where: { id, organizationId: user!.organizationId },
        include: { _count: { select: { products: true } } },
      });
      if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      if (existing._count.products > 0) {
        return NextResponse.json(
          { error: `Cannot delete "${existing.name}" because ${existing._count.products} menu item(s) belong to it. Deactivate it instead.` },
          { status: 409 }
        );
      }
      await prisma.category.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }

    if (action === "create_item" || action === "update_item") {
      const name = String(body.name ?? "").trim();
      const categoryId = String(body.categoryId ?? "");
      const sellingPrice = Number(body.sellingPrice);
      const unit = String(body.unit ?? "portion").trim() || "portion";
      const notes = body.notes ? String(body.notes).trim() : null;
      const petpoojaItemId = body.petpoojaItemId ? String(body.petpoojaItemId).trim() : null;
      const isActive = body.isActive !== false;

      if (!name) return NextResponse.json({ error: "Dish name is required." }, { status: 400 });
      if (!categoryId) return NextResponse.json({ error: "Category is required." }, { status: 400 });
      if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
        return NextResponse.json({ error: "Selling price must be zero or a positive amount." }, { status: 400 });
      }

      const category = await prisma.category.findFirst({ where: { id: categoryId, organizationId: user!.organizationId } });
      if (!category) return NextResponse.json({ error: "Selected category not found." }, { status: 400 });

      if (petpoojaItemId) {
        const conflict = await prisma.outletProductSetting.findFirst({
          where: {
            outletId: outlet.id,
            petpoojaItemId,
            ...(action === "update_item" && body.id ? { productId: { not: String(body.id) } } : {}),
          },
          include: { product: { select: { name: true } } },
        });
        if (conflict) {
          return NextResponse.json(
            { error: `Petpooja ID "${petpoojaItemId}" is already matched to "${conflict.product.name}".` },
            { status: 409 }
          );
        }
      }

      const productCode = String(body.productCode ?? "").trim();
      if (action === "create_item" && !productCode) {
        return NextResponse.json(
          { error: "A valid Petpooja product code (productCode) is required." },
          { status: 400 }
        );
      }

      const saved = await prisma.$transaction(async (tx) => {
        const product =
          action === "create_item"
            ? await tx.product.create({
                data: {
                  organizationId: user!.organizationId,
                  categoryId,
                  productCode,
                  name,
                  defaultSellingPrice: new Prisma.Decimal(sellingPrice.toFixed(2)),
                  unit,
                  notes,
                  isActive,
                },
              })
            : await tx.product.update({
                where: { id: String(body.id) },
                data: {
                  categoryId,
                  name,
                  defaultSellingPrice: new Prisma.Decimal(sellingPrice.toFixed(2)),
                  unit,
                  notes,
                  isActive,
                },
              });

        await tx.outletProductSetting.upsert({
          where: { outletId_productId: { outletId: outlet.id, productId: product.id } },
          create: { outletId: outlet.id, productId: product.id, petpoojaItemId, isAvailable: isActive },
          update: { petpoojaItemId, isAvailable: isActive },
        });

        return product;
      });

      return NextResponse.json({ success: true, product: saved }, { status: action === "create_item" ? 201 : 200 });
    }

    if (action === "assign_mapping") {
      const productId = String(body.productId ?? "");
      const petpoojaItemId = body.petpoojaItemId ? String(body.petpoojaItemId).trim() : null;
      const posItemName = body.posItemName ? String(body.posItemName).trim() : null;

      const product = await prisma.product.findFirst({ where: { id: productId, organizationId: user!.organizationId } });
      if (!product) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });

      if (petpoojaItemId) {
        const conflict = await prisma.outletProductSetting.findFirst({
          where: { outletId: outlet.id, petpoojaItemId, productId: { not: productId } },
          include: { product: { select: { name: true } } },
        });
        if (conflict) {
          return NextResponse.json(
            { error: `Petpooja ID "${petpoojaItemId}" is already matched to "${conflict.product.name}".` },
            { status: 409 }
          );
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.outletProductSetting.upsert({
          where: { outletId_productId: { outletId: outlet.id, productId } },
          create: { outletId: outlet.id, productId, petpoojaItemId },
          update: { petpoojaItemId },
        });

        if (posItemName) {
          await tx.salesOrderItem.updateMany({
            where: {
              itemName: posItemName,
              productId: null,
              salesOrder: { outletId: outlet.id },
            },
            data: { productId },
          });
        }
      });

      return NextResponse.json({ success: true });
    }

    if (action === "record_cost") {
      const created = await recordDishCost({
        organizationId: user!.organizationId,
        productId: String(body.productId ?? ""),
        materialCost: Number(body.materialCost),
        effectiveFrom: String(body.effectiveFrom ?? ""),
        notes: body.notes ? String(body.notes) : null,
        recordedById: user!.id,
      });
      invalidateAnalyticsCache(user!.organizationId);
      return NextResponse.json({ success: true, costRecord: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save changes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

