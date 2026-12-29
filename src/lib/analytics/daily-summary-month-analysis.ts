import { prisma } from "@/lib/db/client";
import { GAS_CONSUMPTION_ITEM_IDS } from "./daily-sales-purchase-consumption";

export interface MonthAnalysisRow {
  month: string; // YYYY-MM
  monthLabel: string; // e.g. "Nov 2026"
  totalSales: number;
  totalPurchases: number;
  totalConsumption: number;
  storeConsumption: number;
  gasConsumption: number;
  cancelledConsumption: number;
  cancelledStoreConsumption: number;
  cancelledGasConsumption: number;
  storePct: number | null;
  gasPct: number | null;
}

export interface MonthAnalysisTotals {
  totalSales: number;
  totalPurchases: number;
  totalConsumption: number;
  storeConsumption: number;
  gasConsumption: number;
  cancelledConsumption: number;
  cancelledStoreConsumption: number;
  cancelledGasConsumption: number;
  storePct: number | null;
  gasPct: number | null;
}

export interface MonthAnalysisResult {
  months: MonthAnalysisRow[];
  totals: MonthAnalysisTotals;
}

export interface MajorStoreItemRow {
  itemId: string;
  itemName: string;
  unit: string | null;
  totalQty: number;
  totalAmount: number;
  sharePct: number;
}

export interface MonthlyMajorStoreItemsResult {
  month: string;
  monthLabel: string;
  startDate: string;
  endDate: string;
  totalStoreConsumption: number;
  achievedAmount: number;
  coveragePct: number;
  items: MajorStoreItemRow[];
}

export const PETPOOJA_UNIT_LABELS: Record<string, string> = {
  "1149709": "Kg",
  "1149710": "Ltr",
};

/**
 * Resolves a Petpooja unit value to a human-readable label.
 * Unmapped numeric unit IDs are suppressed (returns null) so raw IDs are never shown.
 */
export function resolvePetpoojaUnitLabel(rawUnit: string | null | undefined): string | null {
  if (!rawUnit) return null;
  const trimmed = rawUnit.trim();
  if (!trimmed) return null;
  if (PETPOOJA_UNIT_LABELS[trimmed]) {
    return PETPOOJA_UNIT_LABELS[trimmed];
  }
  if (/^\d+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getMonthDateBounds(ym: string): { startDate: string; endDate: string } {
  const [y, m] = ym.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${dd}`,
  };
}

/**
 * Selects highest-value Store consumption items in descending order until
 * cumulative value reaches ~70% of totalStoreConsumption, capped at 15 items.
 */
export function selectMajorStoreItems(
  items: Array<{ itemId: string; itemName: string; unit: string | null; totalQty: number; totalAmount: number }>,
  totalStoreConsumption: number
): {
  items: MajorStoreItemRow[];
  achievedAmount: number;
  coveragePct: number;
} {
  const sorted = [...items]
    .filter((i) => i.totalAmount > 0)
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const target = totalStoreConsumption > 0 ? totalStoreConsumption * 0.7 : 0;
  const selected: MajorStoreItemRow[] = [];
  let achievedAmount = 0;

  for (const item of sorted) {
    if (selected.length >= 15) break;
    selected.push({
      ...item,
      sharePct: totalStoreConsumption > 0 ? (item.totalAmount / totalStoreConsumption) * 100 : 0,
    });
    achievedAmount += item.totalAmount;
    if (target > 0 && achievedAmount >= target) {
      break;
    }
  }

  const coveragePct =
    totalStoreConsumption > 0 ? (achievedAmount / totalStoreConsumption) * 100 : 0;

  return { items: selected, achievedAmount, coveragePct };
}

export function buildMonthAnalysis(
  months: string[],
  salesByMonth: Map<string, number>,
  purchasesByMonth: Map<string, number>,
  consumptionByMonth: Map<string, number>,
  cancelledConsumptionByMonth: Map<string, number>,
  activeGasByMonth: Map<string, number>,
  cancelledGasByMonth: Map<string, number>
): MonthAnalysisResult {
  const sortedMonths = [...months].sort((a, b) => a.localeCompare(b));

  let sumSales = 0;
  let sumPurchases = 0;
  let sumConsumption = 0;
  let sumStore = 0;
  let sumGas = 0;
  let sumCancelled = 0;
  let sumCancelledStore = 0;
  let sumCancelledGas = 0;

  const rows: MonthAnalysisRow[] = sortedMonths.map((month) => {
    const totalSales = salesByMonth.get(month) ?? 0;
    const totalPurchases = purchasesByMonth.get(month) ?? 0;
    const totalConsumption = consumptionByMonth.get(month) ?? 0;
    const gasConsumption = activeGasByMonth.get(month) ?? 0;
    const storeConsumption = totalConsumption - gasConsumption;

    const cancelledConsumption = cancelledConsumptionByMonth.get(month) ?? 0;
    const cancelledGasConsumption = cancelledGasByMonth.get(month) ?? 0;
    const cancelledStoreConsumption = cancelledConsumption - cancelledGasConsumption;

    const storePct = totalSales > 0 ? (storeConsumption / totalSales) * 100 : null;
    const gasPct = totalSales > 0 ? (gasConsumption / totalSales) * 100 : null;

    sumSales += totalSales;
    sumPurchases += totalPurchases;
    sumConsumption += totalConsumption;
    sumStore += storeConsumption;
    sumGas += gasConsumption;
    sumCancelled += cancelledConsumption;
    sumCancelledStore += cancelledStoreConsumption;
    sumCancelledGas += cancelledGasConsumption;

    return {
      month,
      monthLabel: formatMonthLabel(month),
      totalSales,
      totalPurchases,
      totalConsumption,
      storeConsumption,
      gasConsumption,
      cancelledConsumption,
      cancelledStoreConsumption,
      cancelledGasConsumption,
      storePct,
      gasPct,
    };
  });

  return {
    months: rows,
    totals: {
      totalSales: sumSales,
      totalPurchases: sumPurchases,
      totalConsumption: sumConsumption,
      storeConsumption: sumStore,
      gasConsumption: sumGas,
      cancelledConsumption: sumCancelled,
      cancelledStoreConsumption: sumCancelledStore,
      cancelledGasConsumption: sumCancelledGas,
      storePct: sumSales > 0 ? (sumStore / sumSales) * 100 : null,
      gasPct: sumSales > 0 ? (sumGas / sumSales) * 100 : null,
    },
  };
}

export async function getDailySummaryMonthAnalysis(
  outletId: string
): Promise<MonthAnalysisResult> {
  const gasPlaceholders = GAS_CONSUMPTION_ITEM_IDS.map((_, i) => `$${i + 2}`).join(", ");

  const [
    salesRows,
    purchaseRows,
    consumptionRows,
    cancelledConsumptionRows,
    activeGasRows,
    cancelledGasRows,
  ] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT TO_CHAR(so.order_date, 'YYYY-MM') AS month,
              COALESCE(SUM(so.total_amount), 0)::float8 AS total
       FROM sales_orders so
       WHERE so.outlet_id = $1::uuid
         AND so.status = 'Success'
       GROUP BY TO_CHAR(so.order_date, 'YYYY-MM')`,
      outletId
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT month, COALESCE(SUM(total), 0)::float8 AS total
       FROM (
         SELECT TO_CHAR(e.invoice_date, 'YYYY-MM') AS month,
                COALESCE(SUM(e.total), 0)::float8 AS total
         FROM petpooja_purchase_invoices e
         WHERE e.outlet_id = $1::uuid
           AND (e.status IS NULL OR LOWER(e.status) <> 'cancelled')
         GROUP BY TO_CHAR(e.invoice_date, 'YYYY-MM')
         UNION ALL
         SELECT TO_CHAR(e.transaction_date, 'YYYY-MM') AS month,
                COALESCE(SUM(e.amount), 0)::float8 AS total
         FROM daily_purchase_entries e
         WHERE e.outlet_id = $1::uuid
         GROUP BY TO_CHAR(e.transaction_date, 'YYYY-MM')
       ) p
       GROUP BY month`,
      outletId
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT month, COALESCE(SUM(total), 0)::float8 AS total
       FROM (
         SELECT TO_CHAR(c.invoice_date, 'YYYY-MM') AS month,
                COALESCE(SUM(c.invoice_total), 0)::float8 AS total
         FROM petpooja_consumption_invoices c
         WHERE c.outlet_id = $1::uuid
           AND (c.raw_payload IS NULL OR c.raw_payload->>'action_status' IS NULL OR LOWER(c.raw_payload->>'action_status') <> 'cancelled')
         GROUP BY TO_CHAR(c.invoice_date, 'YYYY-MM')
         UNION ALL
         SELECT TO_CHAR(e.transaction_date, 'YYYY-MM') AS month,
                COALESCE(SUM(e.amount), 0)::float8 AS total
         FROM daily_consumption_entries e
         WHERE e.outlet_id = $1::uuid
         GROUP BY TO_CHAR(e.transaction_date, 'YYYY-MM')
       ) ac
       GROUP BY month`,
      outletId
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT TO_CHAR(c.invoice_date, 'YYYY-MM') AS month,
              COALESCE(SUM(c.invoice_total), 0)::float8 AS total
       FROM petpooja_consumption_invoices c
       WHERE c.outlet_id = $1::uuid
         AND LOWER(c.raw_payload->>'action_status') = 'cancelled'
       GROUP BY TO_CHAR(c.invoice_date, 'YYYY-MM')`,
      outletId
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT TO_CHAR(c.invoice_date, 'YYYY-MM') AS month,
              COALESCE(SUM(ci.amount + COALESCE(ci.tax1_amount, 0) + COALESCE(ci.tax2_amount, 0) + COALESCE(ci.tax3_amount, 0) + COALESCE(ci.tax4_amount, 0)), 0)::float8 AS total
       FROM petpooja_consumption_items ci
       JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
       WHERE c.outlet_id = $1::uuid
         AND (c.raw_payload IS NULL OR c.raw_payload->>'action_status' IS NULL OR LOWER(c.raw_payload->>'action_status') <> 'cancelled')
         AND ci.item_id IN (${gasPlaceholders})
       GROUP BY TO_CHAR(c.invoice_date, 'YYYY-MM')`,
      outletId,
      ...GAS_CONSUMPTION_ITEM_IDS
    ),
    prisma.$queryRawUnsafe<Array<{ month: string; total: number }>>(
      `SELECT TO_CHAR(c.invoice_date, 'YYYY-MM') AS month,
              COALESCE(SUM(ci.amount + COALESCE(ci.tax1_amount, 0) + COALESCE(ci.tax2_amount, 0) + COALESCE(ci.tax3_amount, 0) + COALESCE(ci.tax4_amount, 0)), 0)::float8 AS total
       FROM petpooja_consumption_items ci
       JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
       WHERE c.outlet_id = $1::uuid
         AND LOWER(c.raw_payload->>'action_status') = 'cancelled'
         AND ci.item_id IN (${gasPlaceholders})
       GROUP BY TO_CHAR(c.invoice_date, 'YYYY-MM')`,
      outletId,
      ...GAS_CONSUMPTION_ITEM_IDS
    ),
  ]);

  const toMap = (rows: Array<{ month: string; total: number }>) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.month, Number(r.total ?? 0));
    return m;
  };

  const salesByMonth = toMap(salesRows);
  const purchasesByMonth = toMap(purchaseRows);
  const consumptionByMonth = toMap(consumptionRows);
  const cancelledConsumptionByMonth = toMap(cancelledConsumptionRows);
  const activeGasByMonth = toMap(activeGasRows);
  const cancelledGasByMonth = toMap(cancelledGasRows);

  const monthSet = new Set<string>([
    ...salesByMonth.keys(),
    ...purchasesByMonth.keys(),
    ...consumptionByMonth.keys(),
    ...cancelledConsumptionByMonth.keys(),
  ]);

  return buildMonthAnalysis(
    Array.from(monthSet),
    salesByMonth,
    purchasesByMonth,
    consumptionByMonth,
    cancelledConsumptionByMonth,
    activeGasByMonth,
    cancelledGasByMonth
  );
}

export async function getMonthlyMajorStoreItems(
  outletId: string,
  month: string
): Promise<MonthlyMajorStoreItemsResult> {
  const { startDate, endDate } = getMonthDateBounds(month);
  const gasPlaceholders = GAS_CONSUMPTION_ITEM_IDS.map((_, i) => `$${i + 4}`).join(", ");

  const [invoiceTotalRows, gasTotalRows, itemRows] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ total: string | number }>>(
      `SELECT COALESCE(SUM(c.invoice_total), 0)::float8 AS total
       FROM petpooja_consumption_invoices c
       WHERE c.outlet_id = $1::uuid
         AND c.invoice_date >= $2::date
         AND c.invoice_date <= $3::date
         AND LOWER(COALESCE(c.raw_payload->>'action_status', '')) <> 'cancelled'`,
      outletId,
      startDate,
      endDate
    ),
    prisma.$queryRawUnsafe<Array<{ total: string | number }>>(
      `SELECT COALESCE(SUM(ci.amount), 0)::float8 AS total
       FROM petpooja_consumption_items ci
       JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
       WHERE c.outlet_id = $1::uuid
         AND c.invoice_date >= $2::date
         AND c.invoice_date <= $3::date
         AND LOWER(COALESCE(c.raw_payload->>'action_status', '')) <> 'cancelled'
         AND ci.item_id IN (${gasPlaceholders})`,
      outletId,
      startDate,
      endDate,
      ...GAS_CONSUMPTION_ITEM_IDS
    ),
    prisma.$queryRawUnsafe<
      Array<{
        item_id: string;
        item_name: string;
        unit: string | null;
        unit_count: string | number;
        total_qty: string | number;
        total_amount: string | number;
      }>
    >(
      `SELECT ci.item_id,
              MAX(ci.item_name) AS item_name,
              MAX(ci.unit) AS unit,
              COUNT(DISTINCT ci.unit)::int AS unit_count,
              COALESCE(SUM(ci.qty), 0)::float8 AS total_qty,
              COALESCE(SUM(ci.amount + COALESCE(ci.tax1_amount, 0) + COALESCE(ci.tax2_amount, 0) + COALESCE(ci.tax3_amount, 0) + COALESCE(ci.tax4_amount, 0)), 0)::float8 AS total_amount
       FROM petpooja_consumption_items ci
       JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
       WHERE c.outlet_id = $1::uuid
         AND c.invoice_date >= $2::date
         AND c.invoice_date <= $3::date
         AND (c.raw_payload IS NULL OR c.raw_payload->>'action_status' IS NULL OR LOWER(c.raw_payload->>'action_status') <> 'cancelled')
         AND ci.item_id NOT IN (${gasPlaceholders})
       GROUP BY ci.item_id
       ORDER BY total_amount DESC`,
      outletId,
      startDate,
      endDate,
      ...GAS_CONSUMPTION_ITEM_IDS
    ),
  ]);

  const totalConsumption = Number(invoiceTotalRows[0]?.total ?? 0);
  const gasConsumption = Number(gasTotalRows[0]?.total ?? 0);
  const totalStoreConsumption = totalConsumption - gasConsumption;

  const mappedItems = itemRows.map((r) => ({
    itemId: r.item_id,
    itemName: r.item_name,
    unit: Number(r.unit_count ?? 0) > 1 ? null : resolvePetpoojaUnitLabel(r.unit),
    totalQty: Number(r.total_qty ?? 0),
    totalAmount: Number(r.total_amount ?? 0),
  }));

  const { items, achievedAmount, coveragePct } = selectMajorStoreItems(
    mappedItems,
    totalStoreConsumption
  );

  return {
    month,
    monthLabel: formatMonthLabel(month),
    startDate,
    endDate,
    totalStoreConsumption,
    achievedAmount,
    coveragePct,
    items,
  };
}
