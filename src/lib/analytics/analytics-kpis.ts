import "server-only";

import { prisma } from "@/lib/db/client";
import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";
import { getOperationalContributionForRange, type OperationalContributionForRange } from "./summary";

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
    prisma.monthlyPurchaseEntry.aggregate({
      where: {
        outletId: scope.outletId,
        month: { gte: monthStart, lte: monthEnd },
      },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.monthlyConsumptionEntry.aggregate({
      where: {
        outletId: scope.outletId,
        month: { gte: monthStart, lte: monthEnd },
      },
      _sum: { amount: true },
      _count: true,
    }),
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
