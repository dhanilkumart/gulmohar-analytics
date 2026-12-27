import { NextResponse } from "next/server";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";

const GAS_CYLINDER_MAP = {
  "19kg": { itemId: "5964965", label: "19 Kg" },
  "35kg": { itemId: "17598917", label: "35 Kg" },
  "47.5kg": { itemId: null as string | null, label: "47.5 Kg" },
} as const;

type CylinderKey = keyof typeof GAS_CYLINDER_MAP;

const ALL_KNOWN_GAS_ITEM_IDS = Object.values(GAS_CYLINDER_MAP)
  .map((c) => c.itemId)
  .filter((id): id is string => Boolean(id));

function cylinderLabelForItemId(itemId: string): string {
  for (const entry of Object.values(GAS_CYLINDER_MAP)) {
    if (entry.itemId === itemId) return entry.label;
  }
  return itemId;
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
    const supplier = (searchParams.get("supplier") ?? "all").trim();
    const from = searchParams.get("from")?.trim() || null;
    const to = searchParams.get("to")?.trim() || null;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = 20;

    // Fetch distinct suppliers for all known gas cylinder items in this outlet
    const supplierRows = await prisma.$queryRawUnsafe<Array<{ supplierName: string }>>(
      `SELECT DISTINCT COALESCE(NULLIF(TRIM(p.supplier_name), ''), 'Unknown') AS "supplierName"
       FROM petpooja_purchase_items pi
       JOIN petpooja_purchase_invoices p ON p.id = pi.purchase_invoice_id
       WHERE p.outlet_id = $1::uuid
         AND pi.item_id = ANY($2::text[])
       ORDER BY "supplierName" ASC`,
      outlet.id,
      ALL_KNOWN_GAS_ITEM_IDS
    );
    const suppliers = supplierRows.map((r) => r.supplierName);

    let targetItemIds: string[] = ALL_KNOWN_GAS_ITEM_IDS;
    if (cylinder !== "all" && cylinder in GAS_CYLINDER_MAP) {
      const mapped = GAS_CYLINDER_MAP[cylinder as CylinderKey];
      if (!mapped.itemId) {
        return NextResponse.json({
          items: [],
          pagination: { page: 1, pageSize, totalCount: 0, totalPages: 1 },
          totals: { totalQty: 0, totalAmount: 0 },
          suppliers,
        });
      }
      targetItemIds = [mapped.itemId];
    }

    const whereClauses: string[] = [
      "p.outlet_id = $1::uuid",
      "pi.item_id = ANY($2::text[])",
    ];
    const params: unknown[] = [outlet.id, targetItemIds];
    let paramIndex = 3;

    if (supplier && supplier !== "all") {
      whereClauses.push(`COALESCE(NULLIF(TRIM(p.supplier_name), ''), 'Unknown') = $${paramIndex}`);
      params.push(supplier);
      paramIndex++;
    }
    if (from) {
      whereClauses.push(`p.invoice_date >= $${paramIndex}::date`);
      params.push(from);
      paramIndex++;
    }
    if (to) {
      whereClauses.push(`p.invoice_date <= $${paramIndex}::date`);
      params.push(to);
      paramIndex++;
    }

    const whereSql = whereClauses.join(" AND ");

    const [aggRows, itemRows] = await Promise.all([
      prisma.$queryRawUnsafe<Array<{ totalCount: number; totalQty: number; totalAmount: number }>>(
        `SELECT COUNT(*)::int AS "totalCount",
                COALESCE(SUM(pi.qty), 0)::float AS "totalQty",
                COALESCE(SUM(pi.amount), 0)::float AS "totalAmount"
         FROM petpooja_purchase_items pi
         JOIN petpooja_purchase_invoices p ON p.id = pi.purchase_invoice_id
         WHERE ${whereSql}`,
        ...params
      ),
      prisma.$queryRawUnsafe<
        Array<{
          id: string;
          date: string;
          itemId: string;
          qty: number;
          supplier: string;
          unitPrice: number;
          amount: number;
        }>
      >(
        `SELECT pi.id::text AS id,
                to_char(p.invoice_date, 'YYYY-MM-DD') AS date,
                pi.item_id AS "itemId",
                COALESCE(pi.qty, 0)::float AS qty,
                COALESCE(NULLIF(TRIM(p.supplier_name), ''), 'Unknown') AS supplier,
                COALESCE(pi.price, 0)::float AS "unitPrice",
                COALESCE(pi.amount, 0)::float AS amount
         FROM petpooja_purchase_items pi
         JOIN petpooja_purchase_invoices p ON p.id = pi.purchase_invoice_id
         WHERE ${whereSql}
         ORDER BY p.invoice_date DESC, p.purchase_id DESC, pi.line_index ASC
         LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        ...params,
        pageSize,
        (page - 1) * pageSize
      ),
    ]);

    const agg = aggRows[0] ?? { totalCount: 0, totalQty: 0, totalAmount: 0 };
    const totalPages = Math.max(1, Math.ceil(agg.totalCount / pageSize));

    return NextResponse.json({
      items: itemRows.map((r) => ({
        id: r.id,
        date: r.date,
        cylinder: cylinderLabelForItemId(r.itemId),
        qty: r.qty,
        supplier: r.supplier,
        unitPrice: r.unitPrice,
        amount: r.amount,
      })),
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
      suppliers,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load gas purchases.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
