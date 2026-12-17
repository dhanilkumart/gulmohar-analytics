import "server-only";

import { prisma } from "@/lib/db/client";
import { getProductsFromDatabase } from "@/lib/data/products";
import type { SalesScope } from "@/lib/data/sales";
import type { Product, SaleItem } from "@/types";
import { resolveApplicableDishCost, type DishCostEntry } from "./menu-cost";
import { getSaleItemsInRange } from "./sales";
import type { DateRange } from "./date-range";

export interface ProductProfitability {
  productId: string;
  name: string;
  variationName: string | null;
  menuType: string;
  categoryId: string;
  currentMenuPrice: number;
  actualAvgSellingPrice: number;
  quantitySold: number;
  revenue: number;
  unitMaterialCost: number | null;
  foodCost: number | null;
  grossProfitPerItem: number | null;
  /** revenue - foodCost, per business-rules.md's gross food margin definition. Null if foodCost is null. */
  grossMargin: number | null;
  /** grossMargin / revenue * 100, or 0 when revenue is 0. Null if grossMargin is null. */
  marginPercentage: number | null;
  /** foodCost / revenue * 100, or 0 when revenue is 0. Null if foodCost is null. */
  foodCostPercentage: number | null;
  /** True when food cost is recorded and known; false when food cost is null / unknown. */
  isCostKnown: boolean;
}

/** Food cost = sold quantity x product food cost (business-rules.md).
 * Returns null if any product sold has an unknown (null) food cost,
 * strictly preserving financial integrity without assuming zero food cost.
 */
export function getFoodCost(saleItems: SaleItem[], products: Product[]): number | null {
  const foodCostByProduct = new Map(products.map((p) => [p.product_id, p.food_cost]));
  let totalCost = 0;
  for (const item of saleItems) {
    const unitCost = foodCostByProduct.get(item.product_id);
    if (unitCost === null || unitCost === undefined) {
      return null;
    }
    totalCost += item.quantity * unitCost;
  }
  return totalCost;
}

/** Gross food margin = net sales - food cost (business-rules.md).
 * If either netSales or foodCost is null, margin is null.
 */
export function getGrossFoodMargin(netSales: number | null, foodCost: number | null): number | null {
  if (netSales === null || foodCost === null) return null;
  return netSales - foodCost;
}

/**
 * Per-product profitability for a date range: quantity sold, revenue,
 * food cost and gross margin, joined from sale-items + products.
 */
export async function getProductProfitability(
  range: DateRange,
  scope?: SalesScope,
  menuType?: string,
  prefetchedSaleItems?: SaleItem[]
): Promise<ProductProfitability[]> {
  const [saleItemsInRange, products, dbProducts] = await Promise.all([
    prefetchedSaleItems ?? getSaleItemsInRange(range, scope),
    getProductsFromDatabase(scope),
    prisma.product.findMany({
      where: scope?.organizationId ? { organizationId: scope.organizationId } : undefined,
      select: { id: true, productCode: true, menuType: true, variationName: true, defaultSellingPrice: true },
    }),
  ]);

  const dbMetaByKey = new Map(dbProducts.map((p) => [p.productCode || p.id, p]));
  const productsById = new Map(products.map((p) => [p.product_id, p]));
  const productUuids = dbProducts.map((p) => p.id);

  // Load effective-dated material costs from ProductMaterialCost using actual Product.id UUIDs
  const costRows = productUuids.length > 0
    ? await prisma.productMaterialCost.findMany({
        where: { productId: { in: productUuids } },
        select: { productId: true, materialCost: true, effectiveFrom: true, createdAt: true },
      })
    : [];

  const costsByProductId = new Map<string, DishCostEntry[]>();
  for (const row of costRows) {
    const list = costsByProductId.get(row.productId) ?? [];
    list.push({
      materialCost: Number(row.materialCost),
      effectiveFrom: row.effectiveFrom.toISOString().slice(0, 10),
      createdAt: row.createdAt.toISOString(),
    });
    costsByProductId.set(row.productId, list);
  }

  const byProduct = new Map<
    string,
    { quantitySold: number; revenue: number; totalFoodCost: number; hasMissingCost: boolean }
  >();

  for (const item of saleItemsInRange) {
    const product = productsById.get(item.product_id);
    if (!product) continue;

    const existing = byProduct.get(item.product_id) ?? {
      quantitySold: 0,
      revenue: 0,
      totalFoodCost: 0,
      hasMissingCost: false,
    };
    existing.quantitySold += item.quantity;
    existing.revenue += item.amount;

    const meta = dbMetaByKey.get(item.product_id);
    const productUuid = meta?.id ?? item.product_id;
    const unitCost = resolveApplicableDishCost(costsByProductId.get(productUuid) ?? [], item.date);
    if (unitCost === null) {
      existing.hasMissingCost = true;
    } else {
      existing.totalFoodCost += item.quantity * unitCost;
    }

    byProduct.set(item.product_id, existing);
  }

  return Array.from(byProduct.entries())
    .map(([productId, agg]) => {
      const product = productsById.get(productId)!;
      const meta = dbMetaByKey.get(productId);
      const resolvedMenuType = meta?.menuType ?? "NORMAL";
      const isCostKnown = !agg.hasMissingCost;
      const foodCost = isCostKnown ? agg.totalFoodCost : null;
      const grossMargin = getGrossFoodMargin(agg.revenue, foodCost);
      const marginPercentage =
        grossMargin !== null
          ? agg.revenue > 0
            ? (grossMargin / agg.revenue) * 100
            : 0
          : null;
      const foodCostPercentage =
        foodCost !== null
          ? agg.revenue > 0
            ? (foodCost / agg.revenue) * 100
            : 0
          : null;

      return {
        productId,
        name: product.name,
        variationName: meta?.variationName ?? null,
        menuType: resolvedMenuType,
        categoryId: product.category_id,
        currentMenuPrice: meta ? Number(meta.defaultSellingPrice) : product.selling_price,
        actualAvgSellingPrice: agg.quantitySold > 0 ? agg.revenue / agg.quantitySold : 0,
        quantitySold: agg.quantitySold,
        revenue: agg.revenue,
        unitMaterialCost: foodCost !== null && agg.quantitySold > 0 ? foodCost / agg.quantitySold : null,
        foodCost,
        grossProfitPerItem: grossMargin !== null && agg.quantitySold > 0 ? grossMargin / agg.quantitySold : null,
        grossMargin,
        marginPercentage,
        foodCostPercentage,
        isCostKnown,
      };
    })
    .filter((row) => !menuType || menuType === "ALL" || row.menuType === menuType);
}

export function getHighestSellingProducts(rows: ProductProfitability[], limit = 10): ProductProfitability[] {
  return [...rows].sort((a, b) => b.quantitySold - a.quantitySold).slice(0, limit);
}

export function getPriceRevisionCandidates(rows: ProductProfitability[], limit = 10): ProductProfitability[] {
  return rows
    .filter((r) => r.isCostKnown && r.marginPercentage !== null && r.marginPercentage < 30 && r.quantitySold >= 5)
    .sort((a, b) => (a.marginPercentage ?? 0) - (b.marginPercentage ?? 0))
    .slice(0, limit);
}

export async function getUnmappedSalesSummary(range: DateRange, scope: SalesScope) {
  const start = new Date(`${range.from}T00:00:00.000Z`);
  const end = new Date(`${range.to}T00:00:00.000Z`);
  const agg = await prisma.salesOrderItem.aggregate({
    where: {
      productId: null,
      salesOrder: {
        outletId: scope.outletId,
        status: "Success",
        orderDate: { gte: start, lte: end },
      },
    },
    _sum: { totalAmount: true, quantity: true },
    _count: { id: true },
  });

  return {
    unmappedItemCount: agg._count.id,
    unmappedQuantity: Number(agg._sum.quantity ?? 0),
    unmappedRevenue: Number(agg._sum.totalAmount ?? 0),
  };
}

/**
 * Products whose gross margin is negative in the given range (i.e.
 * discounting/costs outweighed revenue). Only products with known costs
 * can be evaluated; uncosted items are excluded.
 */
export function getLossMakingProducts(
  productProfitability: ProductProfitability[]
): ProductProfitability[] {
  return productProfitability
    .filter((p): p is ProductProfitability & { grossMargin: number } => p.grossMargin !== null && p.grossMargin < 0)
    .sort((a, b) => a.grossMargin - b.grossMargin);
}

/** Top `limit` products by gross margin. Uncosted products are excluded. */
export function getHighProfitProducts(
  productProfitability: ProductProfitability[],
  limit = 10
): ProductProfitability[] {
  return productProfitability
    .filter((p): p is ProductProfitability & { grossMargin: number } => p.grossMargin !== null)
    .sort((a, b) => b.grossMargin - a.grossMargin)
    .slice(0, limit);
}

/**
 * High-volume products whose margin percentage is comparatively low.
 * Uncosted products are excluded.
 */
export function getHighSalesLowMarginProducts(
  productProfitability: ProductProfitability[],
  options: { volumePercentile?: number; marginPercentageThreshold?: number } = {}
): ProductProfitability[] {
  const { volumePercentile = 0.75, marginPercentageThreshold = 25 } = options;

  const validProducts = productProfitability.filter(
    (p): p is ProductProfitability & { marginPercentage: number } => p.marginPercentage !== null
  );

  if (validProducts.length === 0) return [];

  const sortedByVolume = [...validProducts].sort(
    (a, b) => a.quantitySold - b.quantitySold
  );
  const cutoffIndex = Math.floor(sortedByVolume.length * volumePercentile);
  const volumeThreshold = sortedByVolume[Math.min(cutoffIndex, sortedByVolume.length - 1)]
    .quantitySold;

  return validProducts
    .filter(
      (p) => p.quantitySold >= volumeThreshold && p.marginPercentage <= marginPercentageThreshold
    )
    .sort((a, b) => b.quantitySold - a.quantitySold);
}

/**
 * Low-volume products whose margin percentage is also comparatively low.
 * Uncosted products are excluded.
 */
export function getLowSalesLowMarginProducts(
  productProfitability: ProductProfitability[],
  options: { volumePercentile?: number; marginPercentageThreshold?: number } = {}
): ProductProfitability[] {
  const { volumePercentile = 0.25, marginPercentageThreshold = 25 } = options;

  const validProducts = productProfitability.filter(
    (p): p is ProductProfitability & { marginPercentage: number } => p.marginPercentage !== null
  );

  if (validProducts.length === 0) return [];

  const sortedByVolume = [...validProducts].sort(
    (a, b) => a.quantitySold - b.quantitySold
  );
  const cutoffIndex = Math.max(Math.ceil(sortedByVolume.length * volumePercentile) - 1, 0);
  const volumeThreshold = sortedByVolume[cutoffIndex].quantitySold;

  return validProducts
    .filter(
      (p) => p.quantitySold <= volumeThreshold && p.marginPercentage <= marginPercentageThreshold
    )
    .sort((a, b) => a.quantitySold - b.quantitySold);
}
