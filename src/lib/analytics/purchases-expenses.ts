import { prisma } from "@/lib/db/client";

/**
 * Consumption Percentage = (Total Consumption / Total Sales) * 100
 * Returns null if totalSales is missing or <= 0 (never silently returns 0).
 */
export function calculateConsumptionPercentage(
  totalConsumption: number,
  totalSales: number | null | undefined
): number | null {
  if (totalSales === null || totalSales === undefined || !Number.isFinite(totalSales) || totalSales <= 0) {
    return null;
  }
  return Number(((totalConsumption / totalSales) * 100).toFixed(2));
}

export function monthKeyToRange(monthKey: string): { start: Date; endExclusive: Date } {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error("Month must be in YYYY-MM format.");
  }
  const [y, m] = monthKey.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const endExclusive = new Date(Date.UTC(y, m, 1));
  return { start, endExclusive };
}

export function dateRangeToBounds(fromDate: string, toDate: string) {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(fromDate) || !iso.test(toDate) || fromDate > toDate) {
    throw new Error("VALIDATION: Invalid date range. Expected YYYY-MM-DD with from <= to.");
  }
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);
  const start = new Date(Date.UTC(fy, fm - 1, fd));
  const endExclusive = new Date(Date.UTC(ty, tm - 1, td + 1));
  return { start, endExclusive };
}

export async function getPurchasesConsumptionOverview(
  organizationId: string,
  outletId: string,
  monthKey: string,
  rangeOverride?: { from: string; to: string }
) {
  const { start, endExclusive } = rangeOverride
    ? dateRangeToBounds(rangeOverride.from, rangeOverride.to)
    : monthKeyToRange(monthKey);

  const [categories, monthPurchases, monthConsumptions, salesAgg, allPurchases, allConsumptions] =
    await Promise.all([
      prisma.purchaseConsumptionCategory.findMany({
        where: { organizationId },
        orderBy: { name: "asc" },
      }),
      prisma.$queryRawUnsafe<
        Array<{ id: string; categoryId: string; month: Date; updatedAt: Date; amount: number; notes: string | null; categoryName: string; isActive: boolean; recordedByName: string | null; updatedByName: string | null }>
      >(
        `SELECT p.id::text, 'uncategorized-purchases'::text AS "categoryId", p.invoice_date AS month, p.updated_at AS "updatedAt", COALESCE(p.total, 0)::float AS amount, p.invoice_number AS notes,
                'Uncategorized (Purchases)'::text AS "categoryName", true AS "isActive",
                NULL::text AS "recordedByName", NULL::text AS "updatedByName"
         FROM petpooja_purchase_invoices p
         WHERE p.outlet_id = $1::uuid
           AND p.invoice_date >= $2::date
           AND p.invoice_date < $3::date
           AND (p.status IS NULL OR LOWER(p.status) <> 'cancelled')
         UNION ALL
         SELECT d.id::text, 'uncategorized-purchases'::text AS "categoryId", d.transaction_date AS month, d.updated_at AS "updatedAt", COALESCE(d.amount, 0)::float AS amount, d.notes,
                'Uncategorized (Purchases)'::text AS "categoryName", true AS "isActive",
                NULL::text AS "recordedByName", NULL::text AS "updatedByName"
         FROM daily_purchase_entries d
         WHERE d.outlet_id = $1::uuid
           AND d.transaction_date >= $2::date
           AND d.transaction_date < $3::date
         ORDER BY month DESC`,
        outletId,
        start.toISOString().slice(0, 10),
        endExclusive.toISOString().slice(0, 10)
      ).then((rows) =>
        rows.map((r) => ({
          id: r.id,
          categoryId: r.categoryId,
          month: r.month,
          updatedAt: r.updatedAt,
          amount: r.amount,
          notes: r.notes,
          category: { id: r.categoryId, name: r.categoryName, isActive: r.isActive },
          recordedBy: r.recordedByName ? { displayName: r.recordedByName, username: r.recordedByName } : null,
          updatedBy: r.updatedByName ? { displayName: r.updatedByName, username: r.updatedByName } : null,
        }))
      ),
      prisma.$queryRawUnsafe<
        Array<{ id: string; categoryId: string; month: Date; updatedAt: Date; amount: number; notes: string | null; categoryName: string; isActive: boolean; recordedByName: string | null; updatedByName: string | null; source: "imported" | "manual" }>
      >(
        `SELECT p.id::text, 'uncategorized-consumption'::text AS "categoryId", p.invoice_date AS month, p.updated_at AS "updatedAt", COALESCE(p.invoice_total, 0)::float AS amount, p.mrn_no AS notes,
                'Uncategorized (Consumption)'::text AS "categoryName", true AS "isActive",
                NULL::text AS "recordedByName", NULL::text AS "updatedByName",
                'imported'::text AS source
         FROM petpooja_consumption_invoices p
         WHERE p.outlet_id = $1::uuid AND p.invoice_date >= $2::date AND p.invoice_date < $3::date
         UNION ALL
         SELECT d.id::text, 'uncategorized-consumption'::text AS "categoryId", d.transaction_date AS month, d.updated_at AS "updatedAt", COALESCE(d.amount, 0)::float AS amount, d.notes,
                'Uncategorized (Consumption)'::text AS "categoryName", true AS "isActive",
                NULL::text AS "recordedByName", NULL::text AS "updatedByName",
                'manual'::text AS source
         FROM daily_consumption_entries d
         WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
         ORDER BY month DESC`,
        outletId,
        start.toISOString().slice(0, 10),
        endExclusive.toISOString().slice(0, 10)
      ).then((rows) =>
        rows.map((r) => ({
          id: r.id,
          categoryId: r.categoryId,
          month: r.month,
          updatedAt: r.updatedAt,
          amount: r.amount,
          notes: r.notes,
          category: { id: r.categoryId, name: r.categoryName, isActive: r.isActive },
          recordedBy: r.recordedByName ? { displayName: r.recordedByName, username: r.recordedByName } : null,
          updatedBy: r.updatedByName ? { displayName: r.updatedByName, username: r.updatedByName } : null,
          source: r.source,
        }))
      ),
      prisma.salesOrder.aggregate({
        where: {
          outletId,
          status: "Success",
          orderDate: { gte: start, lt: endExclusive },
        },
        _sum: { coreTotal: true },
        _count: { id: true },
      }),
      prisma.$queryRawUnsafe<Array<{ month: Date; amount: number }>>(
        `SELECT DATE_TRUNC('month', invoice_date)::date AS month, COALESCE(SUM(total), 0)::float AS amount
         FROM petpooja_purchase_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date IS NOT NULL
           AND (status IS NULL OR LOWER(status) <> 'cancelled')
         GROUP BY 1 ORDER BY 1 ASC`,
        outletId
      ),
      prisma.$queryRawUnsafe<Array<{ month: Date; amount: number }>>(
        `SELECT DATE_TRUNC('month', invoice_date)::date AS month, COALESCE(SUM(invoice_total), 0)::float AS amount
         FROM petpooja_consumption_invoices
         WHERE outlet_id = $1::uuid AND invoice_date IS NOT NULL
         GROUP BY 1 ORDER BY 1 ASC`,
        outletId
      ),
    ]);

  const totalPurchases = monthPurchases.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalConsumption = monthConsumptions.reduce((sum, c) => sum + Number(c.amount), 0);
  const totalSales = salesAgg._count.id > 0 && salesAgg._sum.coreTotal !== null ? Number(salesAgg._sum.coreTotal) : null;
  const consumptionPercentage = calculateConsumptionPercentage(totalConsumption, totalSales);

  // Historical monthly trends
  const trendMap = new Map<string, { month: string; purchases: number; consumption: number }>();
  for (const p of allPurchases) {
    const key = p.month.toISOString().slice(0, 7);
    const row = trendMap.get(key) ?? { month: key, purchases: 0, consumption: 0 };
    row.purchases += Number(p.amount);
    trendMap.set(key, row);
  }
  for (const c of allConsumptions) {
    const key = c.month.toISOString().slice(0, 7);
    const row = trendMap.get(key) ?? { month: key, purchases: 0, consumption: 0 };
    row.consumption += Number(c.amount);
    trendMap.set(key, row);
  }

  return {
    month: monthKey,
    summary: {
      totalPurchases,
      totalConsumption,
      totalSales,
      consumptionPercentage,
      hasSalesData: totalSales !== null && totalSales > 0,
      purchaseEntryCount: monthPurchases.length,
      consumptionEntryCount: monthConsumptions.length,
    },
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      isActive: c.isActive,
    })),
    purchases: monthPurchases.map((p) => ({
      id: p.id,
      categoryId: p.categoryId,
      categoryName: p.category.name,
      categoryActive: p.category.isActive,
      month: p.month.toISOString().slice(0, 7),
      amount: Number(p.amount),
      notes: p.notes,
      updatedBy: p.updatedBy?.displayName ?? p.recordedBy?.displayName ?? p.recordedBy?.username ?? "System",
      updatedAt: p.updatedAt.toISOString(),
    })),
    consumptions: monthConsumptions.map((c) => ({
      id: c.id,
      categoryId: c.categoryId,
      categoryName: c.category.name,
      categoryActive: c.category.isActive,
      month: c.month.toISOString().slice(0, 7),
      amount: Number(c.amount),
      notes: c.notes,
      updatedBy: c.updatedBy?.displayName ?? c.recordedBy?.displayName ?? c.recordedBy?.username ?? "System",
      updatedAt: c.updatedAt.toISOString(),
      source: c.source,
    })),
    trends: [...trendMap.values()].sort((a, b) => a.month.localeCompare(b.month)),
  };
}

export async function getOperatingExpensesOverview(
  organizationId: string,
  outletId: string,
  monthKey: string
) {
  const { start, endExclusive } = monthKeyToRange(monthKey);

  const [categories, monthExpenses, allExpenses] = await Promise.all([
    prisma.expenseCategory.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
    }),
    prisma.operatingExpenseEntry.findMany({
      where: {
        outletId,
        expenseDate: { gte: start, lt: endExclusive },
      },
      include: {
        category: { select: { id: true, name: true, group: true, isActive: true } },
        recordedBy: { select: { displayName: true, username: true } },
        updatedBy: { select: { displayName: true, username: true } },
      },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.operatingExpenseEntry.findMany({
      where: { outletId },
      select: { expenseDate: true, amount: true },
      orderBy: { expenseDate: "asc" },
    }),
  ]);

  const totalExpenses = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

  const byCategoryMap = new Map<string, { categoryId: string; categoryName: string; amount: number; count: number }>();
  for (const e of monthExpenses) {
    const existing = byCategoryMap.get(e.categoryId) ?? {
      categoryId: e.categoryId,
      categoryName: e.category.name,
      amount: 0,
      count: 0,
    };
    existing.amount += Number(e.amount);
    existing.count += 1;
    byCategoryMap.set(e.categoryId, existing);
  }

  const trendMap = new Map<string, number>();
  for (const e of allExpenses) {
    const key = e.expenseDate.toISOString().slice(0, 7);
    trendMap.set(key, (trendMap.get(key) ?? 0) + Number(e.amount));
  }

  return {
    month: monthKey,
    summary: {
      totalExpenses,
      entryCount: monthExpenses.length,
      categoryCount: byCategoryMap.size,
    },
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      group: c.group,
      isActive: c.isActive,
    })),
    byCategory: [...byCategoryMap.values()].sort((a, b) => b.amount - a.amount),
    expenses: monthExpenses.map((e) => ({
      id: e.id,
      categoryId: e.categoryId,
      categoryName: e.category.name,
      categoryGroup: e.category.group,
      categoryActive: e.category.isActive,
      expenseDate: e.expenseDate.toISOString().slice(0, 10),
      amount: Number(e.amount),
      description: e.description,
      referenceNo: e.referenceNo,
      updatedBy: e.updatedBy?.displayName ?? e.recordedBy?.displayName ?? e.recordedBy?.username ?? "System",
      updatedAt: e.updatedAt.toISOString(),
    })),
    trends: [...trendMap.entries()]
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  };
}

