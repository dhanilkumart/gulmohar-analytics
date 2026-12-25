import { prisma } from "@/lib/db/client";
import {
  fetchAllConsumptionInvoices,
  fetchAllPurchaseInvoices,
  splitInventoryDateRangeIntoMonthlyBatches,
  type PetpoojaInventoryClientConfig,
} from "./inventory-client";

export interface InventoryBatchResult {
  fromDate: string;
  toDate: string;
  pagesFetched: number;
  recordsFetched: number;
  upsertedCount: number;
  error?: string;
}

export interface InventorySyncResult {
  set: "purchases" | "consumption";
  pagesFetched: number;
  recordsFetched: number;
  upsertedCount: number;
  batches: InventoryBatchResult[];
}

export async function syncPurchaseInvoices(params: {
  organizationId: string;
  outletId: string;
  fromDate: string;
  toDate: string;
  config?: PetpoojaInventoryClientConfig;
}): Promise<InventorySyncResult> {
  const batches = splitInventoryDateRangeIntoMonthlyBatches(params.fromDate, params.toDate);
  const batchResults: InventoryBatchResult[] = [];
  let totalPages = 0;
  let totalFetched = 0;
  let totalUpserted = 0;

  for (const batch of batches) {
    const { records, pagesFetched } = await fetchAllPurchaseInvoices({
      fromDate: batch.fromDate,
      toDate: batch.toDate,
      config: params.config,
    });

    const now = new Date();
    let upsertedCount = 0;

    for (const r of records) {
      await prisma.petpoojaPurchaseInvoice.upsert({
        where: {
          outletId_purchaseId: {
            outletId: params.outletId,
            purchaseId: r.purchaseId,
          },
        },
        update: {
          mrnNo: r.mrnNo,
          invoiceNumber: r.invoiceNumber,
          invoiceDate: r.invoiceDate,
          supplierName: r.supplierName,
          supplierId: r.supplierId,
          status: r.status,
          paymentStatus: r.paymentStatus,
          subtotal: r.subtotal,
          tax: r.tax,
          discount: r.discount,
          deliveryCharge: r.deliveryCharge,
          total: r.total,
          syncedAt: now,
        },
        create: {
          organizationId: params.organizationId,
          outletId: params.outletId,
          purchaseId: r.purchaseId,
          mrnNo: r.mrnNo,
          invoiceNumber: r.invoiceNumber,
          invoiceDate: r.invoiceDate,
          supplierName: r.supplierName,
          supplierId: r.supplierId,
          status: r.status,
          paymentStatus: r.paymentStatus,
          subtotal: r.subtotal,
          tax: r.tax,
          discount: r.discount,
          deliveryCharge: r.deliveryCharge,
          total: r.total,
          syncedAt: now,
        },
      });
      upsertedCount++;
    }

    totalPages += pagesFetched;
    totalFetched += records.length;
    totalUpserted += upsertedCount;
    batchResults.push({
      fromDate: batch.fromDate,
      toDate: batch.toDate,
      pagesFetched,
      recordsFetched: records.length,
      upsertedCount,
    });
  }

  return {
    set: "purchases",
    pagesFetched: totalPages,
    recordsFetched: totalFetched,
    upsertedCount: totalUpserted,
    batches: batchResults,
  };
}

export async function syncConsumptionInvoices(params: {
  organizationId: string;
  outletId: string;
  fromDate: string;
  toDate: string;
  config?: PetpoojaInventoryClientConfig;
}): Promise<InventorySyncResult> {
  const batches = splitInventoryDateRangeIntoMonthlyBatches(params.fromDate, params.toDate);
  const batchResults: InventoryBatchResult[] = [];
  let totalPages = 0;
  let totalFetched = 0;
  let totalUpserted = 0;

  for (const batch of batches) {
    const { records, pagesFetched } = await fetchAllConsumptionInvoices({
      fromDate: batch.fromDate,
      toDate: batch.toDate,
      config: params.config,
    });

    const now = new Date();
    let upsertedCount = 0;

    for (const r of records) {
      await prisma.petpoojaConsumptionInvoice.upsert({
        where: {
          outletId_consumptionInvoiceId: {
            outletId: params.outletId,
            consumptionInvoiceId: r.consumptionInvoiceId,
          },
        },
        update: {
          mrnNo: r.mrnNo,
          invoiceDate: r.invoiceDate,
          sender: r.sender,
          receiver: r.receiver,
          department: r.department,
          subtotal: r.subtotal,
          tax: r.tax,
          discount: r.discount,
          invoiceTotal: r.invoiceTotal,
          paidAmount: r.paidAmount,
          balance: r.balance,
          lineItemCount: r.lineItemCount,
          syncedAt: now,
        },
        create: {
          organizationId: params.organizationId,
          outletId: params.outletId,
          consumptionInvoiceId: r.consumptionInvoiceId,
          mrnNo: r.mrnNo,
          invoiceDate: r.invoiceDate,
          sender: r.sender,
          receiver: r.receiver,
          department: r.department,
          subtotal: r.subtotal,
          tax: r.tax,
          discount: r.discount,
          invoiceTotal: r.invoiceTotal,
          paidAmount: r.paidAmount,
          balance: r.balance,
          lineItemCount: r.lineItemCount,
          syncedAt: now,
        },
      });
      upsertedCount++;
    }

    totalPages += pagesFetched;
    totalFetched += records.length;
    totalUpserted += upsertedCount;
    batchResults.push({
      fromDate: batch.fromDate,
      toDate: batch.toDate,
      pagesFetched,
      recordsFetched: records.length,
      upsertedCount,
    });
  }

  return {
    set: "consumption",
    pagesFetched: totalPages,
    recordsFetched: totalFetched,
    upsertedCount: totalUpserted,
    batches: batchResults,
  };
}

export interface ConsumptionDepartmentSummaryRow {
  department: string;
  invoiceCount: number;
  subtotal: number;
  tax: number;
  discount: number;
  invoiceTotal: number;
  paidAmount: number;
  balance: number;
}

export async function getConsumptionDepartmentSummary(params: {
  outletId: string;
  fromDate?: Date;
  toDate?: Date;
}): Promise<ConsumptionDepartmentSummaryRow[]> {
  const groups = await prisma.petpoojaConsumptionInvoice.groupBy({
    by: ["department"],
    where: {
      outletId: params.outletId,
      ...(params.fromDate || params.toDate
        ? {
            invoiceDate: {
              ...(params.fromDate ? { gte: params.fromDate } : {}),
              ...(params.toDate ? { lte: params.toDate } : {}),
            },
          }
        : {}),
    },
    _count: { id: true },
    _sum: {
      subtotal: true,
      tax: true,
      discount: true,
      invoiceTotal: true,
      paidAmount: true,
      balance: true,
    },
    orderBy: { department: "asc" },
  });

  return groups.map((g) => ({
    department: g.department ?? "Unassigned",
    invoiceCount: g._count.id,
    subtotal: Number(g._sum.subtotal ?? 0),
    tax: Number(g._sum.tax ?? 0),
    discount: Number(g._sum.discount ?? 0),
    invoiceTotal: Number(g._sum.invoiceTotal ?? 0),
    paidAmount: Number(g._sum.paidAmount ?? 0),
    balance: Number(g._sum.balance ?? 0),
  }));
}
