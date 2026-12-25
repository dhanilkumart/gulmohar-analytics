import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchAllConsumptionInvoices,
  fetchAllPurchaseInvoices,
  mapPetpoojaConsumptionInvoice,
  mapPurchaseInvoiceRecord,
  PETPOOJA_INVENTORY_PAGE_SIZE,
} from "../src/lib/petpooja/inventory-client";

const TEST_CREDS = {
  appKey: "test-key",
  appSecret: "test-secret",
  accessToken: "test-token",
  menuSharingCode: "57175",
};

test("mapPurchaseInvoiceRecord maps API 9 fields and nullable values", () => {
  const mapped = mapPurchaseInvoiceRecord({
    purchase_id: "P-101",
    mrn_no: "MRN-1",
    invoice_number: "INV-99",
    invoice_date: "15-11-2026",
    receiver_id: "SUP-7",
    action_status: "Approved",
    payment: "Paid",
    sub_total: "1000.50",
    total_tax: "50.25",
    total_discount: "0",
    delivery_charge: null,
    total: "1050.75",
    restaurant_details: { receiver: { receiver_name: "Fresh Farms" } },
  });

  assert.equal(mapped.purchaseId, "P-101");
  assert.equal(mapped.supplierName, "Fresh Farms");
  assert.equal(mapped.supplierId, "SUP-7");
  assert.equal(mapped.subtotal, 1000.5);
  assert.equal(mapped.deliveryCharge, null);
  assert.equal(mapped.total, 1050.75);
  assert.equal(mapped.invoiceDate?.toISOString().slice(0, 10), "2026-11-15");
});

test("mapPetpoojaConsumptionInvoice maps API 11 fields and lineItemCount", () => {
  const mapped = mapPetpoojaConsumptionInvoice({
    sale_id: "S-201",
    mrn_no: "MRN-2",
    invoice_date: "16-11-2026",
    department_name: "Kitchen",
    sub_total: "500.00",
    total_tax: "25.00",
    total_discount: "10.00",
    total: "515.00",
    paid_amount: "300.00",
    item_details: [{ id: 1 }, { id: 2 }, { id: 3 }],
    restaurant_details: {
      sender: { sender_name: "Main Store" },
      receiver: { receiver_name: "Hot Kitchen" },
    },
  });

  assert.equal(mapped.consumptionInvoiceId, "S-201");
  assert.equal(mapped.sender, "Main Store");
  assert.equal(mapped.receiver, "Hot Kitchen");
  assert.equal(mapped.department, "Kitchen");
  assert.equal(mapped.balance, 215);
  assert.equal(mapped.lineItemCount, 3);
});

test("fetchAllPurchaseInvoices paginates using last purchase_id until < 50 records", async () => {
  const calls: Array<Record<string, string>> = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    calls.push(body);
    const page = calls.length;
    const purchases =
      page === 1
        ? Array.from({ length: PETPOOJA_INVENTORY_PAGE_SIZE }, (_, i) => ({
            purchase_id: `P-${i + 1}`,
            type: "Normal",
            receiver_type: "Supplier",
            invoice_date: "2026-11-15",
            total: "10.00",
          }))
        : [{ purchase_id: "P-51", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-11-15", total: "20.00" }];

    return new Response(JSON.stringify({ success: "1", purchases }), { status: 200 });
  };

  const res = await fetchAllPurchaseInvoices({
    fromDate: "01-11-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.equal(res.pagesFetched, 2);
  assert.equal(res.records.length, 51);
  assert.equal(calls[0].refId, "");
  assert.equal(calls[1].refId, "P-50");
});

test("fetchAllConsumptionInvoices sends slType=sale and handles empty response", async () => {
  let capturedBody: Record<string, string> = {};
  const fetchImpl: typeof fetch = async (_url, init) => {
    capturedBody = JSON.parse(String(init?.body)) as Record<string, string>;
    return new Response(JSON.stringify({ success: "1", sales: [] }), { status: 200 });
  };

  const res = await fetchAllConsumptionInvoices({
    fromDate: "01-11-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.equal(capturedBody.slType, "sale");
  assert.equal(capturedBody.menuSharingCode, "57175");
  assert.equal(res.pagesFetched, 1);
  assert.equal(res.records.length, 0);
});

test("resolveSharedInventoryCredentials uses PETPOOJA_INVENTORY_* and never falls back to Sales credentials", () => {
  const prev = {
    PETPOOJA_APP_KEY: process.env.PETPOOJA_APP_KEY,
    PETPOOJA_APP_SECRET: process.env.PETPOOJA_APP_SECRET,
    PETPOOJA_ACCESS_TOKEN: process.env.PETPOOJA_ACCESS_TOKEN,
    PETPOOJA_INVENTORY_APP_KEY: process.env.PETPOOJA_INVENTORY_APP_KEY,
    PETPOOJA_INVENTORY_APP_SECRET: process.env.PETPOOJA_INVENTORY_APP_SECRET,
    PETPOOJA_INVENTORY_ACCESS_TOKEN: process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN,
    PETPOOJA_INVENTORY_MENU_SHARING_CODE: process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE,
  };

  try {
    process.env.PETPOOJA_APP_KEY = "sales-key";
    process.env.PETPOOJA_APP_SECRET = "sales-secret";
    process.env.PETPOOJA_ACCESS_TOKEN = "sales-token";
    delete process.env.PETPOOJA_INVENTORY_APP_KEY;
    delete process.env.PETPOOJA_INVENTORY_APP_SECRET;
    delete process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN;
    delete process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE;

    const { resolveSharedInventoryCredentials } = require("../src/lib/petpooja/inventory-client");
    assert.throws(() => resolveSharedInventoryCredentials(), /PETPOOJA_INVENTORY_APP_KEY/);

    process.env.PETPOOJA_INVENTORY_APP_KEY = "inv-key";
    process.env.PETPOOJA_INVENTORY_APP_SECRET = "inv-secret";
    process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN = "inv-token";
    process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE = "57175";

    assert.deepEqual(resolveSharedInventoryCredentials(), {
      appKey: "inv-key",
      appSecret: "inv-secret",
      accessToken: "inv-token",
      menuSharingCode: "57175",
    });
  } finally {
    Object.assign(process.env, prev);
  }
});

test("fetchAllPurchaseInvoices stops after 1 request for 30 records", async () => {
  let calls = 0;
  const fetchImpl: typeof fetch = async () => {
    calls++;
    const purchases = Array.from({ length: 30 }, (_, i) => ({
      purchase_id: `P-${i + 1}`,
      type: "Normal",
      receiver_type: "Supplier",
      invoice_date: "2026-11-15",
      total: "10.00",
    }));
    return new Response(JSON.stringify({ success: "1", purchases }), { status: 200 });
  };

  const res = await fetchAllPurchaseInvoices({
    fromDate: "01-11-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.equal(calls, 1);
  assert.equal(res.pagesFetched, 1);
  assert.equal(res.records.length, 30);
});

test("fetchAllPurchaseInvoices checks next page when exactly 50 records are returned", async () => {
  const refIds: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    refIds.push(body.refId);
    const purchases =
      refIds.length === 1
        ? Array.from({ length: 50 }, (_, i) => ({
            purchase_id: `P-${i + 1}`,
            type: "Normal",
            receiver_type: "Supplier",
            invoice_date: "2026-11-15",
            total: "10.00",
          }))
        : [];
    return new Response(JSON.stringify({ success: "1", purchases }), { status: 200 });
  };

  const res = await fetchAllPurchaseInvoices({
    fromDate: "01-11-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.deepEqual(refIds, ["", "P-50"]);
  assert.equal(res.pagesFetched, 2);
  assert.equal(res.records.length, 50);
});

test("fetchAllConsumptionInvoices fetches 120 records across 3 requests with exact refIds", async () => {
  const refIds: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    refIds.push(body.refId);
    const page = refIds.length;
    const count = page < 3 ? 50 : 20;
    const offset = (page - 1) * 50;
    const sales = Array.from({ length: count }, (_, i) => ({
      sale_id: `S-${offset + i + 1}`,
      invoice_date: "2026-11-15",
      total: "15.00",
    }));
    return new Response(JSON.stringify({ success: "1", sales }), { status: 200 });
  };

  const res = await fetchAllConsumptionInvoices({
    fromDate: "01-11-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.deepEqual(refIds, ["", "S-50", "S-100"]);
  assert.equal(res.pagesFetched, 3);
  assert.equal(res.records.length, 120);
});

test("fetchAllPurchaseInvoices throws PetpoojaPaginationError on repeated refId", async () => {
  const fetchImpl: typeof fetch = async () => {
    const purchases = Array.from({ length: 50 }, () => ({
      purchase_id: "P-SAME",
      total: "10.00",
    }));
    return new Response(JSON.stringify({ success: "1", purchases }), { status: 200 });
  };

  await assert.rejects(
    () =>
      fetchAllPurchaseInvoices({
        fromDate: "01-11-2026",
        toDate: "30-11-2026",
        config: { ...TEST_CREDS, fetchImpl },
      }),
    /repeated or missing purchase_id/
  );
});

test("fetchAllConsumptionInvoices throws on page 2 API failure without returning partial success", async () => {
  let page = 0;
  const fetchImpl: typeof fetch = async () => {
    page++;
    if (page === 1) {
      const sales = Array.from({ length: 50 }, (_, i) => ({
        sale_id: `S-${i + 1}`,
        total: "10.00",
      }));
      return new Response(JSON.stringify({ success: "1", sales }), { status: 200 });
    }
    return new Response(JSON.stringify({ success: "0", message: "Upstream error" }), { status: 200 });
  };

  await assert.rejects(
    () =>
      fetchAllConsumptionInvoices({
        fromDate: "01-11-2026",
        toDate: "30-11-2026",
        config: { ...TEST_CREDS, fetchImpl },
      }),
    /Upstream error/
  );
});

test("fetchAllPurchaseInvoices clamps from_date to 01-11-2026 and rejects pre-Nov-1 records", async () => {
  let sentFromDate = "";
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    sentFromDate = body.from_date;
    return new Response(
      JSON.stringify({
        success: "1",
        purchases: [
          { purchase_id: "P-OCT", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-10-31", total: "100.00" },
          { purchase_id: "P-NOV1", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-11-01", total: "200.00" },
          { purchase_id: "P-NOV15", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-11-15", total: "300.00" },
        ],
      }),
      { status: 200 }
    );
  };

  const res = await fetchAllPurchaseInvoices({
    fromDate: "15-10-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.equal(sentFromDate, "01-11-2026");
  assert.deepEqual(
    res.records.map((r) => r.purchaseId),
    ["P-NOV1", "P-NOV15"]
  );
});

test("fetchAllConsumptionInvoices clamps from_date to 01-11-2026 and rejects pre-Nov-1 records", async () => {
  let sentFromDate = "";
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    sentFromDate = body.from_date;
    return new Response(
      JSON.stringify({
        success: "1",
        sales: [
          { sale_id: "S-OCT", invoice_date: "2026-10-31", total: "50.00" },
          { sale_id: "S-NOV1", invoice_date: "2026-11-01", total: "75.00" },
        ],
      }),
      { status: 200 }
    );
  };

  const res = await fetchAllConsumptionInvoices({
    fromDate: "01-10-2026",
    toDate: "30-11-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.equal(sentFromDate, "01-11-2026");
  assert.deepEqual(
    res.records.map((r) => r.consumptionInvoiceId),
    ["S-NOV1"]
  );
});

test("splitInventoryDateRangeIntoMonthlyBatches splits multi-month ranges and clamps to 01-11-2026", () => {
  const { splitInventoryDateRangeIntoMonthlyBatches } = require("../src/lib/petpooja/inventory-client");

  assert.deepEqual(splitInventoryDateRangeIntoMonthlyBatches("01-11-2026", "30-11-2026"), [
    { fromDate: "01-11-2026", toDate: "30-11-2026" },
  ]);

  assert.deepEqual(splitInventoryDateRangeIntoMonthlyBatches("01-12-2026", "25-12-2026"), [
    { fromDate: "01-12-2026", toDate: "25-12-2026" },
  ]);

  assert.deepEqual(splitInventoryDateRangeIntoMonthlyBatches("15-10-2026", "25-12-2026"), [
    { fromDate: "01-11-2026", toDate: "30-11-2026" },
    { fromDate: "01-12-2026", toDate: "25-12-2026" },
  ]);

  assert.deepEqual(splitInventoryDateRangeIntoMonthlyBatches("01-01-2028", "05-03-2028"), [
    { fromDate: "01-01-2028", toDate: "31-01-2028" },
    { fromDate: "01-02-2028", toDate: "29-02-2028" },
    { fromDate: "01-03-2028", toDate: "05-03-2028" },
  ]);
});

test("fetchAllPurchaseInvoices includes only Normal + Supplier (including zero-total) and advances refId past excluded records", async () => {
  const refIds: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    refIds.push(body.refId);
    if (refIds.length === 1) {
      const purchases = Array.from({ length: PETPOOJA_INVENTORY_PAGE_SIZE }, (_, i) => ({
        purchase_id: `MS-${i + 1}`,
        type: "Manual Stock",
        receiver_type: "Restaurant",
        invoice_date: "2026-12-10",
        total: "0",
      }));
      return new Response(JSON.stringify({ success: "1", purchases }), { status: 200 });
    }
    return new Response(
      JSON.stringify({
        success: "1",
        purchases: [
          { purchase_id: "P-ZERO", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-12-18", total: "0" },
          { purchase_id: "P-NOTYPE", receiver_type: "Supplier", invoice_date: "2026-12-18", total: "100" },
          { purchase_id: "P-NORECV", type: "Normal", invoice_date: "2026-12-18", total: "200" },
        ],
      }),
      { status: 200 }
    );
  };

  const res = await fetchAllPurchaseInvoices({
    fromDate: "01-12-2026",
    toDate: "25-12-2026",
    config: { ...TEST_CREDS, fetchImpl },
  });

  assert.deepEqual(refIds, ["", "MS-50"]);
  assert.deepEqual(
    res.records.map((r) => r.purchaseId),
    ["P-ZERO"]
  );
});
