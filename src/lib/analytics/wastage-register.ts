import { prisma } from "@/lib/db/client";
import type { DateRange } from "@/lib/analytics/date-range";

export const WASTAGE_SESSIONS = ["Breakfast", "Lunch", "Dinner"] as const;
export type WastageSession = (typeof WASTAGE_SESSIONS)[number];

export function isValidWastageSession(value: unknown): value is WastageSession {
  return typeof value === "string" && (WASTAGE_SESSIONS as readonly string[]).includes(value);
}

export type DisplayWastageUnit = "Kg" | "Nos" | "grams/No.s";

export function toDisplayWastageQuantity(
  rawQuantity: number,
  rawUnit: string
): { quantity: number; unit: DisplayWastageUnit } {
  const normalized = rawUnit.trim().toLowerCase();
  if (normalized === "grams" || normalized === "g") {
    return { quantity: Number((rawQuantity / 1000).toFixed(3)), unit: "Kg" };
  }
  if (normalized === "kg") {
    return { quantity: Number(rawQuantity.toFixed(3)), unit: "Kg" };
  }
  if (normalized === "no.s" || normalized === "nos") {
    return { quantity: Number(rawQuantity.toFixed(3)), unit: "Nos" };
  }
  return { quantity: Number(rawQuantity.toFixed(3)), unit: "grams/No.s" };
}

export interface WastageChartItem {
  name: string;
  value: number;
  unit: "Kg" | "Nos";
}

export interface WastageConsolidatedRow {
  itemId: string;
  itemName: string;
  totalQuantity: number;
  unit: DisplayWastageUnit;
}

export interface WastageSessionSummary {
  weightGrams: Record<WastageSession, number>;
  countNos: Record<WastageSession, number>;
}

export interface WastageAnalyticsData {
  weightItems: WastageChartItem[];
  totalWeightKg: number;
  countItems: WastageChartItem[];
  totalCountNos: number;
  consolidated: WastageConsolidatedRow[];
  sessionSummary: WastageSessionSummary;
}

export interface RawWastageAnalyticsRow {
  itemId: string;
  itemName: string;
  rawUnit: string;
  wastedQuantity: number;
  session?: string | null;
}

export function aggregateWastageAnalytics(
  rows: RawWastageAnalyticsRow[]
): WastageAnalyticsData {
  const weightMap = new Map<string, number>();
  const countMap = new Map<string, number>();
  const consolidatedMap = new Map<string, WastageConsolidatedRow>();
  const sessionSummary: WastageSessionSummary = {
    weightGrams: { Breakfast: 0, Lunch: 0, Dinner: 0 },
    countNos: { Breakfast: 0, Lunch: 0, Dinner: 0 },
  };

  for (const row of rows) {
    const converted = toDisplayWastageQuantity(row.wastedQuantity, row.rawUnit);

    if (converted.unit === "Kg") {
      weightMap.set(
        row.itemName,
        Number(((weightMap.get(row.itemName) ?? 0) + converted.quantity).toFixed(3))
      );
      if (isValidWastageSession(row.session)) {
        sessionSummary.weightGrams[row.session] = Number(
          (sessionSummary.weightGrams[row.session] + converted.quantity * 1000).toFixed(2)
        );
      }
    } else if (converted.unit === "Nos") {
      countMap.set(
        row.itemName,
        Number(((countMap.get(row.itemName) ?? 0) + converted.quantity).toFixed(3))
      );
      if (isValidWastageSession(row.session)) {
        sessionSummary.countNos[row.session] = Number(
          (sessionSummary.countNos[row.session] + converted.quantity).toFixed(3)
        );
      }
    }

    const key = `${row.itemId}::${converted.unit}`;
    const existing = consolidatedMap.get(key);
    if (existing) {
      existing.totalQuantity = Number(
        (existing.totalQuantity + converted.quantity).toFixed(3)
      );
    } else {
      consolidatedMap.set(key, {
        itemId: row.itemId,
        itemName: row.itemName,
        totalQuantity: converted.quantity,
        unit: converted.unit,
      });
    }
  }

  const weightItems: WastageChartItem[] = Array.from(weightMap.entries())
    .map(([name, value]) => ({ name, value, unit: "Kg" as const }))
    .sort((a, b) => b.value - a.value);

  const countItems: WastageChartItem[] = Array.from(countMap.entries())
    .map(([name, value]) => ({ name, value, unit: "Nos" as const }))
    .sort((a, b) => b.value - a.value);

  const totalWeightKg = Number(
    weightItems.reduce((sum, item) => sum + item.value, 0).toFixed(3)
  );
  const totalCountNos = Number(
    countItems.reduce((sum, item) => sum + item.value, 0).toFixed(3)
  );

  const consolidated = Array.from(consolidatedMap.values()).sort((a, b) =>
    a.itemName.localeCompare(b.itemName)
  );

  return {
    weightItems,
    totalWeightKg,
    countItems,
    totalCountNos,
    consolidated,
    sessionSummary,
  };
}

export async function getWastageAnalytics(
  range: DateRange,
  scope?: { outletId?: string | null }
): Promise<WastageAnalyticsData> {
  if (!scope?.outletId) {
    return {
      weightItems: [],
      totalWeightKg: 0,
      countItems: [],
      totalCountNos: 0,
      consolidated: [],
      sessionSummary: {
        weightGrams: { Breakfast: 0, Lunch: 0, Dinner: 0 },
        countNos: { Breakfast: 0, Lunch: 0, Dinner: 0 },
      },
    };
  }

  const startDate = new Date(`${range.from}T00:00:00.000Z`);
  const endDate = new Date(`${range.to}T00:00:00.000Z`);

  const rows = await prisma.$queryRawUnsafe<
    Array<{
      item_id: string | null;
      item_name: string | null;
      unit: string | null;
      wasted_quantity: unknown;
      session: string | null;
    }>
  >(
    `SELECT
       wr.wastage_item_id AS item_id,
       wi.name AS item_name,
       COALESCE(wr.entry_unit, wi.unit) AS unit,
       wr.wasted_quantity,
       wr.session
     FROM wastage_records wr
     LEFT JOIN wastage_items wi ON wi.id = wr.wastage_item_id
     WHERE wr.outlet_id = $1::uuid
       AND wr.date >= $2::date
       AND wr.date <= $3::date`,
    scope.outletId,
    startDate,
    endDate
  );

  return aggregateWastageAnalytics(
    rows.map((r) => ({
      itemId: r.item_id ?? "unknown",
      itemName: r.item_name ?? "Unknown Item",
      rawUnit: r.unit ?? "grams/No.s",
      wastedQuantity: Number(r.wasted_quantity ?? 0),
      session: r.session,
    }))
  );
}
