import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { normalizePetpoojaOrder } from "../src/lib/petpooja/normalizer";
import { PetpoojaIngestionService, type IngestionPrismaClient, type IngestionTransactionClient } from "../src/lib/petpooja/ingestion-service";
import { BackfillStateStore, resolveBackfillRange, runHistoricalBackfill } from "../src/lib/petpooja/enrich-backfill";
import type { PetpoojaPullOrderEntry } from "../src/types/petpooja";
import type { PetpoojaResolver, OutletResolutionContext } from "../src/lib/petpooja/resolver";

function makeEntry(overrides: Partial<PetpoojaPullOrderEntry["Order"]> = {}, itemOverrides: Partial<PetpoojaPullOrderEntry["OrderItem"][0]> = {}): PetpoojaPullOrderEntry {
  return {
    Restaurant: {
      restaurantid: "1",
      res_name: "Gulmohar",
      address: "Kozhikode",
      contact_information: "0000000000",
      restID: "REST-1",
    },
    Customer: { name: "Guest", address: "City", phone: "9999999999" },
    Order: {
      orderID: "ORD-100",
      refId: "REF-1",
      delivery_charges: "30.00",
      container_charges: "15.00",
      order_type: "Dine In",
      sub_order_type: "AC Dining",
      payment_type: "Part Payment",
      custom_payment_type: "UPI",
      table_no: "T-04",
      no_of_persons: "4",
      discount_total: "20.00",
      tax_total: "25.00",
      round_off: "0.50",
      core_total: "500.00",
      total: "550.50",
      created_on: "2026-11-26 19:30:00",
      order_from: "POS",
      order_date: "2026-11-26",
      status: "Success",
      service_charge: "10.00",
      biller_name: "Anil",
      fa_name: "Ravi",
      cancel_order_description: "",
      part_payment: [
        { payment_type: "Cash", amount: "200.00" },
        { payment_type: "Card", amount: "350.50", custom_payment_type: "Visa" },
      ],
      ...overrides,
    },
    OrderItem: [
      {
        itemid: "101",
        itemcode: "BIR-1",
        name: "Malabar Biryani",
        price: "250.00",
        quantity: "2",
        total: "500.00",
        total_tax: "25.00",
        total_discount: "20.00",
        specialnotes: "Less spicy",
        item_tax_info: { total_tax_i: 25, tax_i: { cgst: { value: 12.5, name: "CGST" } } },
        addon: [
          { addonid: "A1", group_name: "Sides", name: "Extra Raita", price: "30.00", quantity: "1", addon_sap_code: "SAP-A1" },
          { addonid: "A2", group_name: "Sides", name: "Papad", price: "10.00", quantity: "2" },
        ],
        ...itemOverrides,
      },
    ],
  };
}

test("normalizer extracts all additional order, payment, staff, charge, and item customization fields", () => {
  const res = normalizePetpoojaOrder(makeEntry({ cancel_order_description: "Customer left" }));
  assert.equal(res.success, true);
  assert.ok(res.order);
  const o = res.order;
  assert.equal(o.orderFrom, "POS");
  assert.equal(o.subOrderType, "AC Dining");
  assert.equal(o.paymentType, "Part Payment");
  assert.equal(o.customPaymentType, "UPI");
  assert.equal(o.tableNo, "T-04");
  assert.equal(o.noOfPersons, 4);
  assert.equal(o.billerName, "Anil");
  assert.equal(o.faName, "Ravi");
  assert.equal(o.cancelOrderDescription, "Customer left");
  assert.equal(o.serviceCharge?.toString(), "10");
  assert.equal(o.deliveryCharges?.toString(), "30");
  assert.equal(o.containerCharges?.toString(), "15");
  assert.equal(o.roundOff?.toString(), "0.5");
  assert.ok(o.partPayments);
  assert.equal(o.partPayments.length, 2);
  assert.equal(o.partPayments[1].customPaymentType, "Visa");
  assert.equal(o.items[0].specialNotes, "Less spicy");
  assert.ok(o.items[0].itemTaxInfo);
  assert.ok(o.items[0].addons);
  assert.equal(o.items[0].addons.length, 2);
  assert.equal(o.items[0].addons[0].name, "Extra Raita");
  assert.equal(o.items[0].addons[1].quantity?.toString(), "2");
});

test("ingestion enriches existing order without overwriting missing optional fields and handles rollback", async () => {
  const upserts: any[] = [];
  const partPaymentCreates: any[] = [];
  const itemCreates: any[] = [];

  const mockTx: IngestionTransactionClient = {
    salesOrder: {
      findUnique: async () => ({ id: "existing-order-uuid" }),
      upsert: async (args) => { upserts.push(args); return { id: "existing-order-uuid" }; },
    },
    salesOrderPartPayment: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async (args) => { partPaymentCreates.push(args); return { count: args.data.length }; },
    },
    salesOrderItem: {
      deleteMany: async () => ({ count: 1 }),
      createMany: async () => ({ count: 0 }),
      create: async (args) => { itemCreates.push(args); return { id: "item-uuid" }; },
    },
  };

  const mockPrisma: IngestionPrismaClient = {
    salesOrder: mockTx.salesOrder,
    salesOrderItem: mockTx.salesOrderItem,
    $transaction: async (fn) => fn(mockTx),
  };

  const mockResolver = {
    resolveProductWithContext: () => ({ productId: "prod-1", matchedBy: "id" }),
  } as unknown as PetpoojaResolver;

  const context: OutletResolutionContext = {
    outlet: { outletId: "outlet-1", outletCode: "KOZ-001", outletName: "Gulmohar", organizationId: "org-1" },
    outletItemSettingsMap: new Map(),
    orgProductCodeMap: new Map(),
  };

  const service = new PetpoojaIngestionService(mockPrisma, mockResolver);

  // 1. Full enrichment update
  const fullOrder = normalizePetpoojaOrder(makeEntry()).order!;
  const res1 = await service.ingestOrder(fullOrder, context);
  assert.equal(res1.success, true);
  assert.equal(res1.status, "updated");
  assert.equal(upserts[0].update.billerName, "Anil");
  assert.equal(partPaymentCreates[0].data.length, 2);
  assert.equal(itemCreates[0].data.addons.create.length, 2);

  // 2. Missing optional fields must NOT overwrite existing values in update
  const sparseEntry = makeEntry({ biller_name: undefined, table_no: undefined, part_payment: undefined });
  const sparseOrder = normalizePetpoojaOrder(sparseEntry).order!;
  await service.ingestOrder(sparseOrder, context);
  assert.equal("billerName" in upserts[1].update, false);
  assert.equal("tableNo" in upserts[1].update, false);

  // 3. Transaction failure returns failed result without partial commit
  const failingPrisma: IngestionPrismaClient = {
    salesOrder: mockTx.salesOrder,
    salesOrderItem: mockTx.salesOrderItem,
    $transaction: async () => { throw new Error("tx_rollback"); },
  };
  const failingService = new PetpoojaIngestionService(failingPrisma, mockResolver);
  const res3 = await failingService.ingestOrder(fullOrder, context);
  assert.equal(res3.success, false);
  assert.equal(res3.status, "failed");
});

test("historical backfill enforces >= 2025-01-01, deduplicates overlapping dates, skips completed, and retries failed dates", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "gulmohar-backfill-test-"));
  t.after(async () => {
    assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep));
    await rm(dir, { recursive: true });
  });

  assert.throws(() => resolveBackfillRange({ from: "2024-12-31", to: "2025-01-02", now: new Date("2026-11-28T10:00:00Z") }), /backfill_before_2025_01_01/);

  const store = new BackfillStateStore(dir);
  const ingested: string[] = [];
  let failJan02 = true;

  const fetchDate = async (date: string) => {
    if (date === "2025-01-02" && failJan02) throw new Error("transient_api_error");
    // Simulate Petpooja returning overlapping order ORD-100 on both 2025-01-01 and 2025-01-02
    return {
      orders: [makeEntry({ orderID: "ORD-100", order_date: "2025-01-01" })],
      totalOrders: 1,
      pagesFetched: 1,
      hasMore: false,
    };
  };

  const ingestOrder = async (order: { petpoojaOrderId: string }) => {
    ingested.push(order.petpoojaOrderId);
    return { success: true as const, status: "updated" as const, orderId: "o1", petpoojaOrderId: order.petpoojaOrderId, outletId: "out1", itemCount: 1, unmappedItemCount: 0 };
  };

  // First run: 2025-01-01 succeeds, 2025-01-02 fails
  const run1 = await runHistoricalBackfill(
    { from: "2025-01-01", to: "2025-01-02", now: new Date("2026-11-28T10:00:00Z"), dryRun: false },
    store,
    fetchDate,
    ingestOrder
  );
  assert.equal(run1.exitCode, 2);
  assert.equal(run1.datesSucceeded, 1);
  assert.equal(run1.datesFailed, 1);
  assert.deepEqual(ingested, ["ORD-100"]);

  // Second run: 2025-01-01 is skipped, 2025-01-02 retries and succeeds
  failJan02 = false;
  const run2 = await runHistoricalBackfill(
    { from: "2025-01-01", to: "2025-01-02", now: new Date("2026-11-28T10:00:00Z"), dryRun: false },
    store,
    fetchDate,
    ingestOrder
  );
  assert.equal(run2.exitCode, 0);
  assert.equal(run2.datesAttempted, 1);
  assert.equal(run2.datesSucceeded, 1);

  // Third run: both dates already completed -> 0 attempted
  const run3 = await runHistoricalBackfill(
    { from: "2025-01-01", to: "2025-01-02", now: new Date("2026-11-28T10:00:00Z"), dryRun: false },
    store,
    fetchDate,
    ingestOrder
  );
  assert.equal(run3.exitCode, 0);
  assert.equal(run3.datesAttempted, 0);
});

test("historical backfill skips orders with orderDate before 2025-01-01", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "gulmohar-backfill-boundary-"));
  t.after(async () => {
    assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep));
    await rm(dir, { recursive: true });
  });

  const store = new BackfillStateStore(dir);
  const ingested: string[] = [];

  const summary = await runHistoricalBackfill(
    { from: "2025-01-01", to: "2025-01-01", now: new Date("2026-11-28T10:00:00Z"), dryRun: false },
    store,
    async () => ({
      orders: [
        makeEntry({ orderID: "ORD-OLD", order_date: "2024-12-31" }),
        makeEntry({ orderID: "ORD-NEW", order_date: "2025-01-01" }),
      ],
      totalOrders: 2,
      pagesFetched: 1,
      hasMore: false,
    }),
    async (order) => {
      ingested.push(order.petpoojaOrderId);
      return { success: true, status: "updated", orderId: "o1", petpoojaOrderId: order.petpoojaOrderId, outletId: "out1", itemCount: 1, unmappedItemCount: 0 };
    }
  );

  assert.equal(summary.exitCode, 0);
  assert.equal(summary.skippedOrders, 1);
  assert.deepEqual(ingested, ["ORD-NEW"]);
});