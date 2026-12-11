import "server-only";
import { prisma } from "@/lib/db/client";
import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";

export interface MissingCostDishDetail {
  dishName: string;
  productCode: string | null;
  shortCode: string | null;
}

export interface MaterialCostBreakdown {
  successMaterialCost: number | null;
  complimentaryMaterialCost: number | null;
  cancelledMaterialCost: number | null;
  totalMaterialCost: number | null;
  parcelChargeAmount: number;
  missingCostDishes: string[];
  missingCostDishDetails: MissingCostDishDetail[];
  isComplete: boolean;
}

export async function getMaterialCostBreakdown(
  range: DateRange,
  scope: SalesScope
): Promise<MaterialCostBreakdown> {
  const outletFilter = scope.outletId
    ? `AND so.outlet_id = $3::uuid`
    : `AND o.organization_id = $3::uuid`;
  const scopeParam = scope.outletId ?? scope.organizationId;

  const rows = await prisma.$queryRawUnsafe<
    Array<{
      status: string;
      item_name: string;
      product_id: string | null;
      product_code: string | null;
      product_name: string | null;
      short_code: string | null;
      quantity: number;
      total_amount: number;
      unit_cost: number | null;
    }>
  >(
    `
    SELECT
      so.status,
      soi.item_name,
      soi.product_id::text AS product_id,
      p.product_code,
      p.name AS product_name,
      p.petpooja_short_code AS short_code,
      soi.quantity::float AS quantity,
      soi.total_amount::float AS total_amount,
      (
        SELECT pmc.material_cost::float
        FROM product_material_costs pmc
        WHERE pmc.product_id = soi.product_id
          AND pmc.effective_from <= so.order_date
        ORDER BY pmc.effective_from DESC, pmc.created_at DESC
        LIMIT 1
      ) AS unit_cost
    FROM sales_order_items soi
    JOIN sales_orders so ON so.id = soi.sales_order_id
    JOIN outlets o ON o.id = so.outlet_id
    LEFT JOIN products p ON p.id = soi.product_id
    WHERE so.order_date >= $1::date
      AND so.order_date <= $2::date
      AND so.status IN ('Success', 'Complimentary', 'Cancelled')
      ${outletFilter}
    `,
    range.from,
    range.to,
    scopeParam
  );

  let successCost = 0;
  let compCost = 0;
  let cancelledCost = 0;
  let parcelChargeAmount = 0;
  const missingMap = new Map<string, MissingCostDishDetail>();

  for (const r of rows) {
    const isParcelCharge =
      r.product_code === "PP-315" ||
      (r.product_name ?? r.item_name).trim().toLowerCase() === "parcel charge";

    if (isParcelCharge) {
      if (r.status === "Success") {
        parcelChargeAmount += r.total_amount;
      }
      continue;
    }

    if (!r.product_id || r.unit_cost === null) {
      const dishName = r.product_name ?? r.item_name;
      if (!missingMap.has(dishName)) {
        missingMap.set(dishName, {
          dishName,
          productCode: r.product_code,
          shortCode: r.short_code,
        });
      }
      continue;
    }

    const lineCost = r.unit_cost * r.quantity;
    if (r.status === "Success") successCost += lineCost;
    else if (r.status === "Complimentary") compCost += lineCost;
    else if (r.status === "Cancelled") cancelledCost += lineCost;
  }

  const missingCostDishDetails = Array.from(missingMap.values()).sort((a, b) =>
    a.dishName.localeCompare(b.dishName)
  );
  const missingCostDishes = missingCostDishDetails.map((d) => d.dishName);

  return {
    successMaterialCost: successCost,
    complimentaryMaterialCost: compCost,
    cancelledMaterialCost: cancelledCost,
    totalMaterialCost: successCost + compCost + cancelledCost,
    parcelChargeAmount,
    missingCostDishes,
    missingCostDishDetails,
    isComplete: missingCostDishDetails.length === 0,
  };
}
