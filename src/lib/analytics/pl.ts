import { prisma } from "@/lib/db/client";
import { monthKeyToRange } from "./purchases-expenses";

export interface PlCalculationInputs {
  netSales: number | null;
  actualConsumption: number | null;
  operatingExpenses: number | null;
}

export function calculatePlMetrics(inputs: PlCalculationInputs) {
  const grossProfit =
    inputs.netSales !== null && inputs.actualConsumption !== null
      ? inputs.netSales - inputs.actualConsumption
      : null;

  const estimatedOperatingResult =
    grossProfit !== null && inputs.operatingExpenses !== null
      ? grossProfit - inputs.operatingExpenses
      : null;

  return {
    netSales: inputs.netSales,
    actualConsumption: inputs.actualConsumption,
    grossProfit,
    operatingExpenses: inputs.operatingExpenses,
    estimatedOperatingResult,
  };
}

export async function getMonthlyPlOverview(outletId: string, monthKey: string) {
  const { start, endExclusive } = monthKeyToRange(monthKey);

  const [salesAgg, consumptionEntries, expenseEntries, purchaseEntries, breakageAgg] = await Promise.all([
    prisma.salesOrder.aggregate({
      where: {
        outletId,
        status: "Success",
        orderDate: { gte: start, lt: endExclusive },
      },
      _sum: { coreTotal: true, taxTotal: true, discountTotal: true, totalAmount: true },
      _count: { id: true },
    }),
    prisma.$queryRawUnsafe<Array<{ categoryName: string; amount: number }>>(
      `SELECT c.name AS "categoryName", COALESCE(SUM(d.amount), 0)::float AS amount
       FROM daily_consumption_entries d
       JOIN purchase_consumption_categories c ON c.id = d.category_id
       WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
       GROUP BY c.name
       ORDER BY c.name ASC`,
      outletId,
      start.toISOString().slice(0, 10),
      endExclusive.toISOString().slice(0, 10)
    ).then((rows) => rows.map((r) => ({ amount: r.amount, category: { name: r.categoryName } }))),
    prisma.operatingExpenseEntry.findMany({
      where: { outletId, expenseDate: { gte: start, lt: endExclusive } },
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.$queryRawUnsafe<Array<{ total: number | null; cnt: number }>>(
      `SELECT COALESCE(SUM(amount), 0)::float AS total, COUNT(*)::int AS cnt
       FROM daily_purchase_entries
       WHERE outlet_id = $1::uuid AND transaction_date >= $2::date AND transaction_date < $3::date`,
      outletId,
      start.toISOString().slice(0, 10),
      endExclusive.toISOString().slice(0, 10)
    ).then((r) => ({ _sum: { amount: r[0]?.cnt ? r[0].total : null }, _count: { id: r[0]?.cnt ?? 0 } })),
    prisma.breakageRecord.aggregate({
      where: { outletId, date: { gte: start, lt: endExclusive } },
      _sum: { totalCost: true },
      _count: { id: true },
    }),
  ]);

  const netSales =
    salesAgg._count.id > 0 && salesAgg._sum.coreTotal !== null
      ? Number(salesAgg._sum.coreTotal)
      : null;

  const actualConsumption =
    consumptionEntries.length > 0
      ? consumptionEntries.reduce((sum, c) => sum + Number(c.amount), 0)
      : null;

  const operatingExpenses =
    expenseEntries.length > 0
      ? expenseEntries.reduce((sum, e) => sum + Number(e.amount), 0)
      : null;

  const metrics = calculatePlMetrics({
    netSales,
    actualConsumption,
    operatingExpenses,
  });

  const expenseByCategoryMap = new Map<string, { categoryName: string; amount: number; count: number }>();
  for (const e of expenseEntries) {
    const existing = expenseByCategoryMap.get(e.categoryId) ?? {
      categoryName: e.category.name,
      amount: 0,
      count: 0,
    };
    existing.amount += Number(e.amount);
    existing.count += 1;
    expenseByCategoryMap.set(e.categoryId, existing);
  }

  return {
    month: monthKey,
    metrics,
    salesSummary: {
      orderCount: salesAgg._count.id,
      netSales,
      taxTotal: Number(salesAgg._sum.taxTotal ?? 0),
      discountTotal: Number(salesAgg._sum.discountTotal ?? 0),
      grossBillTotal: Number(salesAgg._sum.totalAmount ?? 0),
    },
    consumptionBreakdown: consumptionEntries.map((c) => ({
      categoryName: c.category.name,
      amount: Number(c.amount),
    })),
    expenseBreakdown: [...expenseByCategoryMap.values()].sort((a, b) => b.amount - a.amount),
    reference: {
      purchasesTotal: purchaseEntries._count.id > 0 ? Number(purchaseEntries._sum.amount ?? 0) : null,
      breakageRecordsCount: breakageAgg._count.id,
      breakageRecordsCost: breakageAgg._sum.totalCost !== null ? Number(breakageAgg._sum.totalCost) : null,
    },
    missingInputs: {
      salesMissing: netSales === null,
      consumptionMissing: actualConsumption === null,
      expensesMissing: operatingExpenses === null,
    },
  };
}
