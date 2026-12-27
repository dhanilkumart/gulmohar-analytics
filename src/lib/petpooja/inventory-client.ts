import {
  DEFAULT_MAX_PAGES,
  DEFAULT_REQUEST_TIMEOUT_MS,
  PetpoojaApiError,
  PetpoojaHttpError,
  PetpoojaPaginationError,
  PetpoojaTimeoutError,
} from "./get-orders-client";
import { retrySync, type RetryOptions } from "./sync-retry";

export const DEFAULT_GET_PURCHASE_ENDPOINT =
  "https://api.petpooja.com/V1/thirdparty/get_purchase/";
export const DEFAULT_GET_SALES_ENDPOINT =
  "https://api.petpooja.com/V1/thirdparty/get_sales/";
export const PETPOOJA_INVENTORY_PAGE_SIZE = 50;
export const PETPOOJA_INVENTORY_MIN_START_DATE_ISO = "2026-11-01";
const MIN_START_DATE_UTC_MS = Date.UTC(2026, 10, 1);

export interface PetpoojaInventoryClientConfig {
  appKey?: string;
  appSecret?: string;
  accessToken?: string;
  menuSharingCode?: string;
  purchaseEndpointUrl?: string;
  salesEndpointUrl?: string;
  timeoutMs?: number;
  maxPages?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  retry?: RetryOptions;
}

export interface RawPetpoojaPurchaseRecord {
  purchase_id?: string | number | null;
  type?: string | null;
  receiver_type?: string | null;
  mrn_no?: string | null;
  invoice_number?: string | null;
  invoice_date?: string | null;
  receiver_id?: string | number | null;
  action_status?: string | null;
  payment?: string | null;
  sub_total?: string | number | null;
  total_tax?: string | number | null;
  total_discount?: string | number | null;
  delivery_charge?: string | number | null;
  total?: string | number | null;
  restaurant_details?: {
    receiver?: {
      receiver_name?: string | null;
    } | null;
  } | null;
}

export interface RawPetpoojaConsumptionRecord {
  sale_id?: string | number | null;
  mrn_no?: string | null;
  invoice_date?: string | null;
  department_name?: string | null;
  sub_total?: string | number | null;
  total_tax?: string | number | null;
  total_discount?: string | number | null;
  total?: string | number | null;
  paid_amount?: string | number | null;
  balance?: string | number | null;
  item_details?: unknown[] | null;
  restaurant_details?: {
    sender?: {
      sender_name?: string | null;
    } | null;
    receiver?: {
      receiver_name?: string | null;
    } | null;
  } | null;
}

export interface MappedPurchaseItem {
  lineIndex: number;
  itemId: string | null;
  itemName: string | null;
  qty: number | null;
  unit: string | null;
  lblUnit: string | null;
  price: number | null;
  weightedPrice: number | null;
  amount: number | null;
  discount: number | null;
  tax1Amount: number | null;
  tax2Amount: number | null;
  tax3Amount: number | null;
  tax4Amount: number | null;
  hsnCode: string | null;
  sapCode: string | null;
  category: string | null;
  yieldQty: number | null;
  rawItem: unknown;
}

export interface MappedPurchaseInvoice {
  purchaseId: string;
  mrnNo: string | null;
  invoiceNumber: string | null;
  type: string | null;
  receiverType: string | null;
  gstNo: string | null;
  invoiceDate: Date | null;
  supplierName: string | null;
  supplierId: string | null;
  status: string | null;
  paymentStatus: string | null;
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  deliveryCharge: number | null;
  roundOffAmount: number | null;
  paidAmount: number | null;
  total: number | null;
  lineItemCount: number;
  rawCreatedOn: string | null;
  rawModifiedOn: string | null;
  rawPayload: unknown;
  items: MappedPurchaseItem[];
}

export interface MappedConsumptionItem {
  lineIndex: number;
  itemId: string | null;
  itemName: string | null;
  qty: number | null;
  unit: string | null;
  lblUnit: string | null;
  price: number | null;
  weightedPrice: number | null;
  amount: number | null;
  discount: number | null;
  tax1Amount: number | null;
  tax2Amount: number | null;
  tax3Amount: number | null;
  tax4Amount: number | null;
  hsnCode: string | null;
  sapCode: string | null;
  category: string | null;
  subCategory: string | null;
  yieldQty: number | null;
  rawItem: unknown;
}

export interface MappedConsumptionInvoice {
  consumptionInvoiceId: string;
  mrnNo: string | null;
  invoiceNumber: string | null;
  type: string | null;
  status: string | null;
  paymentStatus: string | null;
  invoiceDate: Date | null;
  sender: string | null;
  receiver: string | null;
  department: string | null;
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  deliveryCharge: number | null;
  roundOffAmount: number | null;
  invoiceTotal: number | null;
  paidAmount: number | null;
  balance: number | null;
  lineItemCount: number;
  rawCreatedOn: string | null;
  rawModifiedOn: string | null;
  rawPayload: unknown;
  items: MappedConsumptionItem[];
}

function toNullableString(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function toNullableNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function parsePetpoojaInvoiceDate(val: unknown): Date | null {
  const s = toNullableString(val);
  if (!s) return null;
  const ddmmyyyy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (ddmmyyyy) {
    return new Date(Date.UTC(Number(ddmmyyyy[3]), Number(ddmmyyyy[2]) - 1, Number(ddmmyyyy[1])));
  }
  const yyyymmdd = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (yyyymmdd) {
    return new Date(Date.UTC(Number(yyyymmdd[1]), Number(yyyymmdd[2]) - 1, Number(yyyymmdd[3])));
  }
  return null;
}

export function clampInventoryFromDate(fromDate: string): string {
  const parsed = parsePetpoojaInvoiceDate(fromDate);
  if (!parsed || parsed.getTime() < MIN_START_DATE_UTC_MS) {
    return "01-11-2026";
  }
  return fromDate;
}

export function isOnOrAfterInventoryStartDate(invoiceDate: Date | null): boolean {
  if (!invoiceDate) return false;
  return invoiceDate.getTime() >= MIN_START_DATE_UTC_MS;
}

function formatDateDDMMYYYY(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * Splits a date range into consecutive, non-overlapping calendar-month batches
 * in DD-MM-YYYY format, clamping the start date to >= 01-11-2026.
 */
export function splitInventoryDateRangeIntoMonthlyBatches(
  fromDate: string,
  toDate: string
): Array<{ fromDate: string; toDate: string }> {
  const clampedFrom = clampInventoryFromDate(fromDate);
  const start = parsePetpoojaInvoiceDate(clampedFrom)!;
  const end = parsePetpoojaInvoiceDate(toDate) ?? start;
  if (end.getTime() < start.getTime()) {
    return [{ fromDate: formatDateDDMMYYYY(start), toDate: formatDateDDMMYYYY(start) }];
  }

  const batches: Array<{ fromDate: string; toDate: string }> = [];
  let cursor = new Date(start.getTime());

  while (cursor.getTime() <= end.getTime()) {
    const monthEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0));
    const batchEnd = monthEnd.getTime() <= end.getTime() ? monthEnd : end;
    batches.push({
      fromDate: formatDateDDMMYYYY(cursor),
      toDate: formatDateDDMMYYYY(batchEnd),
    });
    cursor = new Date(Date.UTC(batchEnd.getUTCFullYear(), batchEnd.getUTCMonth(), batchEnd.getUTCDate() + 1));
  }

  return batches;
}

export function isSupplierPurchaseRecord(raw: RawPetpoojaPurchaseRecord): boolean {
  return raw.type === "Normal" && raw.receiver_type === "Supplier";
}

export function sanitizeRawPayload(raw: unknown): unknown {
  if (raw === undefined || raw === null) return null;
  const cloned = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  if (
    cloned &&
    typeof cloned === "object" &&
    cloned.restaurant_details &&
    typeof cloned.restaurant_details === "object" &&
    !Array.isArray(cloned.restaurant_details)
  ) {
    delete (cloned.restaurant_details as Record<string, unknown>).SERVER_PRIVAT_ADDRESS;
  }
  return cloned;
}

export function mapPurchaseInvoiceRecord(raw: RawPetpoojaPurchaseRecord): MappedPurchaseInvoice {
  const purchaseId = toNullableString(raw.purchase_id);
  if (!purchaseId) {
    throw new PetpoojaApiError("Petpooja purchase record is missing purchase_id");
  }
  const rawRecord = raw as unknown as Record<string, unknown>;
  const rawItems = Array.isArray(rawRecord.item_details) ? rawRecord.item_details : [];
  const items: MappedPurchaseItem[] = rawItems.map((item, lineIndex) => {
    const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      lineIndex,
      itemId: toNullableString(rec.item_id),
      itemName: toNullableString(rec.itemname),
      qty: toNullableNumber(rec.qty),
      unit: toNullableString(rec.unit),
      lblUnit: toNullableString(rec.lbl_unit),
      price: toNullableNumber(rec.price),
      weightedPrice: toNullableNumber(rec.weighted_price),
      amount: toNullableNumber(rec.amount),
      discount: toNullableNumber(rec.discount),
      tax1Amount: toNullableNumber(rec.tax1_amount),
      tax2Amount: toNullableNumber(rec.tax2_amount),
      tax3Amount: toNullableNumber(rec.tax3_amount),
      tax4Amount: toNullableNumber(rec.tax4_amount),
      hsnCode: toNullableString(rec.hsn_code),
      sapCode: toNullableString(rec.sap_code),
      category: toNullableString(rec.category),
      yieldQty: toNullableNumber(rec.yield_qty),
      rawItem: JSON.parse(JSON.stringify(item ?? {})),
    };
  });

  return {
    purchaseId,
    mrnNo: toNullableString(raw.mrn_no),
    invoiceNumber: toNullableString(raw.invoice_number),
    type: toNullableString(raw.type),
    receiverType: toNullableString(raw.receiver_type),
    gstNo: toNullableString(rawRecord.gst_no),
    invoiceDate: parsePetpoojaInvoiceDate(raw.invoice_date),
    supplierName: toNullableString(raw.restaurant_details?.receiver?.receiver_name),
    supplierId: toNullableString(raw.receiver_id),
    status: toNullableString(raw.action_status),
    paymentStatus: toNullableString(raw.payment),
    subtotal: toNullableNumber(raw.sub_total),
    tax: toNullableNumber(raw.total_tax),
    discount: toNullableNumber(raw.total_discount),
    deliveryCharge: toNullableNumber(raw.delivery_charge),
    roundOffAmount: toNullableNumber(rawRecord.round_off_amount),
    paidAmount: toNullableNumber(rawRecord.paid_amount),
    total: toNullableNumber(raw.total),
    lineItemCount: rawItems.length,
    rawCreatedOn: toNullableString(rawRecord.created_on),
    rawModifiedOn: toNullableString(rawRecord.modified_on),
    rawPayload: sanitizeRawPayload(raw),
    items,
  };
}

export function mapPetpoojaConsumptionInvoice(
  raw: RawPetpoojaConsumptionRecord
): MappedConsumptionInvoice {
  const consumptionInvoiceId = toNullableString(raw.sale_id);
  if (!consumptionInvoiceId) {
    throw new PetpoojaApiError("Petpooja consumption record is missing sale_id");
  }
  const subtotal = toNullableNumber(raw.sub_total);
  const tax = toNullableNumber(raw.total_tax);
  const discount = toNullableNumber(raw.total_discount);
  const invoiceTotal = toNullableNumber(raw.total);
  const paidAmount = toNullableNumber(raw.paid_amount);
  const explicitBalance = toNullableNumber(raw.balance);
  const balance =
    explicitBalance !== null
      ? explicitBalance
      : invoiceTotal !== null && paidAmount !== null
        ? Number((invoiceTotal - paidAmount).toFixed(2))
        : null;

  const rawItems = Array.isArray(raw.item_details) ? raw.item_details : [];
  const items: MappedConsumptionItem[] = rawItems.map((item, lineIndex) => {
    const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      lineIndex,
      itemId: toNullableString(rec.item_id),
      itemName: toNullableString(rec.itemname),
      qty: toNullableNumber(rec.qty),
      unit: toNullableString(rec.unit),
      lblUnit: toNullableString(rec.lbl_unit),
      price: toNullableNumber(rec.price),
      weightedPrice: toNullableNumber(rec.weighted_price),
      amount: toNullableNumber(rec.amount),
      discount: toNullableNumber(rec.discount),
      tax1Amount: toNullableNumber(rec.tax1_amount),
      tax2Amount: toNullableNumber(rec.tax2_amount),
      tax3Amount: toNullableNumber(rec.tax3_amount),
      tax4Amount: toNullableNumber(rec.tax4_amount),
      hsnCode: toNullableString(rec.hsn_code),
      sapCode: toNullableString(rec.sap_code),
      category: toNullableString(rec.category),
      subCategory: toNullableString(rec.sub_category),
      yieldQty: toNullableNumber(rec.yield_qty),
      rawItem: JSON.parse(JSON.stringify(item ?? {})),
    };
  });

  const rawRecord = raw as unknown as Record<string, unknown>;

  return {
    consumptionInvoiceId,
    mrnNo: toNullableString(raw.mrn_no),
    invoiceNumber: toNullableString(rawRecord.invoice_number),
    type: toNullableString(rawRecord.type),
    status: toNullableString(rawRecord.action_status),
    paymentStatus: toNullableString(rawRecord.payment),
    invoiceDate: parsePetpoojaInvoiceDate(raw.invoice_date),
    sender: toNullableString(raw.restaurant_details?.sender?.sender_name),
    receiver: toNullableString(raw.restaurant_details?.receiver?.receiver_name),
    department:
      toNullableString(raw.department_name) ??
      toNullableString(raw.restaurant_details?.receiver?.receiver_name),
    subtotal,
    tax,
    discount,
    deliveryCharge: toNullableNumber(rawRecord.delivery_charge),
    roundOffAmount: toNullableNumber(rawRecord.round_off_amount),
    invoiceTotal,
    paidAmount,
    balance,
    lineItemCount: rawItems.length,
    rawCreatedOn: toNullableString(rawRecord.created_on),
    rawModifiedOn: toNullableString(rawRecord.modified_on),
    rawPayload: sanitizeRawPayload(raw),
    items,
  };
}

export function resolveSharedInventoryCredentials(config?: PetpoojaInventoryClientConfig) {
  const appKey = config?.appKey ?? process.env.PETPOOJA_INVENTORY_APP_KEY;
  const appSecret = config?.appSecret ?? process.env.PETPOOJA_INVENTORY_APP_SECRET;
  const accessToken = config?.accessToken ?? process.env.PETPOOJA_INVENTORY_ACCESS_TOKEN;
  const menuSharingCode =
    config?.menuSharingCode ?? process.env.PETPOOJA_INVENTORY_MENU_SHARING_CODE;

  if (!appKey || !appSecret || !accessToken || !menuSharingCode) {
    throw new PetpoojaApiError(
      "Missing Petpooja inventory credentials (PETPOOJA_INVENTORY_APP_KEY, PETPOOJA_INVENTORY_APP_SECRET, PETPOOJA_INVENTORY_ACCESS_TOKEN, PETPOOJA_INVENTORY_MENU_SHARING_CODE)."
    );
  }
  return { appKey, appSecret, accessToken, menuSharingCode };
}

async function postPetpoojaInventoryPage<T>(
  endpoint: string,
  payload: Record<string, string>,
  config?: PetpoojaInventoryClientConfig
): Promise<T> {
  const fetchFn = config?.fetchImpl ?? fetch;
  const timeoutMs = config?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const signal = config?.signal
    ? AbortSignal.any([controller.signal, config.signal])
    : controller.signal;

  try {
    const res = await fetchFn(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      throw new PetpoojaHttpError(res.status, res.statusText, await res.text().catch(() => undefined));
    }
    const data = (await res.json()) as T & { success?: string | boolean; message?: string; code?: string };
    if (data?.success === "0" || data?.success === false) {
      throw new PetpoojaApiError(data.message || "Petpooja inventory API error", data.code, String(data.success));
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new PetpoojaTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAllPurchaseInvoices(params: {
  fromDate: string;
  toDate: string;
  config?: PetpoojaInventoryClientConfig;
}): Promise<{ records: MappedPurchaseInvoice[]; pagesFetched: number }> {
  const creds = resolveSharedInventoryCredentials(params.config);
  const endpoint = params.config?.purchaseEndpointUrl ?? DEFAULT_GET_PURCHASE_ENDPOINT;
  const maxPages = params.config?.maxPages ?? DEFAULT_MAX_PAGES;

  const effectiveFromDate = clampInventoryFromDate(params.fromDate);
  const records: MappedPurchaseInvoice[] = [];
  let refId = "";
  let pagesFetched = 0;

  for (let page = 0; page < maxPages; page++) {
    const sendPage = () =>
      postPetpoojaInventoryPage<{ purchases?: RawPetpoojaPurchaseRecord[] }>(
        endpoint,
        {
          app_key: creds.appKey,
          app_secret: creds.appSecret,
          access_token: creds.accessToken,
          menuSharingCode: creds.menuSharingCode,
          from_date: effectiveFromDate,
          to_date: params.toDate,
          refId,
        },
        params.config
      );
    const res = params.config?.retry ? await retrySync(sendPage, params.config.retry) : await sendPage();
    pagesFetched++;
    const batch = Array.isArray(res.purchases) ? res.purchases : [];
    if (batch.length === 0) break;

    for (const item of batch) {
      if (!isSupplierPurchaseRecord(item)) continue;
      const mapped = mapPurchaseInvoiceRecord(item);
      if (isOnOrAfterInventoryStartDate(mapped.invoiceDate)) {
        records.push(mapped);
      }
    }

    if (batch.length < PETPOOJA_INVENTORY_PAGE_SIZE) break;
    const nextRefId = toNullableString(batch[batch.length - 1]?.purchase_id);
    if (!nextRefId || nextRefId === refId) {
      throw new PetpoojaPaginationError("Pagination stalled on get_purchase: repeated or missing purchase_id");
    }
    refId = nextRefId;
  }

  return { records, pagesFetched };
}

export async function fetchAllConsumptionInvoices(params: {
  fromDate: string;
  toDate: string;
  config?: PetpoojaInventoryClientConfig;
}): Promise<{ records: MappedConsumptionInvoice[]; pagesFetched: number }> {
  const creds = resolveSharedInventoryCredentials(params.config);
  const endpoint = params.config?.salesEndpointUrl ?? DEFAULT_GET_SALES_ENDPOINT;
  const maxPages = params.config?.maxPages ?? DEFAULT_MAX_PAGES;

  const effectiveFromDate = clampInventoryFromDate(params.fromDate);
  const records: MappedConsumptionInvoice[] = [];
  let refId = "";
  let pagesFetched = 0;

  for (let page = 0; page < maxPages; page++) {
    const sendPage = () =>
      postPetpoojaInventoryPage<{ sales?: RawPetpoojaConsumptionRecord[] }>(
        endpoint,
        {
          app_key: creds.appKey,
          app_secret: creds.appSecret,
          access_token: creds.accessToken,
          menuSharingCode: creds.menuSharingCode,
          from_date: effectiveFromDate,
          to_date: params.toDate,
          refId,
          slType: "sale",
        },
        params.config
      );
    const res = params.config?.retry ? await retrySync(sendPage, params.config.retry) : await sendPage();
    pagesFetched++;
    const batch = Array.isArray(res.sales) ? res.sales : [];
    if (batch.length === 0) break;

    for (const item of batch) {
      const mapped = mapPetpoojaConsumptionInvoice(item);
      if (isOnOrAfterInventoryStartDate(mapped.invoiceDate)) {
        records.push(mapped);
      }
    }

    if (batch.length < PETPOOJA_INVENTORY_PAGE_SIZE) break;
    const nextRefId = toNullableString(batch[batch.length - 1]?.sale_id);
    if (!nextRefId || nextRefId === refId) {
      throw new PetpoojaPaginationError("Pagination stalled on get_sales: repeated or missing sale_id");
    }
    refId = nextRefId;
  }

  return { records, pagesFetched };
}
