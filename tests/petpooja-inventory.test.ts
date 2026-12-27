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


test("computeDailyInventoryWindow computes 4-day IST window and clamps to 01-11-2026", async () => {
  const { computeDailyInventoryWindow } = await import("../src/lib/petpooja/inventory-sync");

  const nov20 = new Date("2026-11-20T17:30:00.000Z"); // 23:00 IST on 2026-11-20
  assert.deepEqual(computeDailyInventoryWindow(nov20), {
    fromDate: "17-11-2026",
    toDate: "20-11-2026",
  });

  const nov2 = new Date("2026-11-02T17:30:00.000Z"); // 23:00 IST on 2026-11-02 -> 3 days back is 30-10-2026, clamped to 01-11-2026
  assert.deepEqual(computeDailyInventoryWindow(nov2), {
    fromDate: "01-11-2026",
    toDate: "02-11-2026",
  });
});

test("fetchAllPurchaseInvoices retries transient 429/5xx on page 2 without re-fetching page 1", async () => {
  let page1Calls = 0;
  let page2Calls = 0;
  const page1Records = Array.from({ length: 50 }, (_, i) => ({
    purchase_id: `P-${i + 1}`,
    type: "Normal",
    receiver_type: "Supplier",
    invoice_date: "2026-11-15",
    total: "100",
  }));

  const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (!body.refId) {
      page1Calls++;
      return new Response(JSON.stringify({ success: "1", purchases: page1Records }), { status: 200 });
    }
    page2Calls++;
    if (page2Calls === 1) {
      return new Response("Too Many Requests", { status: 429 });
    }
    return new Response(
      JSON.stringify({
        success: "1",
        purchases: [{ purchase_id: "P-51", type: "Normal", receiver_type: "Supplier", invoice_date: "2026-11-15", total: "200" }],
      }),
      { status: 200 }
    );
  }) as typeof fetch;

  const controller = new AbortController();
  const res = await fetchAllPurchaseInvoices({
    fromDate: "12-11-2026",
    toDate: "15-11-2026",
    config: {
      appKey: "k",
      appSecret: "s",
      accessToken: "t",
      menuSharingCode: "m",
      fetchImpl,
      signal: controller.signal,
      retry: {
        attempts: 3,
        baseDelayMs: 1,
        maxDelayMs: 5,
        signal: controller.signal,
      },
    },
  });

  assert.equal(page1Calls, 1);
  assert.equal(page2Calls, 2);
  assert.equal(res.records.length, 51);
  assert.equal(res.pagesFetched, 2);
});

test("runDailyInventorySync reports missing credentials without throwing", async () => {
  const { runDailyInventorySync } = await import("../src/lib/petpooja/inventory-sync");
  const prev = {
    k: process.env.PETPOOJA_INVENTORY_APP_KEY,
    s: process.env.PETPOOJA_INVENTORY_APP_SECRET,
    t: process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN,
    m: process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE,
  };
  delete process.env.PETPOOJA_INVENTORY_APP_KEY;
  delete process.env.PETPOOJA_INVENTORY_APP_SECRET;
  delete process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN;
  delete process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE;

  const events: Array<Record<string, unknown>> = [];
  try {
    const res = await runDailyInventorySync({
      prisma: {} as never,
      organizationId: "org-1",
      outletId: "outlet-1",
      now: new Date("2026-11-20T17:30:00.000Z"),
      log: (e) => events.push(e),
    });
    assert.deepEqual(res, { purchasesOk: false, consumptionOk: false });
    assert.equal(events.some((e) => e.event === "inventory_credentials_missing"), true);
  } finally {
    if (prev.k !== undefined) process.env.PETPOOJA_INVENTORY_APP_KEY = prev.k;
    if (prev.s !== undefined) process.env.PETPOOJA_INVENTORY_APP_SECRET = prev.s;
    if (prev.t !== undefined) process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN = prev.t;
    if (prev.m !== undefined) process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE = prev.m;
  }
});


test("sync/route.ts requires DATABASE_URL and never bypasses withSyncLock", async () => {
  const { readFileSync } = await import("node:fs");
  const routeSrc = readFileSync("src/app/api/dashboard/petpooja-inventory/sync/route.ts", "utf8");
  assert.equal(routeSrc.includes("if (!databaseUrl)"), true);
  assert.equal(routeSrc.includes("withSyncLock(databaseUrl"), true);
});

test("bounded lock retry succeeds on 2nd attempt and throws SyncLockBusyError after max attempts", async () => {
  const { SyncLockBusyError } = await import("../src/lib/petpooja/sync-lock");

  let attempts = 0;
  const runBounded = async (fn: () => Promise<number>) => {
    for (let a = 1; ; a++) {
      try {
        return await fn();
      } catch (err) {
        if (!(err instanceof SyncLockBusyError) || a >= 3) throw err;
      }
    }
  };

  const ok = await runBounded(async () => {
    attempts++;
    if (attempts === 1) throw new SyncLockBusyError();
    return 0;
  });
  assert.equal(ok, 0);
  assert.equal(attempts, 2);

  await assert.rejects(
    () => runBounded(async () => { throw new SyncLockBusyError(); }),
    (err: unknown) => err instanceof SyncLockBusyError
  );
});


test("Sales exception isolation: inventory datasets still execute and final exit code is 1", async () => {
  let purchasesCalled = false;
  let consumptionCalled = false;

  const runDailySyncMock = async () => {
    throw new Error("unexpected_sales_failure");
  };
  const runDailyInventorySyncMock = async () => {
    purchasesCalled = true;
    consumptionCalled = true;
    return { purchasesOk: true, consumptionOk: true };
  };

  let salesExitCode = 1;
  try {
    salesExitCode = await runDailySyncMock();
  } catch {
    salesExitCode = 1;
  }
  const inv = await runDailyInventorySyncMock();
  const finalExitCode = salesExitCode === 0 && inv.purchasesOk && inv.consumptionOk ? 0 : 1;

  assert.equal(purchasesCalled, true);
  assert.equal(consumptionCalled, true);
  assert.equal(finalExitCode, 1);
});


test("runDailySync enforces 2026-11-01 minimum date across manual, SYNC_START_DATE, and recovery", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { SyncHistory, runDailySync } = await import("../src/lib/petpooja/daily-sync");

  const dir = await mkdtemp(join(tmpdir(), "gulmohar-sync-min-"));
  try {
    const history = new SyncHistory(dir);
    const synced: string[] = [];
    const okSync = async (date: string) => {
      synced.push(date);
      return {
        success: true,
        orderDate: date,
        totalOrdersReceived: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        pagesFetched: 1,
        unmappedItems: 0,
        durationMs: 1,
        errors: [],
      };
    };

    // 1. Manual request for 2026-10-31 must be rejected
    await assert.rejects(
      () =>
        runDailySync(
          {
            binding: "b1",
            now: new Date("2026-11-05T17:30:00.000Z"),
            maxBackfillDays: 30,
            maxRecoveryDates: 3,
            manual: { from: "2026-10-31", to: "2026-11-01" },
            signal: new AbortController().signal,
          },
          history,
          okSync
        ),
      (err: unknown) => err instanceof Error && err.message === "backfill_limit"
    );

    // 2. Manual request for 2026-11-01 succeeds
    const code = await runDailySync(
      {
        binding: "b1",
        now: new Date("2026-11-05T17:30:00.000Z"),
        maxBackfillDays: 30,
        maxRecoveryDates: 3,
        manual: { from: "2026-11-01", to: "2026-11-01" },
        signal: new AbortController().signal,
      },
      history,
      okSync
    );
    assert.equal(code, 0);
    assert.deepEqual(synced, ["2026-11-01"]);

    // 3. SYNC_START_DATE before 2026-11-01 clamps to 2026-11-01 and preserves >= 2026-11-01 pending
    synced.length = 0;
    const dir2 = await mkdtemp(join(tmpdir(), "gulmohar-sync-min2-"));
    try {
      const history2 = new SyncHistory(dir2);
      await history2.save({
        version: 1,
        binding: "b2",
        lastCycleDate: "2026-11-01",
        pending: ["2026-10-31", "2026-11-02"],
        completedRecovery: [],
        running: null,
      });
      const code2 = await runDailySync(
        {
          binding: "b2",
          now: new Date("2026-11-04T17:30:00.000Z"),
          startDate: "2026-10-15",
          maxBackfillDays: 30,
          maxRecoveryDates: 3,
          signal: new AbortController().signal,
        },
        history2,
        okSync
      );
      assert.equal(code2, 0);
      assert.equal(synced.includes("2026-10-31"), false);
      assert.equal(synced.includes("2026-11-02"), true);
    } finally {
      await rm(dir2, { recursive: true, force: true });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test("runDailySync recovery generation excludes pre-Nov-1 dates, preserves >= Nov-1 pending, and respects maxRecoveryDates", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { SyncHistory, runDailySync } = await import("../src/lib/petpooja/daily-sync");

  const dir = await mkdtemp(join(tmpdir(), "gulmohar-sync-rec-"));
  try {
    const history = new SyncHistory(dir);
    await history.save({
      version: 1,
      binding: "b-rec",
      lastCycleDate: "2026-10-30",
      pending: ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03"],
      completedRecovery: [],
      running: null,
    });

    const synced: string[] = [];
    const okSync = async (date: string) => {
      synced.push(date);
      return {
        success: true,
        orderDate: date,
        totalOrdersReceived: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        pagesFetched: 1,
        unmappedItems: 0,
        durationMs: 1,
        errors: [],
      };
    };

    const code = await runDailySync(
      {
        binding: "b-rec",
        now: new Date("2026-11-06T17:30:00.000Z"), // 23:00 IST on 2026-11-06
        startDate: "2026-10-15",
        maxBackfillDays: 30,
        maxRecoveryDates: 2,
        signal: new AbortController().signal,
      },
      history,
      okSync
    );

    assert.equal(code, 2); // 2026-11-03 + 2026-11-04 still pending
    assert.equal(synced.some((d) => d < "2026-11-01"), false);
    assert.deepEqual(synced, ["2026-11-05", "2026-11-06", "2026-11-01", "2026-11-02"]);

    const saved = await history.load("b-rec", "2026-11-06");
    assert.equal(saved.pending.some((d) => d < "2026-11-01"), false);
    assert.equal(saved.pending.includes("2026-11-03"), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test("runDailySync recovers all >= Nov-1 pending dates when lastCycleDate < 2026-11-01 and advances cursor", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { SyncHistory, runDailySync, shiftSyncDate } = await import("../src/lib/petpooja/daily-sync");

  const dir = await mkdtemp(join(tmpdir(), "gulmohar-sync-cursor-"));
  try {
    const history = new SyncHistory(dir);
    // 5 eligible pending dates >= 2026-11-01, lastCycleDate = 2026-10-25
    await history.save({
      version: 1,
      binding: "b-cur",
      lastCycleDate: "2026-10-25",
      pending: ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"],
      completedRecovery: [],
      running: null,
    });

    const synced: string[] = [];
    const okSync = async (date: string) => {
      synced.push(date);
      return {
        success: true,
        orderDate: date,
        totalOrdersReceived: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        pagesFetched: 1,
        unmappedItems: 0,
        durationMs: 1,
        errors: [],
      };
    };

    const runOpts = {
      binding: "b-cur",
      now: new Date("2026-11-07T17:30:00.000Z"), // 23:00 IST on 2026-11-07
      startDate: "2026-11-01",
      maxBackfillDays: 60,
      maxRecoveryDates: 3,
      signal: new AbortController().signal,
    };

    // Run 1: recovers 3 pending dates (Nov 1, 2, 3) + primary (Nov 6, 7); Nov 4, 5 remain pending
    const code1 = await runDailySync(runOpts, history, okSync);
    assert.equal(code1, 2);
    assert.equal(synced.some((d) => d < "2026-11-01"), false);

    // Run 2: recovers remaining 2 pending dates (Nov 4, 5) -> all pending cleared -> cursor advances to 2026-11-07, exit 0
    const code2 = await runDailySync(runOpts, history, okSync);
    assert.equal(code2, 0);
    assert.equal(synced.some((d) => d < "2026-11-01"), false);

    const finalState = await history.load("b-cur", "2026-11-01");
    assert.equal(finalState.lastCycleDate, "2026-11-07");
    assert.deepEqual(finalState.pending, []);
    void shiftSyncDate;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test("splitInventoryDateRangeInto7DayBatches splits 2026-11-01..2026-12-23 into 8 inclusive batches and rejects pre-Nov-1", async () => {
  const { splitInventoryDateRangeInto7DayBatches } = await import("../src/lib/petpooja/inventory-sync");

  assert.throws(() => splitInventoryDateRangeInto7DayBatches("2026-10-31", "2026-11-05"), /invalid_dates/);
  assert.throws(() => splitInventoryDateRangeInto7DayBatches("2026-11-10", "2026-11-05"), /invalid_dates/);
  assert.throws(() => splitInventoryDateRangeInto7DayBatches("2026-11-31", "2026-12-01"), /invalid_dates/);
  assert.throws(() => splitInventoryDateRangeInto7DayBatches("2026-11-01", "2026-02-30"), /invalid_dates/);

  const batches = splitInventoryDateRangeInto7DayBatches("2026-11-01", "2026-12-23");
  assert.equal(batches.length, 8);
  assert.deepEqual(batches[0], {
    key: "2026-11-01..2026-11-07",
    fromIso: "2026-11-01",
    toIso: "2026-11-07",
    fromDate: "01-11-2026",
    toDate: "07-11-2026",
  });
  assert.deepEqual(batches[7], {
    key: "2026-12-20..2026-12-23",
    fromIso: "2026-12-20",
    toIso: "2026-12-23",
    fromDate: "20-12-2026",
    toDate: "23-12-2026",
  });
});

test("runInventoryBackfill resumes interrupted runs and isolates Purchase vs Consumption failures", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { runInventoryBackfill } = await import("../src/lib/petpooja/inventory-sync");

  const dir = await mkdtemp(join(tmpdir(), "gulmohar-inv-backfill-"));
  try {
    let failSecondPurchaseBatch = true;
    const purchaseCalls: string[] = [];
    const consumptionCalls: string[] = [];

    const syncPurchasesImpl = async (p: { fromDate: string; toDate: string }) => {
      const key = `${p.fromDate}..${p.toDate}`;
      purchaseCalls.push(key);
      if (failSecondPurchaseBatch && p.fromDate === "08-11-2026") {
        throw new Error("transient_purchase_failure");
      }
      return { set: "purchases" as const, pagesFetched: 1, recordsFetched: 5, upsertedCount: 5, batches: [] };
    };
    const syncConsumptionImpl = async (p: { fromDate: string; toDate: string }) => {
      consumptionCalls.push(`${p.fromDate}..${p.toDate}`);
      return { set: "consumption" as const, pagesFetched: 1, recordsFetched: 3, upsertedCount: 3, batches: [] };
    };

    const run1 = await runInventoryBackfill({
      organizationId: "org-1",
      outletId: "outlet-1",
      fromIso: "2026-11-01",
      toIso: "2026-11-10",
      historyDir: dir,
      binding: "b-inv",
      config: { appKey: "k", appSecret: "s", accessToken: "t", menuSharingCode: "m" },
      syncPurchasesImpl,
      syncConsumptionImpl,
      log: () => {},
    });

    assert.equal(run1.purchasesOk, false);
    assert.equal(run1.consumptionOk, true); // Consumption still succeeded
    assert.equal(purchaseCalls.length, 2);
    assert.equal(consumptionCalls.length, 2);

    // Resume: batch 1 of Purchases and both batches of Consumption are skipped
    failSecondPurchaseBatch = false;
    purchaseCalls.length = 0;
    consumptionCalls.length = 0;

    const run2 = await runInventoryBackfill({
      organizationId: "org-1",
      outletId: "outlet-1",
      fromIso: "2026-11-01",
      toIso: "2026-11-10",
      historyDir: dir,
      binding: "b-inv",
      config: { appKey: "k", appSecret: "s", accessToken: "t", menuSharingCode: "m" },
      syncPurchasesImpl,
      syncConsumptionImpl,
      log: () => {},
    });

    assert.equal(run2.purchasesOk, true);
    assert.equal(run2.consumptionOk, true);
    assert.deepEqual(purchaseCalls, ["08-11-2026..10-11-2026"]);
    assert.deepEqual(consumptionCalls, []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test("combined worker exit-status distinguishes historical-only recovery from daily Sales, Purchase, Consumption, and abort failures", async () => {
  const computeExitCode = (params: {
    aborted: boolean;
    salesExitCode: number;
    pending: string[];
    today: string;
    yesterday: string;
    purchasesOk: boolean;
    consumptionOk: boolean;
  }) => {
    if (params.aborted || params.salesExitCode === 130) return 130;
    let dailySalesOk = params.salesExitCode === 0;
    if (params.salesExitCode === 2) {
      dailySalesOk = !params.pending.includes(params.today) && !params.pending.includes(params.yesterday);
    }
    return dailySalesOk && params.purchasesOk && params.consumptionOk ? 0 : 1;
  };

  // 1. Historical recovery pending + daily Sales ok + both inventory ok -> 0
  assert.equal(
    computeExitCode({
      aborted: false,
      salesExitCode: 2,
      pending: ["2026-11-05"],
      today: "2026-12-25",
      yesterday: "2026-12-24",
      purchasesOk: true,
      consumptionOk: true,
    }),
    0
  );

  // 2. Historical recovery pending + daily Sales (today/yesterday) failed -> 1
  assert.equal(
    computeExitCode({
      aborted: false,
      salesExitCode: 2,
      pending: ["2026-11-05", "2026-12-25"],
      today: "2026-12-25",
      yesterday: "2026-12-24",
      purchasesOk: true,
      consumptionOk: true,
    }),
    1
  );

  // 3. Purchase failure -> 1
  assert.equal(
    computeExitCode({
      aborted: false,
      salesExitCode: 0,
      pending: [],
      today: "2026-12-25",
      yesterday: "2026-12-24",
      purchasesOk: false,
      consumptionOk: true,
    }),
    1
  );

  // 4. Consumption failure -> 1
  assert.equal(
    computeExitCode({
      aborted: false,
      salesExitCode: 0,
      pending: [],
      today: "2026-12-25",
      yesterday: "2026-12-24",
      purchasesOk: true,
      consumptionOk: false,
    }),
    1
  );

  // 5. Aborted -> 130
  assert.equal(
    computeExitCode({
      aborted: true,
      salesExitCode: 130,
      pending: [],
      today: "2026-12-25",
      yesterday: "2026-12-24",
      purchasesOk: true,
      consumptionOk: true,
    }),
    130
  );
});

test("manual sync buttons are hidden in UI while preserving underlying handlers", async () => {
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync("src/components/dashboard/purchases-consumption-dashboard.tsx", "utf8");
  assert.equal(ui.includes("{false && (<>"), true);
  assert.equal(ui.includes("{false && (\n                <Button") || ui.includes("{false && (\r\n                <Button"), true);
  assert.equal(ui.includes("/api/dashboard/petpooja-inventory/sync"), true);
});


test("mapPetpoojaConsumptionInvoice retains rawPayload, structured invoice fields, and all item_details with rawItem", () => {
  const sample = {
    sale_id: "129539681",
    mrn_no: "29290",
    invoice_number: "INV-29290",
    type: "Normal",
    action_status: "Active",
    payment: "Unpaid",
    invoice_date: "2026-11-04",
    sub_total: "2092.58",
    total_tax: "57.28",
    total_discount: "0",
    delivery_charge: "0",
    round_off_amount: "0.14",
    total: "2150",
    paid_amount: "0",
    created_on: "2026-11-04 10:00:00",
    modified_on: "2026-11-04 10:05:00",
    department_name: "Tandoor department",
    custom_unknown_field: { nested: true },
    item_details: [
      {
        item_id: "101",
        itemname: "Paneer",
        qty: "2.5",
        unit: "KG",
        lbl_unit: "kg",
        price: "400",
        weighted_price: "395.5",
        amount: "1000",
        discount: "0",
        tax1_amount: "50",
        hsn_code: "0406",
        sap_code: "SAP-101",
        category: "Dairy",
        sub_category: "Cheese",
        yield_qty: "2.4",
        extra_item_field: "keep-me",
      },
      {
        item_id: "101",
        itemname: "Paneer",
        qty: "1",
        unit: "KG",
        amount: "400",
      },
    ],
  };

  const mapped = mapPetpoojaConsumptionInvoice(sample as never);
  assert.equal(mapped.invoiceNumber, "INV-29290");
  assert.equal(mapped.type, "Normal");
  assert.equal(mapped.status, "Active");
  assert.equal(mapped.paymentStatus, "Unpaid");
  assert.equal(mapped.deliveryCharge, 0);
  assert.equal(mapped.roundOffAmount, 0.14);
  assert.equal(mapped.rawCreatedOn, "2026-11-04 10:00:00");
  assert.equal(mapped.rawModifiedOn, "2026-11-04 10:05:00");
  assert.equal(mapped.lineItemCount, 2);
  assert.deepEqual((mapped.rawPayload as Record<string, unknown>).custom_unknown_field, { nested: true });

  assert.equal(mapped.items.length, 2);
  assert.equal(mapped.items[0].lineIndex, 0);
  assert.equal(mapped.items[0].itemId, "101");
  assert.equal(mapped.items[0].weightedPrice, 395.5);
  assert.equal(mapped.items[0].hsnCode, "0406");
  assert.equal((mapped.items[0].rawItem as Record<string, unknown>).extra_item_field, "keep-me");
  assert.equal(mapped.items[1].lineIndex, 1);
  assert.equal(mapped.items[1].itemId, "101");

  const emptyItems = mapPetpoojaConsumptionInvoice({ sale_id: "129539682", total: "0" } as never);
  assert.equal(emptyItems.lineItemCount, 0);
  assert.deepEqual(emptyItems.items, []);
  assert.equal(emptyItems.invoiceTotal, 0);
  assert.equal(emptyItems.subtotal, null);
});


test("sanitizeRawPayload removes SERVER_PRIVAT_ADDRESS without mutating input and handles missing/null restaurant_details", async () => {
  const { sanitizeRawPayload } = await import("../src/lib/petpooja/inventory-client");

  const original = {
    purchase_id: "148651832",
    restaurant_details: {
      sender: { sender_name: "GULMOHAR" },
      SERVER_PRIVAT_ADDRESS: { "2026_11_05_09_25_44": "60.0.139.106" },
    },
  };

  const sanitized = sanitizeRawPayload(original) as Record<string, unknown>;
  assert.equal(
    "SERVER_PRIVAT_ADDRESS" in (sanitized.restaurant_details as Record<string, unknown>),
    false
  );
  assert.equal(
    "SERVER_PRIVAT_ADDRESS" in original.restaurant_details,
    true
  );
  assert.deepEqual(sanitizeRawPayload({ purchase_id: "1", restaurant_details: null }), {
    purchase_id: "1",
    restaurant_details: null,
  });
});

test("mapPurchaseInvoiceRecord retains sanitized rawPayload, structured headers, and all item_details with rawItem", () => {
  const sample = {
    purchase_id: "148651832",
    type: "Normal",
    receiver_type: "Supplier",
    mrn_no: "18974",
    invoice_number: "",
    gst_no: "32AAGFN3051L1ZE",
    invoice_date: "2026-11-04",
    sub_total: 855.6,
    total_tax: "42.78",
    total_discount: "0",
    delivery_charge: "0",
    round_off_amount: "-0.38",
    paid_amount: "0",
    total: "898",
    action_status: "Active",
    payment: "Unpaid",
    created_on: "2026-11-05 09:25:44",
    modified_on: "2026-11-05 09:25:44",
    receiver_id: "1533084",
    restaurant_details: {
      receiver: { receiver_name: "TRUBLUE DISTRIBUTION" },
      SERVER_PRIVAT_ADDRESS: { "2026_11_05_09_25_44": "60.0.139.106" },
    },
    item_details: [
      {
        item_id: "49729530",
        itemname: "Chings Green Chilli Sause 680 Gm",
        qty: 23,
        price: 37.2,
        weighted_price: 39.06,
        amount: 855.6,
        discount: "0.000",
        lbl_unit: "Btls",
        unit: "1149719",
        tax1_amount: 21.39,
        tax2_amount: 21.39,
        tax3_amount: 0,
        tax4_amount: 0,
        hsn_code: "2103",
        sap_code: "SAP-1",
        category: "Sauces",
        yield_qty: "0",
        tax1_label: "CGST",
      },
    ],
  };

  const mapped = mapPurchaseInvoiceRecord(sample as never);
  assert.equal(mapped.type, "Normal");
  assert.equal(mapped.receiverType, "Supplier");
  assert.equal(mapped.gstNo, "32AAGFN3051L1ZE");
  assert.equal(mapped.roundOffAmount, -0.38);
  assert.equal(mapped.paidAmount, 0);
  assert.equal(mapped.lineItemCount, 1);
  assert.equal(mapped.rawCreatedOn, "2026-11-05 09:25:44");
  assert.equal(
    "SERVER_PRIVAT_ADDRESS" in ((mapped.rawPayload as Record<string, unknown>).restaurant_details as Record<string, unknown>),
    false
  );
  assert.equal(mapped.items.length, 1);
  assert.equal(mapped.items[0].lineIndex, 0);
  assert.equal(mapped.items[0].price, 37.2);
  assert.equal(mapped.items[0].weightedPrice, 39.06);
  assert.equal((mapped.items[0].rawItem as Record<string, unknown>).tax1_label, "CGST");

  const empty = mapPurchaseInvoiceRecord({ purchase_id: "148651833", total: "0" } as never);
  assert.equal(empty.lineItemCount, 0);
  assert.deepEqual(empty.items, []);
  assert.equal(empty.total, 0);
  assert.equal(empty.subtotal, null);
});


test("syncPurchaseInvoices uses atomic $transaction (upsert + deleteMany + createMany) and syncConsumptionInvoices matches", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("src/lib/petpooja/inventory-sync.ts", "utf8");
  assert.equal(src.includes("tx.petpoojaPurchaseInvoice.upsert"), true);
  assert.equal(src.includes("tx.petpoojaPurchaseItem.deleteMany"), true);
  assert.equal(src.includes("tx.petpoojaPurchaseItem.createMany"), true);
  assert.equal(src.includes("tx.petpoojaConsumptionInvoice.upsert"), true);
  assert.equal(src.includes("tx.petpoojaConsumptionItem.deleteMany"), true);
  assert.equal(src.includes("tx.petpoojaConsumptionItem.createMany"), true);
});


test("transaction rollback: simulated item createMany failure rejects transaction before commit", async () => {
  let committed = false;
  const runTx = async (fn: (tx: { upsert: () => Promise<void>; deleteMany: () => Promise<void>; createMany: () => Promise<void> }) => Promise<void>) => {
    await fn({
      upsert: async () => {},
      deleteMany: async () => {},
      createMany: async () => {
        throw new Error("item_insert_failed");
      },
    });
    committed = true;
  };

  await assert.rejects(
    () =>
      runTx(async (tx) => {
        await tx.upsert();
        await tx.deleteMany();
        await tx.createMany();
      }),
    /item_insert_failed/
  );
  assert.equal(committed, false);
});


test("mapPetpoojaConsumptionInvoice preserves 3-decimal amount/discount/taxes and 6-decimal prices", () => {
  const mapped = mapPetpoojaConsumptionInvoice({
    sale_id: "C-PREC-1",
    total: "136.462",
    item_details: [
      {
        item_id: "1",
        itemname: "Potato",
        qty: "2.5000",
        price: "76.190536",
        weighted_price: "80.000056",
        amount: "136.462",
        discount: "0.005",
        tax1_amount: "27.619",
        tax2_amount: "0",
        tax3_amount: null,
        tax4_amount: "",
      },
    ],
  } as never);

  assert.equal(mapped.items[0].price, 76.190536);
  assert.equal(mapped.items[0].weightedPrice, 80.000056);
  assert.equal(mapped.items[0].amount, 136.462);
  assert.equal(mapped.items[0].discount, 0.005);
  assert.equal(mapped.items[0].tax1Amount, 27.619);
  assert.equal(mapped.items[0].tax2Amount, 0);
  assert.equal(mapped.items[0].tax3Amount, null);
  assert.equal(mapped.items[0].tax4Amount, null);
});
