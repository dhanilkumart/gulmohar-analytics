import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";

export interface DailySalesPurchaseConsumptionRow {
  date: string;
  totalSales: number | null;
  totalPurchases: number | null;
  totalConsumption: number | null;
  cancelledConsumption: number;
  consumptionPct: number | null;
}

export interface DailySalesPurchaseConsumptionData {
  rows: DailySalesPurchaseConsumptionRow[];
  totals: {
    totalSales: number;
    totalPurchases: number | null;
    totalConsumption: number | null;
    cancelledConsumption: number;
    consumptionPct: number | null;
  };
  hasIncompleteDailyData: boolean;
}

export function enumerateCalendarDates(from: string, to: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return dates;
  }
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

export function buildDailySalesPurchaseConsumption(
  dates: string[],
  salesByDate: Map<string, number>,
  purchasesByDate: Map<string, number>,
  consumptionByDate: Map<string, number>,
  cancelledConsumptionByDate: Map<string, number> = new Map()
): DailySalesPurchaseConsumptionData {
  let sumSales = 0;
  let sumPurchases = 0;
  let hasAnyPurchase = false;
  let sumConsumption = 0;
  let hasAnyConsumption = false;
  let sumCancelledConsumption = 0;
  let hasMissing = false;

  const rows: DailySalesPurchaseConsumptionRow[] = dates.map((date) => {
    const sales = salesByDate.has(date) ? salesByDate.get(date)! : null;
    const purchases = purchasesByDate.has(date) ? purchasesByDate.get(date)! : null;
    const consumption = consumptionByDate.has(date) ? consumptionByDate.get(date)! : null;
    const cancelledConsumption = cancelledConsumptionByDate.get(date) ?? 0;

    if (sales !== null) sumSales += sales;
    if (purchases !== null) {
      sumPurchases += purchases;
      hasAnyPurchase = true;
    } else {
      hasMissing = true;
    }
    if (consumption !== null) {
      sumConsumption += consumption;
      hasAnyConsumption = true;
    } else {
      hasMissing = true;
    }
    sumCancelledConsumption += cancelledConsumption;

    const consumptionPct =
      consumption !== null && sales !== null && sales > 0
        ? (consumption / sales) * 100
        : null;

    return {
      date,
      totalSales: sales,
      totalPurchases: purchases,
      totalConsumption: consumption,
      cancelledConsumption,
      consumptionPct,
    };
  });

  const totalPurchases = hasAnyPurchase ? sumPurchases : null;
  const totalConsumption = hasAnyConsumption ? sumConsumption : null;
  const overallPct =
    totalConsumption !== null && sumSales > 0
      ? (totalConsumption / sumSales) * 100
      : null;

  return {
    rows,
    totals: {
      totalSales: sumSales,
      totalPurchases,
      totalConsumption,
      cancelledConsumption: sumCancelledConsumption,
      consumptionPct: overallPct,
    },
    hasIncompleteDailyData: hasMissing,
  };
}

export async function getDailySalesPurchaseConsumption(
  range: DateRange,
  scope: SalesScope
): Promise<DailySalesPurchaseConsumptionData> {
  const { prisma } = await import("@/lib/db/client");

  const outletFilter = scope.outletId
    ? `AND so.outlet_id = $3::uuid`
    : `AND o.organization_id = $3::uuid`;
  const entryOutletFilter = scope.outletId
    ? `AND e.outlet_id = $3::uuid`
    : `AND o.organization_id = $3::uuid`;
  const scopeParam = scope.outletId ?? scope.organizationId;

  const [salesRows, purchaseRows, consumptionRows, cancelledConsumptionRows] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ date: string; amount: number }>>(
      `
      SELECT
        so.order_date::text AS date,
        COALESCE(SUM(so.total_amount), 0)::float AS amount
      FROM sales_orders so
      JOIN outlets o ON o.id = so.outlet_id
      WHERE so.order_date >= $1::date
        AND so.order_date <= $2::date
        AND so.status = 'Success'
        ${outletFilter}
      GROUP BY so.order_date
      `,
      range.from,
      range.to,
      scopeParam
    ),
    prisma.$queryRawUnsafe<Array<{ date: string; amount: number }>>(
      `
      SELECT date, COALESCE(SUM(amount), 0)::float AS amount
      FROM (
        SELECT
          e.invoice_date::text AS date,
          COALESCE(SUM(e.total), 0)::float AS amount
        FROM petpooja_purchase_invoices e
        JOIN outlets o ON o.id = e.outlet_id
        WHERE e.invoice_date >= $1::date
          AND e.invoice_date <= $2::date
          AND (e.status IS NULL OR LOWER(e.status) <> 'cancelled')
          ${entryOutletFilter}
        GROUP BY e.invoice_date
        UNION ALL
        SELECT
          e.transaction_date::text AS date,
          COALESCE(SUM(e.amount), 0)::float AS amount
        FROM daily_purchase_entries e
        JOIN outlets o ON o.id = e.outlet_id
        WHERE e.transaction_date >= $1::date
          AND e.transaction_date <= $2::date
          ${entryOutletFilter}
        GROUP BY e.transaction_date
      ) p
      GROUP BY date
      `,
      range.from,
      range.to,
      scopeParam
    ),
    prisma.$queryRawUnsafe<Array<{ date: string; amount: number }>>(
      `
      SELECT date, COALESCE(SUM(amount), 0)::float AS amount
      FROM (
        SELECT
          e.invoice_date::text AS date,
          COALESCE(SUM(e.invoice_total), 0)::float AS amount
        FROM petpooja_consumption_invoices e
        JOIN outlets o ON o.id = e.outlet_id
        WHERE e.invoice_date >= $1::date
          AND e.invoice_date <= $2::date
          AND (e.raw_payload IS NULL OR e.raw_payload->>'action_status' IS NULL OR LOWER(e.raw_payload->>'action_status') <> 'cancelled')
          ${entryOutletFilter}
        GROUP BY e.invoice_date
        UNION ALL
        SELECT
          e.transaction_date::text AS date,
          COALESCE(SUM(e.amount), 0)::float AS amount
        FROM daily_consumption_entries e
        JOIN outlets o ON o.id = e.outlet_id
        WHERE e.transaction_date >= $1::date
          AND e.transaction_date <= $2::date
          ${entryOutletFilter}
        GROUP BY e.transaction_date
      ) c
      GROUP BY date
      `,
      range.from,
      range.to,
      scopeParam
    ),
    prisma.$queryRawUnsafe<Array<{ date: string; amount: number }>>(
      `
      SELECT
        e.invoice_date::text AS date,
        COALESCE(SUM(e.invoice_total), 0)::float AS amount
      FROM petpooja_consumption_invoices e
      JOIN outlets o ON o.id = e.outlet_id
      WHERE e.invoice_date >= $1::date
        AND e.invoice_date <= $2::date
        AND e.raw_payload IS NOT NULL
        AND LOWER(e.raw_payload->>'action_status') = 'cancelled'
        ${entryOutletFilter}
      GROUP BY e.invoice_date
      `,
      range.from,
      range.to,
      scopeParam
    ),
  ]);

  const dates = enumerateCalendarDates(range.from, range.to);
  const salesMap = new Map(salesRows.map((r) => [r.date, r.amount]));
  const purchaseMap = new Map(purchaseRows.map((r) => [r.date, r.amount]));
  const consumptionMap = new Map(consumptionRows.map((r) => [r.date, r.amount]));
  const cancelledConsumptionMap = new Map(cancelledConsumptionRows.map((r) => [r.date, r.amount]));

  return buildDailySalesPurchaseConsumption(
    dates,
    salesMap,
    purchaseMap,
    consumptionMap,
    cancelledConsumptionMap
  );
}

