import "server-only";

import { prisma } from "@/lib/db/client";
import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";
import { getOperationalContributionForRange, type OperationalContributionForRange } from "./summary";
import { getSalesTrend, getOrdersTrend } from "./sales";
import { getProductProfitability, getUnmappedSalesSummary } from "./profitability";
import { getCategoriesFromDatabase } from "@/lib/data/categories";
import { resolveTrendGranularity, type TrendGranularity } from "./date-range";
import { type DishCostEntry } from "./menu-cost";
import {
  computeCategoryMaterialCosts,
  type SoldCategoryItemRow,
} from "./category-sales-margin";

export { computeCategoryMaterialCosts, type SoldCategoryItemRow };

export interface CategorySalesRow {
  categoryId: string;
  categoryName: string;
  quantity: number;
  amount: number;
  materialCost?: number;
  margin?: number;
  missingCostCount?: number;
}

export interface Tier2SalesAnalysisData {
  trend: { period: string; netSales: number; orderCount: number }[];
  granularity: TrendGranularity;
  categories: CategorySalesRow[];
}

export function aggregateCategorySales(
  products: { categoryId: string; quantitySold: number; revenue: number }[],
  categoryNameById: Map<string, string>,
  unmapped?: { unmappedItemCount: number; unmappedQuantity: number; unmappedRevenue: number }
): CategorySalesRow[] {
  const byCategory = new Map<string, { quantity: number; amount: number }>();

  for (const p of products) {
    const existing = byCategory.get(p.categoryId) ?? { quantity: 0, amount: 0 };
    existing.quantity += p.quantitySold;
    existing.amount += p.revenue;
    byCategory.set(p.categoryId, existing);
  }

  const rows: CategorySalesRow[] = Array.from(byCategory.entries()).map(([categoryId, agg]) => ({
    categoryId,
    categoryName: categoryNameById.get(categoryId) ?? categoryId,
    quantity: agg.quantity,
    amount: agg.amount,
  }));

  if (unmapped && unmapped.unmappedItemCount > 0 && (unmapped.unmappedQuantity > 0 || unmapped.unmappedRevenue > 0)) {
    rows.push({
      categoryId: "__uncategorized__",
      categoryName: "Uncategorized",
      quantity: unmapped.unmappedQuantity,
      amount: unmapped.unmappedRevenue,
    });
  }

  return rows.sort((a, b) => b.amount - a.amount);
}

export async function getTier2SalesAnalysisData(
  range: DateRange,
  scope: SalesScope
): Promise<Tier2SalesAnalysisData> {
  const scopeFilter = scope.outletId
    ? `AND so.outlet_id = $3::uuid`
    : `AND o.organization_id = $3::uuid`;
  const scopeParam = scope.outletId ?? scope.organizationId;

  const [salesTrend, ordersTrend, productProfitability, categories, unmappedSummary, soldItems] =
    await Promise.all([
      getSalesTrend(range, undefined, scope),
      getOrdersTrend(range, undefined, scope),
      getProductProfitability(range, scope),
      getCategoriesFromDatabase(scope),
      getUnmappedSalesSummary(range, scope),
      prisma.$queryRawUnsafe<
        Array<{
          categoryId: string;
          productId: string;
          orderDate: string;
          quantity: number;
        }>
      >(
        `SELECT COALESCE(p.category_id::text, '__uncategorized__') AS "categoryId",
                soi.product_id::text AS "productId",
                so.order_date::text AS "orderDate",
                COALESCE(SUM(soi.quantity), 0)::float8 AS quantity
         FROM sales_order_items soi
         JOIN sales_orders so ON so.id = soi.sales_order_id
         JOIN outlets o ON o.id = so.outlet_id
         LEFT JOIN products p ON p.id = soi.product_id
         WHERE so.order_date >= $1::date
           AND so.order_date <= $2::date
           AND so.status = 'Success'
           AND soi.product_id IS NOT NULL
           ${scopeFilter}
         GROUP BY COALESCE(p.category_id::text, '__uncategorized__'), soi.product_id, so.order_date`,
        range.from,
        range.to,
        scopeParam
      ),
    ]);

  const distinctProductIds = Array.from(new Set(soldItems.map((i) => i.productId)));
  const costRows =
    distinctProductIds.length > 0
      ? await prisma.productMaterialCost.findMany({
          where: { productId: { in: distinctProductIds } },
          select: {
            productId: true,
            materialCost: true,
            effectiveFrom: true,
            createdAt: true,
          },
        })
      : [];

  const costsByProductId = new Map<string, DishCostEntry[]>();
  for (const c of costRows) {
    const list = costsByProductId.get(c.productId) ?? [];
    list.push({
      materialCost: Number(c.materialCost),
      effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
      createdAt: c.createdAt.toISOString(),
    });
    costsByProductId.set(c.productId, list);
  }

  const materialCostsByCategory = computeCategoryMaterialCosts(soldItems, costsByProductId);

  const ordersByPeriod = new Map(ordersTrend.map((p) => [p.period, p.orderCount]));
  const trend = salesTrend.map((p) => ({
    period: p.period,
    netSales: p.netSales,
    orderCount: ordersByPeriod.get(p.period) ?? 0,
  }));

  const categoryNameById = new Map(categories.map((c) => [c.category_id, c.name]));
  const baseCategories = aggregateCategorySales(
    productProfitability,
    categoryNameById,
    unmappedSummary
  );

  const categoriesWithMargin: CategorySalesRow[] = baseCategories.map((row) => {
    const costInfo = materialCostsByCategory.get(row.categoryId);
    const materialCost = costInfo?.materialCost ?? 0;
    const missingCostCount = costInfo?.missingCostCount ?? 0;
    const margin = Number((row.amount - materialCost).toFixed(2));
    return {
      ...row,
      materialCost,
      margin,
      missingCostCount,
    };
  });

  return {
    trend,
    granularity: resolveTrendGranularity(range),
    categories: categoriesWithMargin,
  };
}

export interface DailySparkPoint {
  date: string;
  value: number;
}

export interface AnalyticsKpiDashboardData {
  range: DateRange;
  // 1. Total Sales (Successful, GST-inclusive)
  totalSales: number;
  // 2. Net Sales (Successful, GST-exclusive)
  netSales: number;
  // 3. Net Orders (Successful count)
  netOrders: number;
  // 4. Total Pax (Recorded guest counts on successful orders)
  totalPax: number | null;
  paxRecordedOrders: number;
  // 5. APC (Total Sales / Total Pax)
  apc: number | null;
  // 6. Average Order Value (Total Sales / Net Orders)
  aov: number | null;
  // 6. Average Sales (Total Sales / inclusive calendar days)
  averageSales: number | null;
  calendarDays: number;
  // 7. Total Purchases
  totalPurchases: number | null;
  purchaseEntryCount: number;
  // 8. Total Consumption
  totalConsumption: number | null;
  consumptionEntryCount: number;
  // 9. Estimated Contribution
  contribution: OperationalContributionForRange;
  // 10. Cancelled Invoice Value
  cancelledInvoiceValue: number;
  cancelledOrderCount: number;
  // Complimentary Value (excluded from realized sales)
  complimentaryValue: number;
  complimentaryOrderCount: number;
  // Tax, Discount & Charges breakdown for sidebars
  totalTax: number;
  totalDiscount: number;
  otherChargesAndRoundOff: number;
  // Sparkline series
  sparklines: {
    totalSales: DailySparkPoint[];
    netSales: DailySparkPoint[];
    netOrders: DailySparkPoint[];
    totalPax: DailySparkPoint[];
    apc: DailySparkPoint[];
    aov: DailySparkPoint[];
    cancelled: DailySparkPoint[];
  };
}

function monthKeysInRange(range: DateRange): string[] {
  const keys: string[] = [];
  const [startY, startM] = range.from.slice(0, 7).split("-").map(Number);
  const [endY, endM] = range.to.slice(0, 7).split("-").map(Number);
  let y = startY;
  let m = startM;
  while (y < endY || (y === endY && m <= endM)) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return keys;
}

export function countInclusiveCalendarDays(range: DateRange): number {
  const start = new Date(`${range.from}T00:00:00.000Z`);
  const end = new Date(`${range.to}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export async function getAnalyticsKpiDashboardData(
  range: DateRange,
  scope: SalesScope
): Promise<AnalyticsKpiDashboardData> {
  const start = new Date(`${range.from}T00:00:00.000Z`);
  const end = new Date(`${range.to}T00:00:00.000Z`);
  const monthStart = new Date(`${range.from.slice(0, 7)}-01T00:00:00.000Z`);
  const monthEnd = new Date(`${range.to.slice(0, 7)}-01T00:00:00.000Z`);

  const [orders, purchaseAgg, consumptionAgg, contribution] = await Promise.all([
    prisma.salesOrder.findMany({
      where: {
        outletId: scope.outletId,
        orderDate: { gte: start, lte: end },
      },
      select: {
        orderDate: true,
        status: true,
        totalAmount: true,
        coreTotal: true,
        taxTotal: true,
        discountTotal: true,
        deliveryCharges: true,
        containerCharges: true,
        serviceCharge: true,
        roundOff: true,
        noOfPersons: true,
      },
      orderBy: { orderDate: "asc" },
    }),
    prisma.$queryRawUnsafe<Array<{ total: number | null; cnt: number }>>(
      `SELECT COALESCE(SUM(total), 0)::float AS total, COALESCE(SUM(cnt), 0)::int AS cnt FROM (
         SELECT COALESCE(SUM(total), 0)::float AS total, COUNT(*)::int AS cnt
         FROM petpooja_purchase_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date >= $2::date
           AND invoice_date <= $3::date
           AND (status IS NULL OR LOWER(status) <> 'cancelled')
         UNION ALL
         SELECT COALESCE(SUM(amount), 0)::float AS total, COUNT(*)::int AS cnt
         FROM daily_purchase_entries
         WHERE outlet_id = $1::uuid
           AND transaction_date >= $2::date
           AND transaction_date <= $3::date
       ) p`,
      scope.outletId,
      range.from,
      range.to
    ).then((r) => ({ _sum: { amount: r[0]?.cnt ? r[0].total : null }, _count: r[0]?.cnt ?? 0 })),
    prisma.$queryRawUnsafe<Array<{ total: number | null; cnt: number }>>(
      `SELECT COALESCE(SUM(total), 0)::float AS total, COALESCE(SUM(cnt), 0)::int AS cnt FROM (
         SELECT COALESCE(SUM(invoice_total), 0)::float AS total, COUNT(*)::int AS cnt
         FROM petpooja_consumption_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date >= $2::date
           AND invoice_date <= $3::date
           AND (raw_payload IS NULL OR raw_payload->>'action_status' IS NULL OR LOWER(raw_payload->>'action_status') <> 'cancelled')
         UNION ALL
         SELECT COALESCE(SUM(amount), 0)::float AS total, COUNT(*)::int AS cnt
         FROM daily_consumption_entries
         WHERE outlet_id = $1::uuid
           AND transaction_date >= $2::date
           AND transaction_date <= $3::date
       ) c`,
      scope.outletId,
      range.from,
      range.to
    ).then((r) => ({ _sum: { amount: r[0]?.cnt ? r[0].total : null }, _count: r[0]?.cnt ?? 0 })),
    getOperationalContributionForRange(range, scope),
  ]);

  let totalSales = 0;
  let netSales = 0;
  let netOrders = 0;
  let totalPax = 0;
  let paxRecordedOrders = 0;
  let totalTax = 0;
  let totalDiscount = 0;
  let otherChargesAndRoundOff = 0;
  let cancelledInvoiceValue = 0;
  let cancelledOrderCount = 0;
  let complimentaryValue = 0;
  let complimentaryOrderCount = 0;

  const byDay = new Map<
    string,
    { totalSales: number; netSales: number; netOrders: number; pax: number; cancelled: number }
  >();

  for (const order of orders) {
    const day = order.orderDate.toISOString().slice(0, 10);
    const bucket = byDay.get(day) ?? {
      totalSales: 0,
      netSales: 0,
      netOrders: 0,
      pax: 0,
      cancelled: 0,
    };

    const grossIncl = Number(order.totalAmount ?? 0);
    const coreExcl = Number(order.coreTotal ?? 0);

    if (order.status === "Success") {
      totalSales += grossIncl;
      netSales += coreExcl;
      netOrders += 1;
      totalTax += Number(order.taxTotal ?? 0);
      totalDiscount += Number(order.discountTotal ?? 0);
      otherChargesAndRoundOff +=
        Number(order.deliveryCharges ?? 0) +
        Number(order.containerCharges ?? 0) +
        Number(order.serviceCharge ?? 0) +
        Number(order.roundOff ?? 0);
      bucket.totalSales += grossIncl;
      bucket.netSales += coreExcl;
      bucket.netOrders += 1;

      if (order.noOfPersons !== null && order.noOfPersons > 0) {
        totalPax += order.noOfPersons;
        paxRecordedOrders += 1;
        bucket.pax += order.noOfPersons;
      }
    } else if (order.status === "Cancelled") {
      cancelledInvoiceValue += grossIncl;
      cancelledOrderCount += 1;
      bucket.cancelled += grossIncl;
    } else if (order.status === "Complimentary") {
      complimentaryValue += grossIncl;
      complimentaryOrderCount += 1;
    }

    byDay.set(day, bucket);
  }

  const days = Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  const resolvedTotalPax = paxRecordedOrders > 0 ? totalPax : null;
  const apc = resolvedTotalPax && resolvedTotalPax > 0 ? totalSales / resolvedTotalPax : null;
  const aov = netOrders > 0 ? totalSales / netOrders : null;

  const calendarDays = countInclusiveCalendarDays(range);
  const averageSales = calendarDays > 0 ? totalSales / calendarDays : null;

  const totalPurchases =
    purchaseAgg._count > 0 ? Number(purchaseAgg._sum.amount ?? 0) : null;
  const totalConsumption =
    consumptionAgg._count > 0 ? Number(consumptionAgg._sum.amount ?? 0) : null;

  return {
    range,
    totalSales,
    netSales,
    netOrders,
    totalPax: resolvedTotalPax,
    paxRecordedOrders,
    apc,
    aov,
    averageSales,
    calendarDays,
    totalPurchases,
    purchaseEntryCount: purchaseAgg._count,
    totalConsumption,
    consumptionEntryCount: consumptionAgg._count,
    contribution,
    cancelledInvoiceValue,
    cancelledOrderCount,
    complimentaryValue,
    complimentaryOrderCount,
    totalTax,
    totalDiscount,
    otherChargesAndRoundOff,
    sparklines: {
      totalSales: days.map(([date, d]) => ({ date, value: d.totalSales })),
      netSales: days.map(([date, d]) => ({ date, value: d.netSales })),
      netOrders: days.map(([date, d]) => ({ date, value: d.netOrders })),
      totalPax: days.map(([date, d]) => ({ date, value: d.pax })),
      apc: days.map(([date, d]) => ({ date, value: d.pax > 0 ? d.totalSales / d.pax : 0 })),
      aov: days.map(([date, d]) => ({ date, value: d.netOrders > 0 ? d.totalSales / d.netOrders : 0 })),
      cancelled: days.map(([date, d]) => ({ date, value: d.cancelled })),
    },
  };
}
