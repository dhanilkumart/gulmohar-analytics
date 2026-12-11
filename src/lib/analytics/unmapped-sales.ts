import "server-only";
import { prisma } from "@/lib/db/client";
import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";

export interface UnmappedSalesItemRow {
  outletId: string;
  outletName: string;
  itemName: string;
  petpoojaItemCode: string | null;
  petpoojaItemId: string | null;
  occurrences: number;
  totalQuantity: number;
  lastSaleDate: string;
}

export async function getUnmappedSalesItems(
  range: DateRange,
  scope: SalesScope
): Promise<UnmappedSalesItemRow[]> {
  const outletFilter = scope.outletId
    ? `AND so.outlet_id = $3::uuid`
    : `AND o.organization_id = $3::uuid`;
  const scopeParam = scope.outletId ?? scope.organizationId;

  const rows = await prisma.$queryRawUnsafe<
    Array<{
      outlet_id: string;
      outlet_name: string;
      item_name: string;
      petpooja_item_code: string | null;
      petpooja_item_id: string | null;
      occurrences: number;
      total_quantity: number;
      last_sale_date: string;
    }>
  >(
    `
    SELECT
      so.outlet_id::text AS outlet_id,
      o.name AS outlet_name,
      soi.item_name,
      soi.petpooja_item_code,
      soi.petpooja_item_id,
      COUNT(*)::int AS occurrences,
      COALESCE(SUM(soi.quantity), 0)::float AS total_quantity,
      MAX(so.order_date)::text AS last_sale_date
    FROM sales_order_items soi
    JOIN sales_orders so ON so.id = soi.sales_order_id
    JOIN outlets o ON o.id = so.outlet_id
    WHERE so.order_date >= $1::date
      AND so.order_date <= $2::date
      AND soi.product_id IS NULL
      ${outletFilter}
    GROUP BY
      so.outlet_id,
      o.name,
      soi.item_name,
      soi.petpooja_item_code,
      soi.petpooja_item_id
    ORDER BY occurrences DESC, soi.item_name ASC
    `,
    range.from,
    range.to,
    scopeParam
  );

  return rows.map((r) => ({
    outletId: r.outlet_id,
    outletName: r.outlet_name,
    itemName: r.item_name,
    petpoojaItemCode: r.petpooja_item_code,
    petpoojaItemId: r.petpooja_item_id,
    occurrences: r.occurrences,
    totalQuantity: r.total_quantity,
    lastSaleDate: r.last_sale_date,
  }));
}

