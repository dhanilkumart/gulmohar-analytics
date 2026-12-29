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
      `SELECT "categoryName", COALESCE(SUM(amount), 0)::float AS amount FROM (
         SELECT COALESCE(NULLIF(TRIM(department), ''), 'Inventory Consumption') AS "categoryName",
                COALESCE(SUM(invoice_total), 0)::float AS amount
         FROM petpooja_consumption_invoices
         WHERE outlet_id = $1::uuid AND invoice_date >= $2::date AND invoice_date < $3::date
           AND (raw_payload IS NULL OR raw_payload->>'action_status' IS NULL OR LOWER(raw_payload->>'action_status') <> 'cancelled')
         GROUP BY 1
         UNION ALL
         SELECT COALESCE(NULLIF(TRIM(d.department), ''), c.name) AS "categoryName",
                COALESCE(SUM(d.amount), 0)::float AS amount
         FROM daily_consumption_entries d
         JOIN purchase_consumption_categories c ON c.id = d.category_id
         WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
         GROUP BY 1
       ) combined
       GROUP BY "categoryName"
       ORDER BY "categoryName" ASC`,
      outletId,
      start.toISOString().slice(0, 10),
      endExclusive.toISOString().slice(0, 10)
    ).then((rows) => rows.map((r) => ({ amount: r.amount, category: { name: r.categoryName } }))),
    prisma.operatingExpenseEntry.findMany({
      where: { outletId, expenseDate: { gte: start, lt: endExclusive } },
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.$queryRawUnsafe<Array<{ total: number | null; cnt: number }>>(
      `SELECT COALESCE(SUM(total), 0)::float AS total, COALESCE(SUM(cnt), 0)::int AS cnt FROM (
         SELECT COALESCE(SUM(total), 0)::float AS total, COUNT(*)::int AS cnt
         FROM petpooja_purchase_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date >= $2::date
           AND invoice_date < $3::date
           AND (status IS NULL OR LOWER(status) <> 'cancelled')
         UNION ALL
         SELECT COALESCE(SUM(amount), 0)::float AS total, COUNT(*)::int AS cnt
         FROM daily_purchase_entries
         WHERE outlet_id = $1::uuid
           AND transaction_date >= $2::date
           AND transaction_date < $3::date
       ) p`,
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

export interface PlLineItem {
  particular: string;
  amount: number;
  percentOfNetSales: number | null;
}

export interface PlCommissionLine {
  platform: string;
  platformSales: number;
  ratePercent: number;
  amount: number;
  percentOfNetSales: number | null;
}

export interface MonthlyPlReport {
  periodLabel: string;
  netSales: number;
  grossSales?: number;
  excludedGst?: number;
  cancelledOrderCount?: number;
  cancelledOrderAmount?: number;
  cancelledOrderGst?: number;
  storesAndConsumables: number;
  storesAndConsumablesPercent: number | null;
  staffWelfareItems: PlLineItem[];
  staffWelfareTotal: number;
  staffWelfarePercent: number | null;
  adminExpenseItems: PlLineItem[];
  adminExpensesTotal: number;
  adminExpensesPercent: number | null;
  totalExpenses: number;
  totalExpensesPercent: number | null;
  ebitda: number;
  ebitdaPercent: number | null;
  hasConsumptionData: boolean;
  hasExpenseData: boolean;
  isComplete: boolean;
  missingInputs: string[];
}

export function computePlatformCommission(
  platformSalesInclGst: number,
  ratePercent: number
): number {
  if (!Number.isFinite(platformSalesInclGst) || platformSalesInclGst <= 0) return 0;
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return 0;
  return Number(((platformSalesInclGst * ratePercent) / 100).toFixed(2));
}

export function calculatePlLinePercent(amount: number, netSales: number): number | null {
  if (!Number.isFinite(netSales) || netSales <= 0) return null;
  return Number(((amount / netSales) * 100).toFixed(2));
}

export async function getMonthlyPlReport(
  range: { from: string; to: string; label?: string },
  scope?: { outletId?: string | null; organizationId?: string | null }
): Promise<MonthlyPlReport> {
  const outletId = scope?.outletId ?? null;
  const organizationId = scope?.organizationId ?? null;
  const startDate = new Date(`${range.from}T00:00:00.000Z`);
  const endDate = new Date(`${range.to}T00:00:00.000Z`);

  if (!outletId || !organizationId) {
    return {
      periodLabel: range.label ?? `${range.from} to ${range.to}`,
      netSales: 0,
      storesAndConsumables: 0,
      storesAndConsumablesPercent: null,
      staffWelfareItems: [],
      staffWelfareTotal: 0,
      staffWelfarePercent: null,
      adminExpenseItems: [],
      adminExpensesTotal: 0,
      adminExpensesPercent: null,
      totalExpenses: 0,
      totalExpensesPercent: null,
      ebitda: 0,
      ebitdaPercent: null,
      hasConsumptionData: false,
      hasExpenseData: false,
      isComplete: false,
      missingInputs: ["Outlet scope"],
    };
  }

  const [salesAgg, cancelledSalesAgg, consumptionAgg, expenseEntries] =
    await Promise.all([
      prisma.salesOrder.aggregate({
        where: {
          outletId,
          status: "Success",
          orderDate: { gte: startDate, lte: endDate },
        },
        _sum: { totalAmount: true, taxTotal: true },
      }),
      prisma.salesOrder.aggregate({
        where: {
          outletId,
          status: "Cancelled",
          orderDate: { gte: startDate, lte: endDate },
        },
        _count: { _all: true },
        _sum: { totalAmount: true, taxTotal: true },
      }),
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
        outletId,
        range.from,
        range.to
      ).then((r) => ({
        _sum: { amount: r[0]?.cnt ? r[0].total : null },
        _count: { _all: r[0]?.cnt ?? 0 },
      })),
      prisma.operatingExpenseEntry.findMany({
        where: {
          outletId,
          expenseDate: { gte: startDate, lte: endDate },
        },
        include: { category: { select: { name: true, group: true } } },
      }),
    ]);

  const netSales = Number(
    (
      Number(salesAgg._sum?.totalAmount ?? 0) - Number(salesAgg._sum?.taxTotal ?? 0)
    ).toFixed(2)
  );
  const storesAndConsumables = Number(Number(consumptionAgg._sum.amount ?? 0).toFixed(2));
  const hasConsumptionData = consumptionAgg._count._all > 0;

  const staffWelfareMap = new Map<string, number>();
  const adminExpenseMap = new Map<string, number>();

  for (const entry of expenseEntries) {
    const amt = Number(entry.amount);
    if (entry.category.group === "STAFF_WELFARE") {
      staffWelfareMap.set(entry.category.name, (staffWelfareMap.get(entry.category.name) ?? 0) + amt);
    } else {
      adminExpenseMap.set(entry.category.name, (adminExpenseMap.get(entry.category.name) ?? 0) + amt);
    }
  }

  const staffWelfareItems: PlLineItem[] = Array.from(staffWelfareMap.entries()).map(
    ([particular, amount]) => ({
      particular,
      amount: Number(amount.toFixed(2)),
      percentOfNetSales: calculatePlLinePercent(amount, netSales),
    })
  );
  const staffWelfareTotal = Number(
    staffWelfareItems.reduce((s, i) => s + i.amount, 0).toFixed(2)
  );

  const adminExpenseItems: PlLineItem[] = Array.from(adminExpenseMap.entries()).map(
    ([particular, amount]) => ({
      particular,
      amount: Number(amount.toFixed(2)),
      percentOfNetSales: calculatePlLinePercent(amount, netSales),
    })
  );
  const adminExpensesTotal = Number(
    adminExpenseItems.reduce((s, i) => s + i.amount, 0).toFixed(2)
  );

  const totalExpenses = Number(
    (storesAndConsumables + staffWelfareTotal + adminExpensesTotal).toFixed(2)
  );
  const ebitda = Number((netSales - totalExpenses).toFixed(2));
  const hasExpenseData = expenseEntries.length > 0;
  const missingInputs: string[] = [];
  if (!hasConsumptionData) missingInputs.push("Stores & Consumables (daily consumption)");
  if (!hasExpenseData) missingInputs.push("Operating Expenses (Staff Welfare / Admin Expenses)");

  return {
    periodLabel: range.label ?? `${range.from} to ${range.to}`,
    netSales,
    grossSales: Number(salesAgg._sum.totalAmount ?? 0),
    excludedGst: Number(salesAgg._sum.taxTotal ?? 0),
    cancelledOrderCount: cancelledSalesAgg._count._all ?? 0,
    cancelledOrderAmount: Number(cancelledSalesAgg._sum.totalAmount ?? 0),
    cancelledOrderGst: Number(cancelledSalesAgg._sum.taxTotal ?? 0),
    storesAndConsumables,
    storesAndConsumablesPercent: calculatePlLinePercent(storesAndConsumables, netSales),
    staffWelfareItems,
    staffWelfareTotal,
    staffWelfarePercent: calculatePlLinePercent(staffWelfareTotal, netSales),
    adminExpenseItems,
    adminExpensesTotal,
    adminExpensesPercent: calculatePlLinePercent(adminExpensesTotal, netSales),
    totalExpenses,
    totalExpensesPercent: calculatePlLinePercent(totalExpenses, netSales),
    ebitda,
    ebitdaPercent: calculatePlLinePercent(ebitda, netSales),
    hasConsumptionData,
    hasExpenseData,
    isComplete: hasConsumptionData && hasExpenseData,
    missingInputs,
  };
}

export interface ProfitabilityTrendPoint {
  monthKey: string;
  monthLabel: string;
  netSales: number;
  totalExpenses: number;
  ebitda: number;
  ebitdaMargin: number | null;
  hasConsumptionData: boolean;
  hasExpenseData: boolean;
  isComplete: boolean;
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function buildSixMonthWindowKeys(
  endDateStr?: string,
  monthsCount = 6
): string[] {
  const anchor = endDateStr ? new Date(`${endDateStr}T00:00:00.000Z`) : new Date();
  const endYear = anchor.getUTCFullYear();
  const endMonth = anchor.getUTCMonth();

  const monthKeys: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(endYear, endMonth - i, 1));
    monthKeys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return monthKeys;
}

export async function getProfitabilityTrend(
  monthsCount: number,
  scope?: { outletId?: string | null; organizationId?: string | null },
  endDateStr?: string
): Promise<ProfitabilityTrendPoint[]> {
  const outletId = scope?.outletId ?? null;
  const organizationId = scope?.organizationId ?? null;
  if (!outletId || !organizationId) return [];

  const monthKeys = buildSixMonthWindowKeys(endDateStr, monthsCount);
  const [endYear, endMonth1Based] = monthKeys[monthKeys.length - 1].split("-").map(Number);
  const endMonth = endMonth1Based - 1;

  const startDate = new Date(`${monthKeys[0]}-01T00:00:00.000Z`);
  const endExclusive = new Date(Date.UTC(endYear, endMonth + 1, 1));

  const [salesRows, consumptionRows, expenseRows] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ month: string; net_sales: unknown }>>(
      `SELECT to_char(order_date, 'YYYY-MM') AS month,
              COALESCE(SUM(total_amount - tax_total), 0) AS net_sales
       FROM sales_orders
       WHERE outlet_id = $1::uuid
         AND status = 'Success'
         AND order_date >= $2::date
         AND order_date < $3::date
       GROUP BY 1`,
      outletId,
      startDate,
      endExclusive
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; amount: unknown; cnt: number }>>(
      `SELECT to_char(transaction_date, 'YYYY-MM') AS month,
              COALESCE(SUM(amount), 0) AS amount,
              COUNT(*)::int AS cnt
       FROM daily_consumption_entries
       WHERE outlet_id = $1::uuid
         AND transaction_date >= $2::date
         AND transaction_date < $3::date
       GROUP BY 1`,
      outletId,
      startDate,
      endExclusive
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; amount: unknown; cnt: number }>>(
      `SELECT to_char(expense_date, 'YYYY-MM') AS month,
              COALESCE(SUM(amount), 0) AS amount,
              COUNT(*)::int AS cnt
       FROM operating_expense_entries
       WHERE outlet_id = $1::uuid
         AND expense_date >= $2::date
         AND expense_date < $3::date
       GROUP BY 1`,
      outletId,
      startDate,
      endExclusive
    ),
  ]);

  const salesMap = new Map(salesRows.map((r) => [r.month, Number(r.net_sales ?? 0)]));
  const conMap = new Map(consumptionRows.map((r) => [r.month, { amount: Number(r.amount ?? 0), cnt: r.cnt }]));
  const expMap = new Map(expenseRows.map((r) => [r.month, { amount: Number(r.amount ?? 0), cnt: r.cnt }]));

  return monthKeys.map((mk) => {
    const [y, m] = mk.split("-").map(Number);
    const monthLabel = `${SHORT_MONTHS[m - 1]} ${String(y).slice(2)}`;
    const netSales = Number((salesMap.get(mk) ?? 0).toFixed(2));
    const con = conMap.get(mk);
    const exp = expMap.get(mk);
    const totalExpenses = Number(((con?.amount ?? 0) + (exp?.amount ?? 0)).toFixed(2));
    const ebitda = Number((netSales - totalExpenses).toFixed(2));
    const hasConsumptionData = (con?.cnt ?? 0) > 0;
    const hasExpenseData = (exp?.cnt ?? 0) > 0;

    return {
      monthKey: mk,
      monthLabel,
      netSales,
      totalExpenses,
      ebitda,
      ebitdaMargin: calculatePlLinePercent(ebitda, netSales),
      hasConsumptionData,
      hasExpenseData,
      isComplete: hasConsumptionData && hasExpenseData,
    };
  });
}

export interface ComparativePlMonth {
  monthKey: string;
  monthLabel: string;
  report: MonthlyPlReport;
}

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatFullMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${FULL_MONTHS[(m || 1) - 1] ?? "Month"} ${y}`;
}

export function selectComparativeMonthKeys(
  points: Array<Pick<ProfitabilityTrendPoint, "monthKey" | "netSales" | "hasConsumptionData" | "hasExpenseData">>,
  range?: { from: string; to: string },
  maxMonths = 4
): string[] {
  const fromMonthKey = range?.from ? range.from.slice(0, 7) : null;
  const toMonthKey = range?.to ? range.to.slice(0, 7) : null;
  return points
    .filter((pt) => {
      const hasData = pt.netSales > 0 || pt.hasConsumptionData || pt.hasExpenseData;
      if (!hasData) return false;
      if (fromMonthKey && pt.monthKey < fromMonthKey) return false;
      if (toMonthKey && pt.monthKey > toMonthKey) return false;
      return true;
    })
    .slice(-maxMonths)
    .map((pt) => pt.monthKey);
}

export async function getComparativeMonthlyPlReport(
  scope?: { outletId?: string | null; organizationId?: string | null },
  maxMonths = 4
): Promise<ComparativePlMonth[]> {
  const outletId = scope?.outletId ?? null;
  if (!outletId) return [];

  const now = new Date();
  const currentMonthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

  const monthRows = await prisma.$queryRawUnsafe<Array<{ monthKey: string }>>(
    `SELECT DISTINCT month_key AS "monthKey" FROM (
       SELECT to_char(order_date, 'YYYY-MM') AS month_key
       FROM sales_orders
       WHERE outlet_id = $1::uuid AND status = 'Success'
       UNION
       SELECT to_char(invoice_date, 'YYYY-MM') AS month_key
       FROM petpooja_consumption_invoices
       WHERE outlet_id = $1::uuid
         AND (raw_payload IS NULL OR raw_payload->>'action_status' IS NULL OR LOWER(raw_payload->>'action_status') <> 'cancelled')
       UNION
       SELECT to_char(transaction_date, 'YYYY-MM') AS month_key
       FROM daily_consumption_entries
       WHERE outlet_id = $1::uuid
       UNION
       SELECT to_char(expense_date, 'YYYY-MM') AS month_key
       FROM operating_expense_entries
       WHERE outlet_id = $1::uuid
     ) m
     WHERE month_key IS NOT NULL AND month_key <= $2
     ORDER BY month_key DESC
     LIMIT $3`,
    outletId,
    currentMonthKey,
    maxMonths
  );

  const latestKeys = monthRows.map((r) => r.monthKey).reverse();

  const reports = await Promise.all(
    latestKeys.map(async (monthKey) => {
      const [y, m] = monthKey.split("-").map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const from = `${monthKey}-01`;
      const to = `${monthKey}-${String(lastDay).padStart(2, "0")}`;
      const monthLabel = formatFullMonthLabel(monthKey);
      const report = await getMonthlyPlReport({ from, to, label: monthLabel }, scope);
      return {
        monthKey,
        monthLabel,
        report,
      };
    })
  );

  return reports;
}
