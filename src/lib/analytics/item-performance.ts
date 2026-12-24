import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";

export interface RawProductPerformanceRow {
  productId: string;
  itemName: string;
  canonicalDishName?: string | null;
  menuType: string | null;
  quantity: number;
  amount: number;
}

export interface ConsolidatedDishEntry {
  dishName: string;
  dineInQty: number;
  deliveryQty: number;
  takeawayQty: number;
  totalQty: number;
  amount: number;
}

export interface ItemPerformanceData {
  topSelling: ConsolidatedDishEntry[];
  lowestSelling: ConsolidatedDishEntry[];
  nonMoving: ConsolidatedDishEntry[];
}

export function getCanonicalDishName(itemName: string, menuType?: string | null): string {
  const trimmed = itemName.trim();
  const mt = (menuType ?? "").toUpperCase();
  if (mt === "DELIVERY" || /\s+\[d\]$/i.test(trimmed)) {
    return trimmed.replace(/\s+\[d\]$/i, "").trim();
  }
  if (mt === "TAKEAWAY" || /\s+\[t\]$/i.test(trimmed)) {
    return trimmed.replace(/\s+\[t\]$/i, "").trim();
  }
  return trimmed;
}

export function getOrderMode(itemName: string, menuType?: string | null): "dineIn" | "delivery" | "takeaway" {
  const mt = (menuType ?? "").toUpperCase();
  if (mt === "DELIVERY" || /\s+\[d\]$/i.test(itemName.trim())) return "delivery";
  if (mt === "TAKEAWAY" || /\s+\[t\]$/i.test(itemName.trim())) return "takeaway";
  return "dineIn";
}

function consolidateRows(rows: RawProductPerformanceRow[]): ConsolidatedDishEntry[] {
  const map = new Map<string, ConsolidatedDishEntry>();

  for (const r of rows) {
    const canonical = r.canonicalDishName?.trim();
    const dishName = canonical ? canonical : getCanonicalDishName(r.itemName, r.menuType);
    const key = dishName.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        dishName,
        dineInQty: 0,
        deliveryQty: 0,
        takeawayQty: 0,
        totalQty: 0,
        amount: 0,
      };
      map.set(key, entry);
    }

    const mode = getOrderMode(r.itemName, r.menuType);
    if (mode === "delivery") entry.deliveryQty += r.quantity;
    else if (mode === "takeaway") entry.takeawayQty += r.quantity;
    else entry.dineInQty += r.quantity;

    entry.totalQty = entry.dineInQty + entry.deliveryQty + entry.takeawayQty;
    entry.amount += r.amount;
  }

  return Array.from(map.values());
}

export function consolidateAndPartitionItemPerformance(
  rows: RawProductPerformanceRow[],
  topLimit = 10
): ItemPerformanceData {
  const all = consolidateRows(rows);
  const nonZero = all.filter((i) => i.totalQty > 0);

  const topSelling = [...nonZero]
    .sort((a, b) => b.totalQty - a.totalQty || b.amount - a.amount || a.dishName.localeCompare(b.dishName))
    .slice(0, topLimit);

  // Exclude Day Specials from Lowest Selling and Non-moving, while preserving
  // their quantities in Top Selling and overall canonical dish totals.
  const regularAll = consolidateRows(rows.filter((r) => r.menuType !== "DAY_SPECIAL"));
  const regularNonZero = regularAll.filter((i) => i.totalQty > 0);

  const nonMoving = regularAll
    .filter((i) => i.totalQty <= 0)
    .map((i) => ({
      ...i,
      dineInQty: 0,
      deliveryQty: 0,
      takeawayQty: 0,
      totalQty: 0,
      amount: 0,
    }))
    .sort((a, b) => a.dishName.localeCompare(b.dishName));

  const lowestSelling = [...regularNonZero].sort(
    (a, b) => a.totalQty - b.totalQty || a.amount - b.amount || a.dishName.localeCompare(b.dishName)
  );

  return { topSelling, lowestSelling, nonMoving };
}

export async function getItemPerformance(
  range: DateRange,
  scope: SalesScope,
  topLimit = 10
): Promise<ItemPerformanceData> {
  const { prisma } = await import("@/lib/db/client");

  const outletJoin = scope.outletId
    ? `JOIN outlet_product_settings ops ON ops.product_id = p.id AND ops.outlet_id = $3::uuid`
    : ``;
  const orderOutletFilter = scope.outletId ? `AND so.outlet_id = $3::uuid` : ``;
  const scopeParam = scope.outletId ?? scope.organizationId;

  const rows = await prisma.$queryRawUnsafe<
    Array<{
      product_id: string;
      item_name: string;
      canonical_dish_name: string | null;
      menu_type: string | null;
      quantity: number;
      amount: number;
    }>
  >(
    `
    WITH product_sales AS (
      SELECT
        soi.product_id,
        COALESCE(SUM(soi.quantity), 0)::float AS quantity,
        COALESCE(SUM(soi.total_amount), 0)::float AS amount
      FROM sales_order_items soi
      JOIN sales_orders so ON so.id = soi.sales_order_id
      WHERE so.order_date >= $1::date
        AND so.order_date <= $2::date
        AND so.status = 'Success'
        AND soi.product_id IS NOT NULL
        ${orderOutletFilter}
      GROUP BY soi.product_id
    )
    SELECT
      p.id::text AS product_id,
      p.name AS item_name,
      cd.name AS canonical_dish_name,
      p.menu_type,
      COALESCE(ps.quantity, 0)::float AS quantity,
      COALESCE(ps.amount, 0)::float AS amount
    FROM products p
    ${outletJoin}
    LEFT JOIN canonical_dishes cd ON cd.id = p.canonical_dish_id AND cd.is_active = true
    LEFT JOIN product_sales ps ON ps.product_id = p.id
    WHERE p.organization_id = $4::uuid
      AND p.is_active = true
    `,
    range.from,
    range.to,
    scopeParam,
    scope.organizationId
  );

  return consolidateAndPartitionItemPerformance(
    rows.map((r) => ({
      productId: r.product_id,
      itemName: r.item_name,
      canonicalDishName: r.canonical_dish_name,
      menuType: r.menu_type,
      quantity: r.quantity,
      amount: r.amount,
    })),
    topLimit
  );
}
