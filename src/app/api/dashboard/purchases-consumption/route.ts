import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { canManageMasterData, isOwnRecordRequired } from "@/lib/auth/permissions";
import { recordActivity } from "@/lib/audit/activity-log";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { prisma } from "@/lib/db/client";
import { dateRangeToBounds, getPurchasesConsumptionOverview, monthKeyToRange } from "@/lib/analytics/purchases-expenses";

async function requireAuthorizedUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (!["superuser", "admin", "manager", "operation_manager", "staff"].includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Only administrators or managers can manage purchases and consumption." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const consumptionInvoiceDetailId = searchParams.get("consumptionInvoiceDetailId")?.trim();
    if (consumptionInvoiceDetailId) {
      const inv = await prisma.petpoojaConsumptionInvoice.findFirst({
        where: { id: consumptionInvoiceDetailId, outletId: outlet.id },
        select: {
          id: true,
          consumptionInvoiceId: true,
          mrnNo: true,
          invoiceDate: true,
          department: true,
          invoiceTotal: true,
          rawPayload: true,
          items: {
            orderBy: { lineIndex: "asc" },
            select: {
              id: true,
              itemId: true,
              itemName: true,
              qty: true,
              lblUnit: true,
              unit: true,
              price: true,
              amount: true,
              tax1Amount: true,
              tax2Amount: true,
              tax3Amount: true,
              tax4Amount: true,
            },
          },
        },
      });
      if (!inv) {
        return NextResponse.json({ error: "Consumption invoice not found." }, { status: 404 });
      }
      const raw = inv.rawPayload as Record<string, unknown> | null;
      const actionStatus =
        raw && typeof raw.action_status === "string" ? raw.action_status : "Active";
      return NextResponse.json({
        invoice: {
          id: inv.id,
          consumptionInvoiceId: inv.consumptionInvoiceId,
          mrnNo: inv.mrnNo,
          invoiceDate: inv.invoiceDate ? inv.invoiceDate.toISOString().slice(0, 10) : null,
          department: inv.department ?? "Unassigned",
          actionStatus,
          invoiceTotal: inv.invoiceTotal !== null ? Number(inv.invoiceTotal) : null,
          items: inv.items.map((it) => {
            const amount = it.amount !== null ? Number(it.amount) : 0;
            const taxTotal =
              Number(it.tax1Amount ?? 0) +
              Number(it.tax2Amount ?? 0) +
              Number(it.tax3Amount ?? 0) +
              Number(it.tax4Amount ?? 0);
            return {
              id: it.id,
              itemId: it.itemId,
              itemName: it.itemName,
              qty: it.qty !== null ? Number(it.qty) : 0,
              unit: it.lblUnit || it.unit || "—",
              price: it.price !== null ? Number(it.price) : 0,
              amount,
              taxTotal,
              totalWithTax: amount + taxTotal,
            };
          }),
        },
      });
    }
    const month = searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const purchasePage = Math.max(1, Number(searchParams.get("purchasePage") ?? 1) || 1);
    const consumptionPage = Math.max(1, Number(searchParams.get("consumptionPage") ?? 1) || 1);
    const purchasePageSize = 50;
    const supplierFilter = searchParams.get("supplier")?.trim() || null;
    const departmentFilter = searchParams.get("department")?.trim() || null;
    const purchaseSearch = (searchParams.get("purchaseSearch") ?? "").trim().toLowerCase();
    const purchaseSource = (searchParams.get("purchaseSource") ?? "all").toLowerCase();
    const consumptionSearch = (searchParams.get("consumptionSearch") ?? "").trim().toLowerCase();
    const consumptionSource = (searchParams.get("consumptionSource") ?? "all").toLowerCase();

    let rangeBounds: { start: Date; endExclusive: Date };
    if (fromParam || toParam) {
      if (!fromParam || !toParam) {
        return NextResponse.json({ error: "Both 'from' and 'to' dates are required." }, { status: 400 });
      }
      try {
        rangeBounds = dateRangeToBounds(fromParam, toParam);
      } catch (e) {
        return NextResponse.json(
          { error: e instanceof Error ? e.message.replace("VALIDATION:", "").trim() : "Invalid date range." },
          { status: 400 }
        );
      }
    } else {
      rangeBounds = monthKeyToRange(month);
    }

    const { start, endExclusive } = rangeBounds;
    const data = await getPurchasesConsumptionOverview(
      user!.organizationId,
      outlet.id,
      month,
      fromParam && toParam ? { from: fromParam, to: toParam } : undefined
    );
    const startStr = start.toISOString().slice(0, 10);
    const endStr = endExclusive.toISOString().slice(0, 10);

    const [purchaseSummary, purchaseSummaryTotalRows, supplierInvoices, consumptionSummary, consumptionSummaryTotalRows, departmentInvoices, petpoojaPurchases, purchaseTotalCount, consumptionInvoices, dailyConsumption] = await Promise.all([
      prisma.$queryRawUnsafe<
        Array<{
          supplierName: string;
          purchaseRecords: number;
          totalPurchaseValue: number;
          activeRecords: number;
          cancelledRecords: number;
          manualRecords: number;
          importedRecords: number;
        }>
      >(
        `SELECT
           "supplierName",
           SUM("purchaseRecords")::int AS "purchaseRecords",
           SUM("totalPurchaseValue")::float AS "totalPurchaseValue",
           SUM("activeRecords")::int AS "activeRecords",
           SUM("cancelledRecords")::int AS "cancelledRecords",
           SUM("manualRecords")::int AS "manualRecords",
           SUM("importedRecords")::int AS "importedRecords"
         FROM (
           SELECT
             COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier') AS "supplierName",
             COUNT(*)::int AS "purchaseRecords",
             COALESCE(SUM(total) FILTER (WHERE status IS NULL OR LOWER(status) <> 'cancelled'), 0)::float AS "totalPurchaseValue",
             COUNT(*) FILTER (WHERE status IS NULL OR LOWER(status) <> 'cancelled')::int AS "activeRecords",
             COUNT(*) FILTER (WHERE LOWER(status) = 'cancelled')::int AS "cancelledRecords",
             0::int AS "manualRecords",
             COUNT(*)::int AS "importedRecords"
           FROM petpooja_purchase_invoices
           WHERE outlet_id = $1::uuid
             AND invoice_date >= $2::date
             AND invoice_date < $3::date
             AND ($6::text = 'all' OR $6::text = 'imported')
           GROUP BY COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier')
           UNION ALL
           SELECT
             COALESCE(NULLIF(TRIM(supplier_name), ''), 'Manual Supplier') AS "supplierName",
             COUNT(*)::int AS "purchaseRecords",
             COALESCE(SUM(amount), 0)::float AS "totalPurchaseValue",
             COUNT(*)::int AS "activeRecords",
             0::int AS "cancelledRecords",
             COUNT(*)::int AS "manualRecords",
             0::int AS "importedRecords"
           FROM daily_purchase_entries
           WHERE outlet_id = $1::uuid
             AND transaction_date >= $2::date
             AND transaction_date < $3::date
             AND ($6::text = 'all' OR $6::text = 'manual')
           GROUP BY COALESCE(NULLIF(TRIM(supplier_name), ''), 'Manual Supplier')
         ) combined
         GROUP BY "supplierName"
         ORDER BY 1 ASC
         LIMIT $4 OFFSET $5`,
        outlet.id,
        startStr,
        endStr,
        purchasePageSize,
        (purchasePage - 1) * purchasePageSize,
        purchaseSource
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: number; cancelledTotal: number }>>(
        `SELECT
           COUNT(DISTINCT COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier'))::int AS cnt,
           COALESCE(SUM(total) FILTER (WHERE LOWER(status) = 'cancelled'), 0)::float AS "cancelledTotal"
         FROM petpooja_purchase_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date >= $2::date
           AND invoice_date < $3::date`,
        outlet.id,
        startStr,
        endStr
      ),
      supplierFilter
        ? Promise.all([
            prisma.petpoojaPurchaseInvoice.findMany({
              where: {
                outletId: outlet.id,
                invoiceDate: { gte: start, lt: endExclusive },
                ...(supplierFilter === "Unknown Supplier"
                  ? { OR: [{ supplierName: null }, { supplierName: "" }] }
                  : { supplierName: supplierFilter }),
              },
              orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
              take: 50,
              select: {
                id: true,
                purchaseId: true,
                mrnNo: true,
                invoiceNumber: true,
                invoiceDate: true,
                supplierName: true,
                supplierId: true,
                status: true,
                paymentStatus: true,
                subtotal: true,
                tax: true,
                discount: true,
                deliveryCharge: true,
                total: true,
              },
            }),
            prisma.$queryRawUnsafe<
              Array<{
                id: string;
                supplierName: string;
                invoiceDate: string;
                total: number;
                notes: string | null;
              }>
            >(
              `SELECT
                 id::text,
                 COALESCE(NULLIF(TRIM(supplier_name), ''), 'Manual Supplier') AS "supplierName",
                 transaction_date::text AS "invoiceDate",
                 amount::float AS total,
                 notes
               FROM daily_purchase_entries
               WHERE outlet_id = $1::uuid
                 AND transaction_date >= $2::date
                 AND transaction_date < $3::date
                 AND COALESCE(NULLIF(TRIM(supplier_name), ''), 'Manual Supplier') = $4
               ORDER BY transaction_date DESC, created_at DESC
               LIMIT 50`,
              outlet.id,
              startStr,
              endStr,
              supplierFilter
            ),
          ])
        : Promise.resolve([[], []] as const),
      prisma.$queryRawUnsafe<
        Array<{
          department: string;
          invoices: number;
          active: number;
          cancelled: number;
          itemLines: number;
          invoiceTotal: number;
          averageInvoice: number;
          manualRecords: number;
          importedRecords: number;
        }>
      >(
        `SELECT
           department,
           SUM(invoices)::int AS invoices,
           SUM(active)::int AS active,
           SUM(cancelled)::int AS cancelled,
           SUM("itemLines")::int AS "itemLines",
           SUM("invoiceTotal")::float AS "invoiceTotal",
           CASE WHEN SUM(invoices) > 0 THEN (SUM("invoiceTotal")::float / SUM(invoices)::float) ELSE 0 END AS "averageInvoice",
           SUM("manualRecords")::int AS "manualRecords",
           SUM("importedRecords")::int AS "importedRecords"
         FROM (
           SELECT
             COALESCE(NULLIF(TRIM(department), ''), 'Unassigned') AS department,
             COUNT(*)::int AS invoices,
             COUNT(*) FILTER (WHERE raw_payload IS NULL OR raw_payload->>'action_status' IS NULL OR LOWER(raw_payload->>'action_status') <> 'cancelled')::int AS active,
             COUNT(*) FILTER (WHERE raw_payload IS NOT NULL AND LOWER(raw_payload->>'action_status') = 'cancelled')::int AS cancelled,
             COALESCE(SUM(line_item_count), 0)::int AS "itemLines",
             COALESCE(SUM(invoice_total) FILTER (WHERE raw_payload IS NULL OR raw_payload->>'action_status' IS NULL OR LOWER(raw_payload->>'action_status') <> 'cancelled'), 0)::float AS "invoiceTotal",
             0::int AS "manualRecords",
             COUNT(*)::int AS "importedRecords"
           FROM petpooja_consumption_invoices
           WHERE outlet_id = $1::uuid
             AND invoice_date >= $2::date
             AND invoice_date < $3::date
             AND ($6::text = 'all' OR $6::text = 'imported')
           GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'Unassigned')
           UNION ALL
           SELECT
             COALESCE(NULLIF(TRIM(department), ''), 'Manual Department') AS department,
             COUNT(*)::int AS invoices,
             COUNT(*)::int AS active,
             0::int AS cancelled,
             COUNT(*)::int AS "itemLines",
             COALESCE(SUM(amount), 0)::float AS "invoiceTotal",
             COUNT(*)::int AS "manualRecords",
             0::int AS "importedRecords"
           FROM daily_consumption_entries
           WHERE outlet_id = $1::uuid
             AND transaction_date >= $2::date
             AND transaction_date < $3::date
             AND ($6::text = 'all' OR $6::text = 'manual')
           GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'Manual Department')
         ) combined
         GROUP BY department
         ORDER BY 1 ASC
         LIMIT $4 OFFSET $5`,
        outlet.id,
        startStr,
        endStr,
        purchasePageSize,
        (consumptionPage - 1) * purchasePageSize,
        consumptionSource
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: number }>>(
        `SELECT COUNT(DISTINCT COALESCE(NULLIF(TRIM(department), ''), 'Unassigned'))::int AS cnt
         FROM petpooja_consumption_invoices
         WHERE outlet_id = $1::uuid
           AND invoice_date >= $2::date
           AND invoice_date < $3::date`,
        outlet.id,
        startStr,
        endStr
      ),
      departmentFilter
        ? Promise.all([
            prisma.petpoojaConsumptionInvoice.findMany({
              where: {
                outletId: outlet.id,
                invoiceDate: { gte: start, lt: endExclusive },
                ...(departmentFilter === "Unassigned"
                  ? { OR: [{ department: null }, { department: "" }] }
                  : { department: departmentFilter }),
              },
              orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
              take: 50,
              select: {
                id: true,
                consumptionInvoiceId: true,
                mrnNo: true,
                invoiceDate: true,
                sender: true,
                receiver: true,
                department: true,
                subtotal: true,
                tax: true,
                discount: true,
                invoiceTotal: true,
                paidAmount: true,
                balance: true,
                lineItemCount: true,
              },
            }),
            prisma.$queryRawUnsafe<
              Array<{
                id: string;
                department: string;
                itemName: string | null;
                invoiceDate: string;
                invoiceTotal: number;
                notes: string | null;
              }>
            >(
              `SELECT
                 id::text,
                 COALESCE(NULLIF(TRIM(department), ''), 'Manual Department') AS department,
                 item_name AS "itemName",
                 transaction_date::text AS "invoiceDate",
                 amount::float AS "invoiceTotal",
                 notes
               FROM daily_consumption_entries
               WHERE outlet_id = $1::uuid
                 AND transaction_date >= $2::date
                 AND transaction_date < $3::date
                 AND COALESCE(NULLIF(TRIM(department), ''), 'Manual Department') = $4
               ORDER BY transaction_date DESC, created_at DESC
               LIMIT 50`,
              outlet.id,
              startStr,
              endStr,
              departmentFilter
            ),
          ])
        : Promise.resolve([[], []] as const),
      prisma.petpoojaPurchaseInvoice.findMany({
        where: {
          outletId: outlet.id,
          invoiceDate: { gte: start, lt: endExclusive },
        },
        orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
        skip: (purchasePage - 1) * purchasePageSize,
        take: purchasePageSize,
        select: {
          id: true,
          purchaseId: true,
          mrnNo: true,
          invoiceNumber: true,
          invoiceDate: true,
          supplierName: true,
          supplierId: true,
          status: true,
          paymentStatus: true,
          subtotal: true,
          tax: true,
          discount: true,
          deliveryCharge: true,
          total: true,
        },
      }),
      prisma.petpoojaPurchaseInvoice.count({
        where: {
          outletId: outlet.id,
          invoiceDate: { gte: start, lt: endExclusive },
        },
      }),
      prisma.petpoojaConsumptionInvoice.findMany({
        where: {
          outletId: outlet.id,
          invoiceDate: { gte: start, lt: endExclusive },
        },
        orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          consumptionInvoiceId: true,
          mrnNo: true,
          invoiceDate: true,
          sender: true,
          receiver: true,
          department: true,
          subtotal: true,
          tax: true,
          discount: true,
          invoiceTotal: true,
          paidAmount: true,
          balance: true,
          lineItemCount: true,
        },
      }),
      prisma.$queryRawUnsafe<
        Array<{ id: string; category_id: string; category_name: string; transaction_date: string; amount: number; notes: string | null }>
      >(
        `SELECT d.id::text, d.category_id::text, c.name AS category_name, d.transaction_date::text, d.amount::float, d.notes
         FROM daily_consumption_entries d
         JOIN purchase_consumption_categories c ON c.id = d.category_id
         WHERE d.outlet_id = $1::uuid AND d.transaction_date >= $2::date AND d.transaction_date < $3::date
         ORDER BY d.transaction_date DESC, d.created_at DESC`,
        outlet.id,
        startStr,
        endStr
      ),
    ]);

    const [supplierRows, departmentRows] = await Promise.all([
      prisma.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT DISTINCT name FROM (
           SELECT TRIM(supplier_name) AS name FROM petpooja_purchase_invoices WHERE outlet_id = $1::uuid AND supplier_name IS NOT NULL AND TRIM(supplier_name) <> ''
           UNION
           SELECT TRIM(supplier_name) AS name FROM daily_purchase_entries WHERE outlet_id = $1::uuid AND supplier_name IS NOT NULL AND TRIM(supplier_name) <> ''
         ) s ORDER BY 1 ASC`,
        outlet.id
      ),
      prisma.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT DISTINCT name FROM (
           SELECT TRIM(department) AS name FROM petpooja_consumption_invoices WHERE outlet_id = $1::uuid AND department IS NOT NULL AND TRIM(department) <> ''
           UNION
           SELECT TRIM(department) AS name FROM daily_consumption_entries WHERE outlet_id = $1::uuid AND department IS NOT NULL AND TRIM(department) <> ''
         ) d ORDER BY 1 ASC`,
        outlet.id
      ),
    ]);

    const dedupeCI = (rows: Array<{ name: string }>) => {
      const seen = new Map<string, string>();
      for (const r of rows) {
        const key = r.name.toLowerCase();
        if (!seen.has(key)) seen.set(key, r.name);
      }
      return Array.from(seen.values());
    };

    return NextResponse.json({
      success: true,
      outletName: outlet.name,
      supplierOptions: dedupeCI(supplierRows),
      departmentOptions: dedupeCI(departmentRows),
      purchaseSummary: purchaseSummary.filter((r) => {
        if (purchaseSearch && !r.supplierName.toLowerCase().includes(purchaseSearch)) return false;
        return true;
      }),
      cancelledPurchaseValue: purchaseSummaryTotalRows[0]?.cancelledTotal ?? 0,
      cancelledConsumptionValue: (
        await prisma.$queryRawUnsafe<Array<{ cancelledTotal: number }>>(
          `SELECT COALESCE(SUM(invoice_total), 0)::float AS "cancelledTotal"
           FROM petpooja_consumption_invoices
           WHERE outlet_id = $1::uuid
             AND invoice_date >= $2::date
             AND invoice_date < $3::date
             AND raw_payload IS NOT NULL
             AND LOWER(raw_payload->>'action_status') = 'cancelled'`,
          outlet.id,
          startStr,
          endStr
        )
      )[0]?.cancelledTotal ?? 0,
      purchaseSummaryPagination: {
        page: purchasePage,
        pageSize: purchasePageSize,
        totalCount: purchaseSummaryTotalRows[0]?.cnt ?? 0,
        totalPages: Math.max(1, Math.ceil((purchaseSummaryTotalRows[0]?.cnt ?? 0) / purchasePageSize)),
      },
      supplierInvoices: [
        ...supplierInvoices[0].map((p) => ({
          id: p.id,
          source: "imported" as const,
          purchaseId: p.purchaseId,
          mrnNo: p.mrnNo,
          invoiceNumber: p.invoiceNumber,
          invoiceDate: p.invoiceDate ? p.invoiceDate.toISOString().slice(0, 10) : null,
          supplierName: p.supplierName,
          supplierId: p.supplierId,
          status: p.status,
          paymentStatus: p.paymentStatus,
          subtotal: p.subtotal !== null ? Number(p.subtotal) : null,
          tax: p.tax !== null ? Number(p.tax) : null,
          discount: p.discount !== null ? Number(p.discount) : null,
          deliveryCharge: p.deliveryCharge !== null ? Number(p.deliveryCharge) : null,
          total: p.total !== null ? Number(p.total) : null,
        })),
        ...supplierInvoices[1].map((m) => ({
          id: m.id,
          source: "manual" as const,
          purchaseId: m.id,
          mrnNo: null,
          invoiceNumber: "Manual Entry",
          invoiceDate: m.invoiceDate,
          supplierName: m.supplierName,
          supplierId: null,
          status: "Manual",
          paymentStatus: null,
          subtotal: m.total,
          tax: null,
          discount: null,
          deliveryCharge: null,
          total: m.total,
          notes: m.notes,
        })),
      ].sort((a, b) => (b.invoiceDate ?? "").localeCompare(a.invoiceDate ?? "")),
      consumptionSummary,
      consumptionSummaryPagination: {
        page: consumptionPage,
        pageSize: purchasePageSize,
        totalCount: consumptionSummaryTotalRows[0]?.cnt ?? 0,
        totalPages: Math.max(1, Math.ceil((consumptionSummaryTotalRows[0]?.cnt ?? 0) / purchasePageSize)),
      },
      departmentInvoices: [
        ...departmentInvoices[0].map((c) => ({
          id: c.id,
          source: "imported" as const,
          consumptionInvoiceId: c.consumptionInvoiceId,
          mrnNo: c.mrnNo,
          invoiceDate: c.invoiceDate ? c.invoiceDate.toISOString().slice(0, 10) : null,
          sender: c.sender,
          receiver: c.receiver,
          department: c.department,
          subtotal: c.subtotal !== null ? Number(c.subtotal) : null,
          tax: c.tax !== null ? Number(c.tax) : null,
          discount: c.discount !== null ? Number(c.discount) : null,
          invoiceTotal: c.invoiceTotal !== null ? Number(c.invoiceTotal) : null,
          paidAmount: c.paidAmount !== null ? Number(c.paidAmount) : null,
          balance: c.balance !== null ? Number(c.balance) : null,
          lineItemCount: c.lineItemCount,
        })),
        ...departmentInvoices[1].map((m) => ({
          id: m.id,
          source: "manual" as const,
          consumptionInvoiceId: m.itemName ? `Manual: ${m.itemName}` : "Manual Entry",
          mrnNo: null,
          invoiceDate: m.invoiceDate,
          sender: null,
          receiver: m.department,
          department: m.department,
          subtotal: m.invoiceTotal,
          tax: null,
          discount: null,
          invoiceTotal: m.invoiceTotal,
          paidAmount: null,
          balance: null,
          lineItemCount: 1,
          notes: m.notes,
        })),
      ].sort((a, b) => (b.invoiceDate ?? "").localeCompare(a.invoiceDate ?? "")),
      purchasePagination: {
        page: purchasePage,
        pageSize: purchasePageSize,
        totalCount: purchaseTotalCount,
        totalPages: Math.max(1, Math.ceil(purchaseTotalCount / purchasePageSize)),
      },
      petpoojaPurchases: petpoojaPurchases.map((p) => ({
        id: p.id,
        purchaseId: p.purchaseId,
        mrnNo: p.mrnNo,
        invoiceNumber: p.invoiceNumber,
        invoiceDate: p.invoiceDate ? p.invoiceDate.toISOString().slice(0, 10) : null,
        supplierName: p.supplierName,
        supplierId: p.supplierId,
        status: p.status,
        paymentStatus: p.paymentStatus,
        subtotal: p.subtotal !== null ? Number(p.subtotal) : null,
        tax: p.tax !== null ? Number(p.tax) : null,
        discount: p.discount !== null ? Number(p.discount) : null,
        deliveryCharge: p.deliveryCharge !== null ? Number(p.deliveryCharge) : null,
        total: p.total !== null ? Number(p.total) : null,
      })),
      consumptionInvoices: consumptionInvoices.map((c) => ({
        id: c.id,
        consumptionInvoiceId: c.consumptionInvoiceId,
        mrnNo: c.mrnNo,
        invoiceDate: c.invoiceDate ? c.invoiceDate.toISOString().slice(0, 10) : null,
        sender: c.sender,
        receiver: c.receiver,
        department: c.department,
        subtotal: c.subtotal !== null ? Number(c.subtotal) : null,
        tax: c.tax !== null ? Number(c.tax) : null,
        discount: c.discount !== null ? Number(c.discount) : null,
        invoiceTotal: c.invoiceTotal !== null ? Number(c.invoiceTotal) : null,
        paidAmount: c.paidAmount !== null ? Number(c.paidAmount) : null,
        balance: c.balance !== null ? Number(c.balance) : null,
        lineItemCount: c.lineItemCount,
      })),
      dailyConsumption,
      ...data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load purchases & consumption.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const body = await request.json();
    const action = String(body?.action ?? "");

    if (action === "create_manual_purchase") {
      const rawSupplier = String(body.customSupplier ?? "").trim() || String(body.supplierName ?? "").trim();
      const transactionDate = String(body.transactionDate ?? "").trim();
      const amount = Number(body.amount);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!rawSupplier) {
        return NextResponse.json({ error: "Supplier Name or Custom Supplier is required." }, { status: 400 });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Valid transaction date (YYYY-MM-DD) is required." }, { status: 400 });
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: "Amount must be greater than zero." }, { status: 400 });
      }

      const defaultCat = await prisma.purchaseConsumptionCategory.findFirst({
        where: { organizationId: user!.organizationId, isActive: true },
        select: { id: true },
      });
      if (!defaultCat) {
        return NextResponse.json({ error: "No active category configured." }, { status: 400 });
      }

      const created = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `INSERT INTO daily_purchase_entries (outlet_id, category_id, supplier_name, transaction_date, amount, notes, recorded_by_id, updated_by_id, updated_at)
         VALUES ($1::uuid, $2::uuid, $3, $4::date, $5::numeric, $6, $7::uuid, $7::uuid, NOW())
         RETURNING id::text`,
        outlet.id,
        defaultCat.id,
        rawSupplier,
        transactionDate,
        amount,
        notes,
        user!.id
      );
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: "PURCHASE",
        entityId: created[0].id,
        afterData: {
          source: "Manual Entry",
          supplierName: rawSupplier,
          transactionDate,
          amount,
          notes,
        },
      });
      invalidateAnalyticsCache(user!.organizationId);
      return NextResponse.json({ success: true, entry: created[0] }, { status: 201 });
    }

    if (action === "create_manual_consumption") {
      const rawDept = String(body.customDepartment ?? "").trim() || String(body.department ?? "").trim();
      const itemName = String(body.itemName ?? "").trim();
      const transactionDate = String(body.transactionDate ?? "").trim();
      const amount = Number(body.amount);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!rawDept) {
        return NextResponse.json({ error: "Department or Custom Department is required." }, { status: 400 });
      }
      if (!itemName) {
        return NextResponse.json({ error: "Item is required." }, { status: 400 });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Valid transaction date (YYYY-MM-DD) is required." }, { status: 400 });
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: "Amount must be greater than zero." }, { status: 400 });
      }

      const defaultCat = await prisma.purchaseConsumptionCategory.findFirst({
        where: { organizationId: user!.organizationId, isActive: true },
        select: { id: true },
      });
      if (!defaultCat) {
        return NextResponse.json({ error: "No active category configured." }, { status: 400 });
      }

      const created = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `INSERT INTO daily_consumption_entries (outlet_id, category_id, department, item_name, transaction_date, amount, notes, recorded_by_id, updated_by_id, updated_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::date, $6::numeric, $7, $8::uuid, $8::uuid, NOW())
         RETURNING id::text`,
        outlet.id,
        defaultCat.id,
        rawDept,
        itemName,
        transactionDate,
        amount,
        notes,
        user!.id
      );
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: "CONSUMPTION",
        entityId: created[0].id,
        afterData: {
          source: "Manual Entry",
          department: rawDept,
          itemName,
          transactionDate,
          amount,
          notes,
        },
      });
      invalidateAnalyticsCache(user!.organizationId);
      return NextResponse.json({ success: true, entry: created[0] }, { status: 201 });
    }

    if (action === "create_category") {
      if (!canManageMasterData(user!.role)) {
        return NextResponse.json({ error: "Forbidden: Master data management requires Operation Manager or Admin." }, { status: 403 });
      }
      const name = String(body.name ?? "").trim();
      if (!name) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
      const created = await prisma.purchaseConsumptionCategory.create({
        data: { organizationId: user!.organizationId, name, isActive: true },
      });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: "MASTER_DATA",
        entityId: created.id,
        afterData: { name: created.name, isActive: created.isActive },
      });
      return NextResponse.json({ success: true, category: created }, { status: 201 });
    }

    if (action === "update_category") {
      if (!canManageMasterData(user!.role)) {
        return NextResponse.json({ error: "Forbidden: Master data management requires Operation Manager or Admin." }, { status: 403 });
      }
      const id = String(body.id ?? "");
      const existing = await prisma.purchaseConsumptionCategory.findFirst({
        where: { id, organizationId: user!.organizationId },
      });
      if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      const updated = await prisma.purchaseConsumptionCategory.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: body.isActive !== undefined && body.name === undefined ? "STATUS_CHANGE" : "UPDATE",
        module: "MASTER_DATA",
        entityId: updated.id,
        beforeData: { name: existing.name, isActive: existing.isActive },
        afterData: { name: updated.name, isActive: updated.isActive },
      });
      return NextResponse.json({ success: true, category: updated });
    }

    if (action === "create_purchase" || action === "create_consumption") {
      const categoryId = String(body.categoryId ?? "");
      const transactionDate = body.transactionDate ? String(body.transactionDate).trim() : "";
      const monthKey = String(body.month ?? "");
      const amount = Number(body.amount);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!categoryId) return NextResponse.json({ error: "Category is required." }, { status: 400 });
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }

      const cat = await prisma.purchaseConsumptionCategory.findFirst({
        where: { id: categoryId, organizationId: user!.organizationId },
      });
      if (!cat) return NextResponse.json({ error: "Category not found." }, { status: 404 });

      if (!transactionDate || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Valid transactionDate (YYYY-MM-DD) is required." }, { status: 400 });
      }
      const table = action === "create_purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
      const inserted = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `INSERT INTO ${table} (outlet_id, category_id, transaction_date, amount, notes, recorded_by_id, updated_by_id)
         VALUES ($1::uuid, $2::uuid, $3::date, $4::numeric, $5, $6::uuid, $6::uuid)
         RETURNING id::text`,
        outlet.id,
        categoryId,
        transactionDate,
        amount,
        notes,
        user!.id
      );
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "CREATE",
        module: action === "create_purchase" ? "PURCHASE" : "CONSUMPTION",
        entityId: inserted[0].id,
        afterData: { categoryId, transactionDate, amount, notes },
      });
      invalidateAnalyticsCache(user!.organizationId, "analytics");
      return NextResponse.json({ success: true, id: inserted[0].id }, { status: 201 });
    }

    if (action === "update_purchase" || action === "update_consumption") {
      const id = String(body.id ?? "").trim();
      const amount = Number(body.amount);
      const transactionDate = body.transactionDate ? String(body.transactionDate).trim() : null;
      const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : null;
      if (!id) return NextResponse.json({ error: "Entry ID is required." }, { status: 400 });
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Amount must be zero or positive." }, { status: 400 });
      }
      if (transactionDate && !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        return NextResponse.json({ error: "Invalid transactionDate format (YYYY-MM-DD)." }, { status: 400 });
      }

      const table = action === "update_purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
      if (isOwnRecordRequired(user!.role)) {
        const ownerRows = await prisma.$queryRawUnsafe<Array<{ recorded_by_id: string | null }>>(
          `SELECT recorded_by_id::text FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid LIMIT 1`,
          id,
          outlet.id
        );
        if (ownerRows.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
        if (ownerRows[0].recorded_by_id !== user!.id) {
          return NextResponse.json({ error: "Forbidden: Staff can only edit their own entries." }, { status: 403 });
        }
      }
      const updated = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `UPDATE ${table}
         SET amount = $1::numeric,
             transaction_date = COALESCE($2::date, transaction_date),
             notes = COALESCE($3, notes),
             updated_by_id = $4::uuid,
             updated_at = NOW()
         WHERE id = $5::uuid AND outlet_id = $6::uuid
         RETURNING id::text`,
        amount,
        transactionDate,
        notes,
        user!.id,
        id,
        outlet.id
      );
      if (updated.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "UPDATE",
        module: action === "update_purchase" ? "PURCHASE" : "CONSUMPTION",
        entityId: updated[0].id,
        afterData: { amount, transactionDate, notes },
      });
      invalidateAnalyticsCache(user!.organizationId, "analytics");
      return NextResponse.json({ success: true, id: updated[0].id });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save changes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") ?? "").trim();
    const type = String(searchParams.get("type") ?? "").trim();
    if (!id || (type !== "purchase" && type !== "consumption")) {
      return NextResponse.json({ error: "Valid id and type (purchase|consumption) are required." }, { status: 400 });
    }

    const table = type === "purchase" ? "daily_purchase_entries" : "daily_consumption_entries";
    if (isOwnRecordRequired(user!.role)) {
      const ownerRows = await prisma.$queryRawUnsafe<Array<{ recorded_by_id: string | null }>>(
        `SELECT recorded_by_id::text FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid LIMIT 1`,
        id,
        outlet.id
      );
      if (ownerRows.length === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
      if (ownerRows[0].recorded_by_id !== user!.id) {
        return NextResponse.json({ error: "Forbidden: Staff can only delete their own entries." }, { status: 403 });
      }
    }
    const deleted = await prisma.$executeRawUnsafe(
      `DELETE FROM ${table} WHERE id = $1::uuid AND outlet_id = $2::uuid`,
      id,
      outlet.id
    );
    if (deleted === 0) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    await recordActivity(prisma, {
      organizationId: user!.organizationId,
      outletId: outlet.id,
      actorUserId: user!.id,
      actorRole: user!.role,
      action: "DELETE",
      module: type === "purchase" ? "PURCHASE" : "CONSUMPTION",
      entityId: id,
    });
    invalidateAnalyticsCache(user!.organizationId, "analytics");
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete entry.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

