import assert from "node:assert/strict";
import { test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { normalizePetpoojaOrder } from "../src/lib/petpooja/normalizer";
import { PetpoojaIngestionService, type IngestionPrismaClient } from "../src/lib/petpooja/ingestion-service";
import { PetpoojaResolver } from "../src/lib/petpooja/resolver";
import type { PetpoojaPullOrderEntry } from "../src/types/petpooja";

test("local PostgreSQL integration: enrichment persistence, idempotency, preservation, and cleanup", async (t) => {
  const prisma = new PrismaClient();
  const testOrderId = `TEST-ENRICH-${Date.now()}`;
  let createdOrderId: string | undefined;

  t.after(async () => {
    if (createdOrderId) {
      await prisma.salesOrder.deleteMany({ where: { id: createdOrderId } });
    }
    await prisma.$disconnect();
  });

  const outlet = await prisma.outlet.findFirst({
    where: { isActive: true, petpoojaRestId: { not: null } },
    select: { id: true, petpoojaRestId: true },
  });
  assert.ok(outlet?.petpoojaRestId, "Active outlet with petpoojaRestId required in local DB");

  const makeMockEntry = (overrides: Partial<PetpoojaPullOrderEntry["Order"]> = {}): PetpoojaPullOrderEntry => ({
    Restaurant: {
      restaurantid: "1",
      res_name: "Gulmohar",
      address: "Kozhikode",
      contact_information: "0000000000",
      restID: outlet.petpoojaRestId!,
    },
    Customer: { name: "Test Guest", address: "City", phone: "9999999999" },
    Order: {
      orderID: testOrderId,
      refId: "REF-TEST-1",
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
      status: "Cancelled",
      service_charge: "10.00",
      biller_name: "Anil",
      fa_name: "Ravi",
      cancel_order_description: "Test cancellation",
      part_payment: [
        { payment_type: "Cash", amount: "200.00" },
        { payment_type: "Card", amount: "350.50", custom_payment_type: "Visa" },
      ],
      ...overrides,
    },
    OrderItem: [
      {
        itemid: "TEST-ITEM-1",
        itemcode: "TEST-CODE-1",
        name: "Test Malabar Biryani",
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
      },
    ],
  });

  const resolver = new PetpoojaResolver(prisma);
  const service = new PetpoojaIngestionService(prisma as unknown as IngestionPrismaClient, resolver);

  // 1. Initial ingestion
  const norm1 = normalizePetpoojaOrder(makeMockEntry());
  assert.equal(norm1.success, true);
  const res1 = await service.ingestOrder(norm1.order!);
  assert.equal(res1.success, true);
  assert.equal(res1.status, "created");
  createdOrderId = res1.orderId;

  const saved1 = await prisma.salesOrder.findUnique({
    where: { id: createdOrderId },
    include: { partPayments: true, items: { include: { addons: true } } },
  });
  assert.ok(saved1);
  assert.equal(saved1.orderFrom, "POS");
  assert.equal(saved1.subOrderType, "AC Dining");
  assert.equal(saved1.paymentType, "Part Payment");
  assert.equal(saved1.customPaymentType, "UPI");
  assert.equal(saved1.tableNo, "T-04");
  assert.equal(saved1.noOfPersons, 4);
  assert.equal(saved1.billerName, "Anil");
  assert.equal(saved1.faName, "Ravi");
  assert.equal(saved1.cancelOrderDescription, "Test cancellation");
  assert.equal(saved1.serviceCharge?.toString(), "10");
  assert.equal(saved1.deliveryCharges?.toString(), "30");
  assert.equal(saved1.containerCharges?.toString(), "15");
  assert.equal(saved1.roundOff?.toString(), "0.5");
  assert.equal(saved1.partPayments.length, 2);
  assert.equal(saved1.items.length, 1);
  assert.equal(saved1.items[0].specialNotes, "Less spicy");
  assert.ok(saved1.items[0].itemTaxInfo);
  assert.equal(saved1.items[0].addons.length, 2);

  // 2. Repeated ingestion -> no duplicate partPayments or addons
  const res2 = await service.ingestOrder(norm1.order!);
  assert.equal(res2.success, true);
  assert.equal(res2.status, "updated");

  const saved2 = await prisma.salesOrder.findUnique({
    where: { id: createdOrderId },
    include: { partPayments: true, items: { include: { addons: true } } },
  });
  assert.equal(saved2?.partPayments.length, 2);
  assert.equal(saved2?.items.length, 1);
  assert.equal(saved2?.items[0].addons.length, 2);

  // 3. Missing optional enrichment fields -> existing enrichment data preserved
  const norm3 = normalizePetpoojaOrder(makeMockEntry({
    biller_name: undefined,
    table_no: undefined,
    part_payment: undefined,
    cancel_order_description: undefined,
  }));
  assert.equal(norm3.success, true);
  await service.ingestOrder(norm3.order!);

  const saved3 = await prisma.salesOrder.findUnique({
    where: { id: createdOrderId },
    include: { partPayments: true },
  });
  assert.equal(saved3?.billerName, "Anil");
  assert.equal(saved3?.tableNo, "T-04");
  assert.equal(saved3?.cancelOrderDescription, "Test cancellation");
  assert.equal(saved3?.partPayments.length, 2);
});
