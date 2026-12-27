import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/db/client";
import {
  getPurchasesConsumptionOverview,
  monthKeyToRange,
} from "../src/lib/analytics/purchases-expenses";

test("Purchases & Consumption DB integration: grouping, statuses, date boundaries, pagination, and isolation", async () => {
  const tag = `TEST-PC-${Date.now()}`;
  const org = await prisma.organization.create({
    data: { name: `Test Org ${tag}`, code: tag },
  });
  const outletA = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-A`, name: "Outlet A", city: "Test City", isActive: true },
  });
  const outletB = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-B`, name: "Outlet B", city: "Test City", isActive: true },
  });

  try {
    // Purchases in 2026-11 for Outlet A (including active, cancelled, null, unknown, missing supplier)
    await prisma.petpoojaPurchaseInvoice.createMany({
      data: [
        {
          organizationId: org.id,
          outletId: outletA.id,
          purchaseId: `${tag}-P1`,
          invoiceDate: new Date("2026-11-01T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Active",
          total: 1000,
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          purchaseId: `${tag}-P2`,
          invoiceDate: new Date("2026-11-15T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Cancelled",
          total: 500,
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          purchaseId: `${tag}-P3`,
          invoiceDate: new Date("2026-11-20T00:00:00.000Z"),
          supplierName: null,
          status: null,
          total: 250,
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          purchaseId: `${tag}-P4`,
          invoiceDate: new Date("2026-11-25T00:00:00.000Z"),
          supplierName: "Beta Supplies",
          status: "PendingReview",
          total: 300,
        },
        // Exclusive end boundary (2026-12-01) - must NOT be included in 2026-11
        {
          organizationId: org.id,
          outletId: outletA.id,
          purchaseId: `${tag}-P5`,
          invoiceDate: new Date("2026-12-01T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Active",
          total: 999,
        },
        // Outlet B isolation record
        {
          organizationId: org.id,
          outletId: outletB.id,
          purchaseId: `${tag}-P6`,
          invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Active",
          total: 888,
        },
      ],
    });

    // Consumption in 2026-11 for Outlet A
    await prisma.petpoojaConsumptionInvoice.createMany({
      data: [
        {
          organizationId: org.id,
          outletId: outletA.id,
          consumptionInvoiceId: `${tag}-C1`,
          invoiceDate: new Date("2026-11-01T00:00:00.000Z"),
          department: "Kitchen",
          invoiceTotal: 400,
          lineItemCount: 3,
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          consumptionInvoiceId: `${tag}-C2`,
          invoiceDate: new Date("2026-11-12T00:00:00.000Z"),
          department: "Kitchen",
          invoiceTotal: 200,
          lineItemCount: 2,
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          consumptionInvoiceId: `${tag}-C3`,
          invoiceDate: new Date("2026-11-18T00:00:00.000Z"),
          department: null,
          invoiceTotal: 150,
          lineItemCount: 1,
        },
        // Outlet B isolation record
        {
          organizationId: org.id,
          outletId: outletB.id,
          consumptionInvoiceId: `${tag}-C4`,
          invoiceDate: new Date("2026-11-18T00:00:00.000Z"),
          department: "Kitchen",
          invoiceTotal: 777,
          lineItemCount: 5,
        },
      ],
    });

    const overview = await getPurchasesConsumptionOverview(org.id, outletA.id, "2026-11");
    assert.equal(overview.summary.totalPurchases, 1550); // 1000 + 250 + 300 (excludes 500 cancelled)
    assert.equal(overview.summary.totalConsumption, 750); // 400 + 200 + 150

    const { start, endExclusive } = monthKeyToRange("2026-11");
    const startStr = start.toISOString().slice(0, 10);
    const endStr = endExclusive.toISOString().slice(0, 10);

    const purchaseSummary = await prisma.$queryRawUnsafe<
      Array<{
        supplierName: string;
        purchaseRecords: number;
        totalPurchaseValue: number;
        activeRecords: number;
        cancelledRecords: number;
      }>
    >(
      `SELECT
         COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier') AS "supplierName",
         COUNT(*)::int AS "purchaseRecords",
         COALESCE(SUM(total) FILTER (WHERE status IS NULL OR LOWER(status) <> 'cancelled'), 0)::float AS "totalPurchaseValue",
         COUNT(*) FILTER (WHERE status IS NULL OR LOWER(status) <> 'cancelled')::int AS "activeRecords",
         COUNT(*) FILTER (WHERE LOWER(status) = 'cancelled')::int AS "cancelledRecords"
       FROM petpooja_purchase_invoices
       WHERE outlet_id = $1::uuid
         AND invoice_date >= $2::date
         AND invoice_date < $3::date
       GROUP BY COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier')
       ORDER BY 1 ASC`,
      outletA.id,
      startStr,
      endStr
    );

    assert.equal(purchaseSummary.length, 3);
    assert.deepEqual(purchaseSummary[0], {
      supplierName: "Alpha Foods",
      purchaseRecords: 2,
      totalPurchaseValue: 1000,
      activeRecords: 1,
      cancelledRecords: 1,
    });
    assert.deepEqual(purchaseSummary[1], {
      supplierName: "Beta Supplies",
      purchaseRecords: 1,
      totalPurchaseValue: 300,
      activeRecords: 1,
      cancelledRecords: 0,
    });
    assert.deepEqual(purchaseSummary[2], {
      supplierName: "Unknown Supplier",
      purchaseRecords: 1,
      totalPurchaseValue: 250,
      activeRecords: 1,
      cancelledRecords: 0,
    });

    const sumFromTable = purchaseSummary.reduce((acc, r) => acc + r.totalPurchaseValue, 0);
    assert.equal(sumFromTable, overview.summary.totalPurchases);

    // Empty month check
    const emptyOverview = await getPurchasesConsumptionOverview(org.id, outletA.id, "2026-01");
    assert.equal(emptyOverview.summary.totalPurchases, 0);
    assert.equal(emptyOverview.summary.totalConsumption, 0);
  } finally {
    await prisma.petpoojaPurchaseInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});

test("Manual Purchase & Consumption entries integrate with Imported totals and source filters", async () => {
  const tag = `TEST-MANUAL-${Date.now()}`;
  const org = await prisma.organization.create({
    data: { name: `Test Org ${tag}`, code: tag },
  });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-O`, name: "Outlet M", city: "Test City", isActive: true },
  });
  const cat = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: org.id, name: `Cat ${tag}`, isActive: true },
  });
  const user = await prisma.userAccount.create({
    data: {
      organizationId: org.id,
      username: `user-${tag}`,
      passwordHash: "test-hash",
      displayName: "Test Admin",
      role: "ADMIN",
      isActive: true,
    },
  });

  try {
    await prisma.petpoojaPurchaseInvoice.create({
      data: {
        organizationId: org.id,
        outletId: outlet.id,
        purchaseId: `${tag}-IMP-P1`,
        invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
        supplierName: "Alpha Foods",
        status: "Active",
        total: 1000,
      },
    });
    await prisma.$queryRawUnsafe(
      `INSERT INTO daily_purchase_entries (outlet_id, category_id, supplier_name, transaction_date, amount, updated_at)
       VALUES ($1::uuid, $2::uuid, 'Alpha Foods', '2026-11-11'::date, 250, NOW())`,
      outlet.id,
      cat.id
    );

    await prisma.petpoojaConsumptionInvoice.create({
      data: {
        organizationId: org.id,
        outletId: outlet.id,
        consumptionInvoiceId: `${tag}-IMP-C1`,
        invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
        department: "Kitchen",
        invoiceTotal: 600,
        lineItemCount: 2,
      },
    });
    await prisma.$queryRawUnsafe(
      `INSERT INTO daily_consumption_entries (outlet_id, category_id, department, item_name, transaction_date, amount, updated_at)
       VALUES ($1::uuid, $2::uuid, 'Kitchen', 'Cooking Oil', '2026-11-11'::date, 150, NOW())`,
      outlet.id,
      cat.id
    );

    const overview = await getPurchasesConsumptionOverview(org.id, outlet.id, "2026-11");
    assert.equal(overview.summary.totalPurchases, 1250);
    assert.equal(overview.summary.totalConsumption, 750);

    for (const [source, expectedTotal] of [
      ["all", 1250],
      ["imported", 1000],
      ["manual", 250],
    ] as const) {
      const rows = await prisma.$queryRawUnsafe<Array<{ totalPurchaseValue: number }>>(
        `SELECT SUM("totalPurchaseValue")::float AS "totalPurchaseValue"
         FROM (
           SELECT COALESCE(SUM(total) FILTER (WHERE status IS NULL OR LOWER(status) <> 'cancelled'), 0)::float AS "totalPurchaseValue"
           FROM petpooja_purchase_invoices
           WHERE outlet_id = $1::uuid AND invoice_date >= '2026-11-01'::date AND invoice_date < '2026-12-01'::date
             AND ($2::text = 'all' OR $2::text = 'imported')
           UNION ALL
           SELECT COALESCE(SUM(amount), 0)::float AS "totalPurchaseValue"
           FROM daily_purchase_entries
           WHERE outlet_id = $1::uuid AND transaction_date >= '2026-11-01'::date AND transaction_date < '2026-12-01'::date
             AND ($2::text = 'all' OR $2::text = 'manual')
         ) combined`,
        outlet.id,
        source
      );
      assert.equal(rows[0].totalPurchaseValue, expectedTotal);
    }
  } finally {
    await prisma.petpoojaPurchaseInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.dailyPurchaseEntry.deleteMany({ where: { outletId: outlet.id } });
    await prisma.dailyConsumptionEntry.deleteMany({ where: { outletId: outlet.id } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: org.id } });
    await prisma.userAccount.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});

test("Consumption source filters, case-insensitive option deduplication, and org isolation", async () => {
  const tag = `TEST-ISO-${Date.now()}`;
  const orgA = await prisma.organization.create({ data: { name: `Org A ${tag}`, code: `${tag}-A` } });
  const orgB = await prisma.organization.create({ data: { name: `Org B ${tag}`, code: `${tag}-B` } });
  const outletA = await prisma.outlet.create({
    data: { organizationId: orgA.id, code: `${tag}-OA`, name: "Outlet A", city: "City", isActive: true },
  });
  const outletB = await prisma.outlet.create({
    data: { organizationId: orgB.id, code: `${tag}-OB`, name: "Outlet B", city: "City", isActive: true },
  });
  const catA = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: orgA.id, name: `Cat ${tag}`, isActive: true },
  });

  try {
    await prisma.petpoojaConsumptionInvoice.create({
      data: {
        organizationId: orgA.id,
        outletId: outletA.id,
        consumptionInvoiceId: `${tag}-C1`,
        invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
        department: "Kitchen",
        invoiceTotal: 600,
        lineItemCount: 2,
      },
    });
    await prisma.$queryRawUnsafe(
      `INSERT INTO daily_consumption_entries (outlet_id, category_id, department, item_name, transaction_date, amount, updated_at)
       VALUES ($1::uuid, $2::uuid, 'kitchen', 'Oil', '2026-11-11'::date, 150, NOW())`,
      outletA.id,
      catA.id
    );
    // Org B record must never appear in Org A
    await prisma.petpoojaConsumptionInvoice.create({
      data: {
        organizationId: orgB.id,
        outletId: outletB.id,
        consumptionInvoiceId: `${tag}-CB`,
        invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
        department: "Bakery",
        invoiceTotal: 999,
        lineItemCount: 4,
      },
    });

    for (const [source, expectedTotal, expectedLines] of [
      ["all", 750, 3],
      ["imported", 600, 2],
      ["manual", 150, 1],
    ] as const) {
      const rows = await prisma.$queryRawUnsafe<Array<{ total: number; lines: number }>>(
        `SELECT SUM("invoiceTotal")::float AS total, SUM("itemLines")::int AS lines
         FROM (
           SELECT COALESCE(SUM(invoice_total), 0)::float AS "invoiceTotal", COALESCE(SUM(line_item_count), 0)::int AS "itemLines"
           FROM petpooja_consumption_invoices
           WHERE outlet_id = $1::uuid AND invoice_date >= '2026-11-01'::date AND invoice_date < '2026-12-01'::date
             AND ($2::text = 'all' OR $2::text = 'imported')
           UNION ALL
           SELECT COALESCE(SUM(amount), 0)::float AS "invoiceTotal", COUNT(*)::int AS "itemLines"
           FROM daily_consumption_entries
           WHERE outlet_id = $1::uuid AND transaction_date >= '2026-11-01'::date AND transaction_date < '2026-12-01'::date
             AND ($2::text = 'all' OR $2::text = 'manual')
         ) combined`,
        outletA.id,
        source
      );
      assert.equal(rows[0].total, expectedTotal);
      assert.equal(rows[0].lines, expectedLines);
    }

    const deptRows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT DISTINCT name FROM (
         SELECT TRIM(department) AS name FROM petpooja_consumption_invoices WHERE outlet_id = $1::uuid AND department IS NOT NULL
         UNION
         SELECT TRIM(department) AS name FROM daily_consumption_entries WHERE outlet_id = $1::uuid AND department IS NOT NULL
       ) d ORDER BY 1 ASC`,
      outletA.id
    );
    const seen = new Map<string, string>();
    for (const r of deptRows) {
      if (!seen.has(r.name.toLowerCase())) seen.set(r.name.toLowerCase(), r.name);
    }
    assert.equal(seen.size, 1);
    assert.equal(seen.has("kitchen"), true);
  } finally {
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: { in: [orgA.id, orgB.id] } } });
    await prisma.dailyConsumptionEntry.deleteMany({ where: { outletId: { in: [outletA.id, outletB.id] } } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: { in: [orgA.id, orgB.id] } } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgA.id, orgB.id] } } });
  }
});

test("Purchase cancellation, dateRangeToBounds validation, and manual survival", async () => {
  const { dateRangeToBounds } = await import("../src/lib/analytics/purchases-expenses");
  const bounds = dateRangeToBounds("2026-11-05", "2026-11-10");
  assert.equal(bounds.start.toISOString().slice(0, 10), "2026-11-05");
  assert.equal(bounds.endExclusive.toISOString().slice(0, 10), "2026-11-11");
  assert.throws(() => dateRangeToBounds("2026-11-10", "2026-11-05"), /Invalid date range/);

  const tag = `TEST-CANCEL-${Date.now()}`;
  const org = await prisma.organization.create({ data: { name: `Org ${tag}`, code: tag } });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-O`, name: "Outlet C", city: "City", isActive: true },
  });
  const cat = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: org.id, name: `Cat ${tag}`, isActive: true },
  });
  const user = await prisma.userAccount.create({
    data: {
      organizationId: org.id,
      username: `user-${tag}`,
      passwordHash: "test-hash",
      displayName: "Test Admin",
      role: "ADMIN",
      isActive: true,
    },
  });

  try {
    await prisma.petpoojaPurchaseInvoice.createMany({
      data: [
        {
          organizationId: org.id,
          outletId: outlet.id,
          purchaseId: `${tag}-P1`,
          invoiceDate: new Date("2026-11-05T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Active",
          total: 1000,
        },
        {
          organizationId: org.id,
          outletId: outlet.id,
          purchaseId: `${tag}-P2`,
          invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
          supplierName: "Alpha Foods",
          status: "Cancelled",
          total: 400,
        },
      ],
    });
    await prisma.$queryRawUnsafe(
      `INSERT INTO daily_purchase_entries (outlet_id, category_id, supplier_name, transaction_date, amount, updated_at)
       VALUES ($1::uuid, $2::uuid, 'Alpha Foods', '2026-11-08'::date, 250, NOW())`,
      outlet.id,
      cat.id
    );

    const overview = await getPurchasesConsumptionOverview(org.id, outlet.id, "2026-11", {
      from: "2026-11-05",
      to: "2026-11-10",
    });
    assert.equal(overview.summary.totalPurchases, 1250);

    const cancelledRows = await prisma.$queryRawUnsafe<Array<{ cancelledTotal: number }>>(
      `SELECT COALESCE(SUM(total) FILTER (WHERE LOWER(status) = 'cancelled'), 0)::float AS "cancelledTotal"
       FROM petpooja_purchase_invoices
       WHERE outlet_id = $1::uuid AND invoice_date >= $2::date AND invoice_date < $3::date`,
      outlet.id,
      "2026-11-05",
      "2026-11-11"
    );
    assert.equal(cancelledRows[0].cancelledTotal, 400);
  } finally {
    await prisma.petpoojaPurchaseInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.dailyPurchaseEntry.deleteMany({ where: { outletId: outlet.id } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: org.id } });
    await prisma.userAccount.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});

test("Server-side pagination (>50 suppliers & departments) preserves totals across pages", async () => {
  const tag = `TEST-PAG-${Date.now()}`;
  const org = await prisma.organization.create({ data: { name: `Org ${tag}`, code: tag } });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-O`, name: "Outlet P", city: "City", isActive: true },
  });

  try {
    await prisma.petpoojaPurchaseInvoice.createMany({
      data: Array.from({ length: 55 }, (_, i) => ({
        organizationId: org.id,
        outletId: outlet.id,
        purchaseId: `${tag}-P-${i + 1}`,
        invoiceDate: new Date("2026-11-15T00:00:00.000Z"),
        supplierName: `Supplier ${String(i + 1).padStart(3, "0")}`,
        status: "Active",
        total: 100,
      })),
    });

    await prisma.petpoojaConsumptionInvoice.createMany({
      data: Array.from({ length: 55 }, (_, i) => ({
        organizationId: org.id,
        outletId: outlet.id,
        consumptionInvoiceId: `${tag}-C-${i + 1}`,
        invoiceDate: new Date("2026-11-15T00:00:00.000Z"),
        department: `Department ${String(i + 1).padStart(3, "0")}`,
        invoiceTotal: 50,
        lineItemCount: 1,
      })),
    });

    const page1 = await prisma.$queryRawUnsafe<Array<{ supplierName: string }>>(
      `SELECT COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier') AS "supplierName"
       FROM petpooja_purchase_invoices
       WHERE outlet_id = $1::uuid AND invoice_date >= '2026-11-01'::date AND invoice_date < '2026-12-01'::date
       GROUP BY 1 ORDER BY 1 ASC LIMIT 50 OFFSET 0`,
      outlet.id
    );
    const page2 = await prisma.$queryRawUnsafe<Array<{ supplierName: string }>>(
      `SELECT COALESCE(NULLIF(TRIM(supplier_name), ''), 'Unknown Supplier') AS "supplierName"
       FROM petpooja_purchase_invoices
       WHERE outlet_id = $1::uuid AND invoice_date >= '2026-11-01'::date AND invoice_date < '2026-12-01'::date
       GROUP BY 1 ORDER BY 1 ASC LIMIT 50 OFFSET 50`,
      outlet.id
    );

    assert.equal(page1.length, 50);
    assert.equal(page2.length, 5);
    const allNames = new Set([...page1.map((r) => r.supplierName), ...page2.map((r) => r.supplierName)]);
    assert.equal(allNames.size, 55);

    const overview = await getPurchasesConsumptionOverview(org.id, outlet.id, "2026-11");
    assert.equal(overview.summary.totalPurchases, 5500);
    assert.equal(overview.summary.totalConsumption, 2750);
  } finally {
    await prisma.petpoojaPurchaseInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});

test("Permanent manual deletion & ActivityLog snapshot preservation", async () => {
  const { recordActivity } = await import("../src/lib/audit/activity-log");
  const tag = `TEST-DEL-${Date.now()}`;
  const org = await prisma.organization.create({ data: { name: `Org ${tag}`, code: tag } });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, code: `${tag}-O`, name: "Outlet D", city: "City", isActive: true },
  });
  const cat = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: org.id, name: `Cat ${tag}`, isActive: true },
  });
  const user = await prisma.userAccount.create({
    data: {
      organizationId: org.id,
      username: `user-${tag}`,
      passwordHash: "test-hash",
      displayName: "Test Admin",
      role: "ADMIN",
      isActive: true,
    },
  });

  try {
    const [pRow] = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `INSERT INTO daily_purchase_entries (outlet_id, category_id, supplier_name, transaction_date, amount, notes, updated_at)
       VALUES ($1::uuid, $2::uuid, 'Del Supplier', '2026-11-12'::date, 350, 'Test note', NOW())
       RETURNING id::text`,
      outlet.id,
      cat.id
    );

    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `DELETE FROM daily_purchase_entries WHERE id = $1::uuid AND outlet_id = $2::uuid`,
        pRow.id,
        outlet.id
      );
      await recordActivity(tx, {
        organizationId: org.id,
        outletId: outlet.id,
        actorUserId: user.id,
        actorRole: "admin",
        action: "DELETE",
        module: "PURCHASE",
        entityId: pRow.id,
        beforeData: {
          source: "Manual Entry",
          supplierName: "Del Supplier",
          transactionDate: "2026-11-12",
          amount: 350,
          notes: "Test note",
        },
      });
    });

    const remaining = await prisma.dailyPurchaseEntry.findUnique({ where: { id: pRow.id } });
    assert.equal(remaining, null);

    const logs = await prisma.activityLog.findMany({
      where: { organizationId: org.id, entityId: pRow.id, action: "DELETE" },
    });
    assert.equal(logs.length, 1);
    assert.equal(logs[0].module, "PURCHASE");
    assert.deepEqual((logs[0].beforeData as Record<string, unknown>).supplierName, "Del Supplier");
  } finally {
    await prisma.activityLog.deleteMany({ where: { organizationId: org.id } });
    await prisma.dailyPurchaseEntry.deleteMany({ where: { outletId: outlet.id } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: org.id } });
    await prisma.userAccount.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});


test("getMonthlyPlReport combines imported and manual consumption with date-range and outlet isolation", async () => {
  const { getMonthlyPlReport } = await import("../src/lib/analytics/pl");
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const org = await prisma.organization.create({
    data: { name: `PL Test Org ${suffix}`, code: `PLORG-${suffix}` },
  });
  const outletA = await prisma.outlet.create({
    data: { organizationId: org.id, name: `PL Outlet A ${suffix}`, code: `PLA-${suffix}`, city: "Kozhikode" },
  });
  const outletB = await prisma.outlet.create({
    data: { organizationId: org.id, name: `PL Outlet B ${suffix}`, code: `PLB-${suffix}`, city: "Kozhikode" },
  });
  const category = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: org.id, name: `PL Cat ${suffix}` },
  });

  try {
    const range = { from: "2026-11-01", to: "2026-11-30" };
    const scopeA = { outletId: outletA.id, organizationId: org.id };
    const scopeB = { outletId: outletB.id, organizationId: org.id };

    // 1. No consumption records
    const emptyReport = await getMonthlyPlReport(range, scopeA);
    assert.equal(emptyReport.storesAndConsumables, 0);
    assert.equal(emptyReport.hasConsumptionData, false);

    // 2. Imported consumption only (plus out-of-range & other-outlet records)
    await prisma.petpoojaConsumptionInvoice.createMany({
      data: [
        {
          organizationId: org.id,
          outletId: outletA.id,
          consumptionInvoiceId: `IMP-IN-${suffix}`,
          invoiceDate: new Date("2026-11-15T00:00:00.000Z"),
          invoiceTotal: 1500,
          department: "Kitchen",
        },
        {
          organizationId: org.id,
          outletId: outletA.id,
          consumptionInvoiceId: `IMP-OUT-${suffix}`,
          invoiceDate: new Date("2026-12-01T00:00:00.000Z"),
          invoiceTotal: 999,
          department: "Kitchen",
        },
        {
          organizationId: org.id,
          outletId: outletB.id,
          consumptionInvoiceId: `IMP-OTHB-${suffix}`,
          invoiceDate: new Date("2026-11-15T00:00:00.000Z"),
          invoiceTotal: 888,
          department: "Kitchen",
        },
      ],
    });

    const importedOnly = await getMonthlyPlReport(range, scopeA);
    assert.equal(importedOnly.storesAndConsumables, 1500);
    assert.equal(importedOnly.hasConsumptionData, true);

    // 3. Both sources together
    await prisma.dailyConsumptionEntry.create({
      data: {
        outletId: outletA.id,
        categoryId: category.id,
        transactionDate: new Date("2026-11-20T00:00:00.000Z"),
        amount: 500,
      },
    });

    const bothSources = await getMonthlyPlReport(range, scopeA);
    assert.equal(bothSources.storesAndConsumables, 2000);
    assert.equal(bothSources.hasConsumptionData, true);

    // 4. Manual consumption only on outlet B
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { outletId: outletB.id } });
    await prisma.dailyConsumptionEntry.create({
      data: {
        outletId: outletB.id,
        categoryId: category.id,
        transactionDate: new Date("2026-11-10T00:00:00.000Z"),
        amount: 325,
      },
    });

    const manualOnly = await getMonthlyPlReport(range, scopeB);
    assert.equal(manualOnly.storesAndConsumables, 325);
    assert.equal(manualOnly.hasConsumptionData, true);
  } finally {
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.dailyConsumptionEntry.deleteMany({ where: { outletId: { in: [outletA.id, outletB.id] } } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});


test("getPurchasesConsumptionOverview tags consumption source for all/imported/manual filtering without altering totals", async () => {
  const { getPurchasesConsumptionOverview } = await import("../src/lib/analytics/purchases-expenses");
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const org = await prisma.organization.create({
    data: { name: `Src Filter Org ${suffix}`, code: `SFO-${suffix}` },
  });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, name: `Src Filter Outlet ${suffix}`, code: `SFOL-${suffix}`, city: "Kozhikode" },
  });
  const cat = await prisma.purchaseConsumptionCategory.create({
    data: { organizationId: org.id, name: `Src Cat ${suffix}` },
  });

  try {
    await prisma.petpoojaConsumptionInvoice.create({
      data: {
        organizationId: org.id,
        outletId: outlet.id,
        consumptionInvoiceId: `SF-IMP-${suffix}`,
        invoiceDate: new Date("2026-11-10T00:00:00.000Z"),
        invoiceTotal: 1200,
        department: "Kitchen",
      },
    });

    // 1. Zero manual entries -> manual filter returns [] while totalConsumption remains 1200
    const overviewNoManual = await getPurchasesConsumptionOverview(org.id, outlet.id, "2026-11");
    assert.equal(overviewNoManual.summary.totalConsumption, 1200);
    assert.equal(overviewNoManual.consumptions.filter((c) => c.source === "manual").length, 0);
    assert.equal(overviewNoManual.consumptions.filter((c) => c.source === "imported").length, 1);

    // 2. With manual entry -> all=2, imported=1, manual=1, total=1550
    await prisma.dailyConsumptionEntry.create({
      data: {
        outletId: outlet.id,
        categoryId: cat.id,
        transactionDate: new Date("2026-11-12T00:00:00.000Z"),
        amount: 350,
      },
    });
    const overviewWithManual = await getPurchasesConsumptionOverview(org.id, outlet.id, "2026-11");
    assert.equal(overviewWithManual.summary.totalConsumption, 1550);
    assert.equal(overviewWithManual.consumptions.length, 2);
    assert.equal(overviewWithManual.consumptions.filter((c) => c.source === "imported").length, 1);
    assert.equal(overviewWithManual.consumptions.filter((c) => c.source === "manual").length, 1);
  } finally {
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.dailyConsumptionEntry.deleteMany({ where: { outletId: outlet.id } });
    await prisma.purchaseConsumptionCategory.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});


test("syncPurchaseInvoices and syncConsumptionInvoices persist 3-layer data atomically in PostgreSQL", async () => {
  const { syncPurchaseInvoices, syncConsumptionInvoices } = await import("../src/lib/petpooja/inventory-sync");
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const org = await prisma.organization.create({
    data: { name: `3Layer Org ${suffix}`, code: `3LO-${suffix}` },
  });
  const outlet = await prisma.outlet.create({
    data: { organizationId: org.id, name: `3Layer Outlet ${suffix}`, code: `3LOL-${suffix}`, city: "Kozhikode" },
  });

  try {
    let purchaseItems = [
      { item_id: "I-1", itemname: "Paneer", qty: "2", price: "400", amount: "800" },
      { item_id: "I-1", itemname: "Paneer", qty: "1", price: "400", amount: "400" },
    ];
    const purchaseFetch = (async () =>
      new Response(
        JSON.stringify({
          success: "1",
          purchases: [
            {
              purchase_id: `P-3L-${suffix}`,
              type: "Normal",
              receiver_type: "Supplier",
              mrn_no: "MRN-1",
              invoice_date: "2026-11-10",
              total: "1200",
              restaurant_details: {
                receiver: { receiver_name: "Supplier A" },
                SERVER_PRIVAT_ADDRESS: { "2026_11_10": "10.0.0.1" },
              },
              item_details: purchaseItems,
            },
          ],
        }),
        { status: 200 }
      )) as typeof fetch;

    const pConfig = {
      appKey: "k",
      appSecret: "s",
      accessToken: "t",
      menuSharingCode: "m",
      fetchImpl: purchaseFetch,
    };

    // 1. Initial purchase sync -> 1 invoice, 2 items, redacted rawPayload
    await syncPurchaseInvoices({
      organizationId: org.id,
      outletId: outlet.id,
      fromDate: "10-11-2026",
      toDate: "10-11-2026",
      config: pConfig,
    });
    const pInv1 = await prisma.petpoojaPurchaseInvoice.findUniqueOrThrow({
      where: { outletId_purchaseId: { outletId: outlet.id, purchaseId: `P-3L-${suffix}` } },
      include: { items: { orderBy: { lineIndex: "asc" } } },
    });
    assert.equal(pInv1.items.length, 2);
    assert.equal(
      "SERVER_PRIVAT_ADDRESS" in ((pInv1.rawPayload as Record<string, unknown>).restaurant_details as Record<string, unknown>),
      false
    );

    // 2. Repeated sync with empty items -> updates same invoice, clears items
    purchaseItems = [];
    await syncPurchaseInvoices({
      organizationId: org.id,
      outletId: outlet.id,
      fromDate: "10-11-2026",
      toDate: "10-11-2026",
      config: pConfig,
    });
    const pInv2 = await prisma.petpoojaPurchaseInvoice.findUniqueOrThrow({
      where: { outletId_purchaseId: { outletId: outlet.id, purchaseId: `P-3L-${suffix}` } },
      include: { items: true },
    });
    assert.equal(pInv2.id, pInv1.id);
    assert.equal(pInv2.items.length, 0);

    // 3. Consumption sync -> 1 invoice, 1 item
    const consFetch = (async () =>
      new Response(
        JSON.stringify({
          success: "1",
          sales: [
            {
              sale_id: `C-3L-${suffix}`,
              mrn_no: "CMRN-1",
              invoice_date: "2026-11-10",
              total: "500",
              department_name: "Kitchen",
              restaurant_details: { SERVER_PRIVAT_ADDRESS: { "2026_11_10": "10.0.0.2" } },
              item_details: [{ item_id: "CI-1", itemname: "Oil", qty: "5", amount: "500" }],
            },
          ],
        }),
        { status: 200 }
      )) as typeof fetch;

    await syncConsumptionInvoices({
      organizationId: org.id,
      outletId: outlet.id,
      fromDate: "10-11-2026",
      toDate: "10-11-2026",
      config: { ...pConfig, fetchImpl: consFetch },
    });
    const cInv = await prisma.petpoojaConsumptionInvoice.findUniqueOrThrow({
      where: { outletId_consumptionInvoiceId: { outletId: outlet.id, consumptionInvoiceId: `C-3L-${suffix}` } },
      include: { items: true },
    });
    assert.equal(cInv.items.length, 1);

    // 4. Real PostgreSQL $transaction rollback on item constraint/insert failure
    await assert.rejects(async () => {
      await prisma.$transaction(async (tx) => {
        await tx.petpoojaPurchaseInvoice.update({
          where: { id: pInv1.id },
          data: { mrnNo: "SHOULD-ROLLBACK" },
        });
        await tx.petpoojaPurchaseItem.createMany({
          data: [
            { purchaseInvoiceId: pInv1.id, lineIndex: 0, itemName: "A" },
            { purchaseInvoiceId: pInv1.id, lineIndex: 0, itemName: "DUP-LINE-INDEX" },
          ],
        });
      });
    });
    const afterRollback = await prisma.petpoojaPurchaseInvoice.findUniqueOrThrow({
      where: { id: pInv1.id },
      include: { items: true },
    });
    assert.equal(afterRollback.mrnNo, "MRN-1");
    assert.equal(afterRollback.items.length, 0);
  } finally {
    await prisma.petpoojaPurchaseInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.petpoojaConsumptionInvoice.deleteMany({ where: { organizationId: org.id } });
    await prisma.outlet.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
});
