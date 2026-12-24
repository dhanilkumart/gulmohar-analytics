import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";

export interface DishCostEntry {
  materialCost: number;
  effectiveFrom: string; // YYYY-MM-DD
  createdAt: string;
}

/**
 * Selects the applicable dish cost for a given sales date (YYYY-MM-DD).
 * Returns null if no cost is effective on or before targetDate (never coerces to 0).
 */
export function resolveApplicableDishCost(
  costs: DishCostEntry[],
  targetDate: string
): number | null {
  const eligible = costs
    .filter((c) => c.effectiveFrom <= targetDate)
    .sort((a, b) => {
      if (a.effectiveFrom !== b.effectiveFrom) {
        return b.effectiveFrom.localeCompare(a.effectiveFrom);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  return eligible.length > 0 ? eligible[0].materialCost : null;
}

export function todayIstDateString(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export async function getMenuCostOverview(organizationId: string, outletId: string) {
  const today = todayIstDateString();

  const [products, categories, outletSettings, costRecords, unmatchedPosGroups] = await Promise.all([
    prisma.product.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        productCode: true,
        menuType: true,
        categoryId: true,
        defaultSellingPrice: true,
        unit: true,
        notes: true,
        isActive: true,
        foodCost: true,
        category: { select: { id: true, name: true, isActive: true } },
      },
      orderBy: [{ name: "asc" }],
    }),
    prisma.category.findMany({
      where: { organizationId },
      select: {
        id: true,
        categoryCode: true,
        name: true,
        displayOrder: true,
        isActive: true,
        _count: { select: { products: true } },
      },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    prisma.outletProductSetting.findMany({
      where: { outletId },
      select: {
        id: true,
        productId: true,
        petpoojaItemId: true,
        priceOverride: true,
        isAvailable: true,
      },
    }),
    prisma.productMaterialCost.findMany({
      where: { organizationId },
      include: {
        product: { select: { name: true, productCode: true } },
        recordedBy: { select: { displayName: true, username: true } },
      },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    }),
    prisma.salesOrderItem.groupBy({
      by: ["itemName"],
      where: {
        productId: null,
        salesOrder: { outletId },
      },
      _count: { id: true },
      _sum: { quantity: true },
      orderBy: { _count: { id: "desc" } },
      take: 200,
    }),
  ]);

  const settingByProductId = new Map(outletSettings.map((s) => [s.productId, s]));
  const costsByProductId = new Map<string, DishCostEntry[]>();
  for (const c of costRecords) {
    const list = costsByProductId.get(c.productId) ?? [];
    list.push({
      materialCost: Number(c.materialCost),
      effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
      createdAt: c.createdAt.toISOString(),
    });
    costsByProductId.set(c.productId, list);
  }

  let activeMenuItems = 0;
  let inactiveMenuItems = 0;
  let itemsMatchedWithPetpooja = 0;
  let dishesWithCostAdded = 0;
  let dishesMissingCost = 0;
  let itemsWithoutCategory = 0;

  const menuItems = products.map((p) => {
    if (p.isActive) activeMenuItems++;
    else inactiveMenuItems++;

    if (!p.categoryId || !p.category) itemsWithoutCategory++;

    const setting = settingByProductId.get(p.id);
    if (setting?.petpoojaItemId) itemsMatchedWithPetpooja++;

    const currentCost = resolveApplicableDishCost(costsByProductId.get(p.id) ?? [], today);
    if (currentCost !== null) dishesWithCostAdded++;
    else dishesMissingCost++;

    return {
      id: p.id,
      name: p.name,
      productCode: p.productCode,
      menuType: p.menuType,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      sellingPrice: Number(p.defaultSellingPrice),
      unit: p.unit,
      notes: p.notes,
      isActive: p.isActive,
      petpoojaItemId: setting?.petpoojaItemId ?? null,
      currentCost,
    };
  });

  const unmatchedPosItems = unmatchedPosGroups.map((g) => ({
    itemName: g.itemName,
    orderLineCount: g._count.id,
    totalQuantity: Number(g._sum.quantity ?? 0),
  }));

  const costHistory = costRecords.map((c) => ({
    id: c.id,
    productId: c.productId,
    dishName: c.product.name,
    productCode: c.product.productCode,
    previousCost: c.previousCost !== null ? Number(c.previousCost) : null,
    newCost: Number(c.materialCost),
    effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
    recordedAt: c.createdAt.toISOString(),
    recordedBy: c.recordedBy?.displayName ?? c.recordedBy?.username ?? "System",
    notes: c.notes,
  }));

  return {
    summary: {
      totalMenuItems: products.length,
      activeMenuItems,
      inactiveMenuItems,
      itemsMatchedWithPetpooja,
      itemsNeedingMatching: unmatchedPosItems.length,
      dishesWithCostAdded,
      dishesMissingCost,
      itemsWithoutCategory,
    },
    menuItems,
    categories: categories.map((c) => ({
      id: c.id,
      categoryCode: c.categoryCode,
      name: c.name,
      displayOrder: c.displayOrder,
      isActive: c.isActive,
      dishCount: c._count.products,
    })),
    unmatchedPosItems,
    costHistory,
  };
}

export async function recordDishCost(params: {
  organizationId: string;
  productId: string;
  materialCost: number;
  effectiveFrom: string;
  notes?: string | null;
  recordedById: string;
}) {
  if (!Number.isFinite(params.materialCost) || params.materialCost < 0) {
    throw new Error("Dish cost must be zero or a positive amount.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.effectiveFrom)) {
    throw new Error("Starting date must be in YYYY-MM-DD format.");
  }
  const effectiveDate = new Date(`${params.effectiveFrom}T00:00:00.000Z`);
  if (!Number.isFinite(+effectiveDate) || effectiveDate.toISOString().slice(0, 10) !== params.effectiveFrom) {
    throw new Error("Invalid starting date.");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: params.productId, organizationId: params.organizationId },
      select: { id: true, foodCost: true },
    });
    if (!product) {
      throw new Error("Menu item not found.");
    }

    const existingCosts = await tx.productMaterialCost.findMany({
      where: { productId: product.id, organizationId: params.organizationId },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    });

    const today = todayIstDateString();
    const currentApplicable = resolveApplicableDishCost(
      existingCosts.map((c) => ({
        materialCost: Number(c.materialCost),
        effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
        createdAt: c.createdAt.toISOString(),
      })),
      today
    );

    const created = await tx.productMaterialCost.create({
      data: {
        organizationId: params.organizationId,
        productId: product.id,
        materialCost: new Prisma.Decimal(params.materialCost.toFixed(2)),
        previousCost: currentApplicable !== null ? new Prisma.Decimal(currentApplicable.toFixed(2)) : product.foodCost,
        effectiveFrom: effectiveDate,
        notes: params.notes?.trim() || null,
        recordedById: params.recordedById,
      },
    });

    const updatedApplicable = resolveApplicableDishCost(
      [
        ...existingCosts.map((c) => ({
          materialCost: Number(c.materialCost),
          effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
          createdAt: c.createdAt.toISOString(),
        })),
        {
          materialCost: params.materialCost,
          effectiveFrom: params.effectiveFrom,
          createdAt: created.createdAt.toISOString(),
        },
      ],
      today
    );

    if (updatedApplicable !== null) {
      await tx.product.update({
        where: { id: product.id },
        data: { foodCost: new Prisma.Decimal(updatedApplicable.toFixed(2)) },
      });
    }

    return created;
  });
}

