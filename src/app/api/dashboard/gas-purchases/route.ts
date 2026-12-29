import { NextResponse } from "next/server";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";

export const GAS_CONSUMPTION_ITEM_MAP = {
  "35kg": { itemId: "17598917", label: "Gas Cylinder 35 Kg" },
  "19kg": { itemId: "5964965", label: "Gas Cylinder 19 Kg" },
  fuel: { itemId: "11261609", label: "Fuel" },
} as const;

type CylinderKey = keyof typeof GAS_CONSUMPTION_ITEM_MAP;

const ALL_GAS_ITEM_IDS = Object.values(GAS_CONSUMPTION_ITEM_MAP).map((c) => c.itemId);

function labelForItemId(itemId: string, fallbackName: string): string {
  for (const entry of Object.values(GAS_CONSUMPTION_ITEM_MAP)) {
    if (entry.itemId === itemId) return entry.label;
  }
  return fallbackName;
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    if (!["superuser", "admin", "manager", "operation_manager", "staff"].includes(user.role)) {
      return NextResponse.json(
        { error: "Only administrators or managers can view gas purchases." },
        { status: 403 }
      );
    }

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) {
      return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const cylinder = (searchParams.get("cylinder") ?? "all").toLowerCase();
    const from = searchParams.get("from")?.trim() || null;
    const to = searchParams.get("to")?.trim() || null;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = 20;

    let targetItemIds: string[] = ALL_GAS_ITEM_IDS;
    if (cylinder !== "all" && cylinder in GAS_CONSUMPTION_ITEM_MAP) {
      targetItemIds = [GAS_CONSUMPTION_ITEM_MAP[cylinder as CylinderKey].itemId];
    }

    const baseWhere: string[] = [
      "c.outlet_id = $1::uuid",
      "ci.item_id = ANY($2::text[])",
    ];
    const params: unknown[] = [outlet.id, targetItemIds];
    let paramIndex = 3;

    if (from) {
      baseWhere.push(`c.invoice_date >= $${paramIndex}::date`);
      params.push(from);
      paramIndex++;
    }
    if (to) {
      baseWhere.push(`c.invoice_date <= $${paramIndex}::date`);
      params.push(to);
      paramIndex++;
    }

    const baseWhereSql = baseWhere.join(" AND ");
    const activeCondition = `(c.raw_payload IS NULL OR c.raw_payload->>'action_status' IS NULL OR LOWER(c.raw_payload->>'action_status') <> 'cancelled')`;
    const cancelledCondition = `(c.raw_payload IS NOT NULL AND LOWER(c.raw_payload->>'action_status') = 'cancelled')`;

    interface RawGasRow {
      id: string;
      consumptionInvoiceId: string;
      mrnNo: string | null;
      date: string;
      itemId: string;
      itemName: string;
      department: string;
      qty: number;
      unit: string;
      unitPrice: number;
      amount: number;
      actionStatus: string;
    }

    const [activeAggRows, activeRows, cancelledRows] = await Promise.all([
      prisma.$queryRawUnsafe<Array<{ totalCount: number; totalQty: number; totalAmount: number }>>(
        `SELECT COUNT(*)::int AS "totalCount",
                COALESCE(SUM(ci.qty), 0)::float AS "totalQty",
                COALESCE(SUM(ci.amount), 0)::float AS "totalAmount"
         FROM petpooja_consumption_items ci
         JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
         WHERE ${baseWhereSql} AND ${activeCondition}`,
        ...params
      ),
      prisma.$queryRawUnsafe<RawGasRow[]>(
        `SELECT ci.id::text AS id,
                c.id::text AS "consumptionInvoiceId",
                c.mrn_no AS "mrnNo",
                to_char(c.invoice_date, 'YYYY-MM-DD') AS date,
                ci.item_id AS "itemId",
                ci.item_name AS "itemName",
                COALESCE(NULLIF(TRIM(c.department), ''), 'Unassigned') AS department,
                COALESCE(ci.qty, 0)::float AS qty,
                COALESCE(NULLIF(TRIM(ci.lbl_unit), ''), 'NOS') AS unit,
                COALESCE(ci.price, 0)::float AS "unitPrice",
                COALESCE(ci.amount, 0)::float AS amount,
                COALESCE(c.raw_payload->>'action_status', 'Active') AS "actionStatus"
         FROM petpooja_consumption_items ci
         JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
         WHERE ${baseWhereSql} AND ${activeCondition}
         ORDER BY c.invoice_date DESC, c.mrn_no DESC NULLS LAST, ci.line_index ASC
         LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        ...params,
        pageSize,
        (page - 1) * pageSize
      ),
      prisma.$queryRawUnsafe<RawGasRow[]>(
        `SELECT ci.id::text AS id,
                c.id::text AS "consumptionInvoiceId",
                c.mrn_no AS "mrnNo",
                to_char(c.invoice_date, 'YYYY-MM-DD') AS date,
                ci.item_id AS "itemId",
                ci.item_name AS "itemName",
                COALESCE(NULLIF(TRIM(c.department), ''), 'Unassigned') AS department,
                COALESCE(ci.qty, 0)::float AS qty,
                COALESCE(NULLIF(TRIM(ci.lbl_unit), ''), 'NOS') AS unit,
                COALESCE(ci.price, 0)::float AS "unitPrice",
                COALESCE(ci.amount, 0)::float AS amount,
                'Cancelled'::text AS "actionStatus"
         FROM petpooja_consumption_items ci
         JOIN petpooja_consumption_invoices c ON c.id = ci.consumption_invoice_id
         WHERE ${baseWhereSql} AND ${cancelledCondition}
         ORDER BY c.invoice_date DESC, c.mrn_no DESC NULLS LAST, ci.line_index ASC`,
        ...params
      ),
    ]);

    const agg = activeAggRows[0] ?? { totalCount: 0, totalQty: 0, totalAmount: 0 };
    const totalPages = Math.max(1, Math.ceil(agg.totalCount / pageSize));
    const mapRow = (r: RawGasRow) => ({
      ...r,
      cylinder: labelForItemId(r.itemId, r.itemName),
    });

    const cancelledTotalQty = cancelledRows.reduce((s, r) => s + r.qty, 0);
    const cancelledTotalAmount = cancelledRows.reduce((s, r) => s + r.amount, 0);

    return NextResponse.json({
      items: activeRows.map(mapRow),
      pagination: {
        page,
        pageSize,
        totalCount: agg.totalCount,
        totalPages,
      },
      totals: {
        totalQty: agg.totalQty,
        totalAmount: agg.totalAmount,
      },
      cancelled: {
        count: cancelledRows.length,
        totalQty: cancelledTotalQty,
        totalAmount: cancelledTotalAmount,
        items: cancelledRows.map(mapRow),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load gas purchases.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
