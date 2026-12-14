import { prisma } from "@/lib/db/client";

export interface ReprocessSalesItemsInput {
  outletId: string;
  productId: string;
  sourceItemCode: string;
  sourceItemName: string;
}

export interface ReprocessSalesItemsResult {
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
}

/**
 * Reprocesses historical unmapped `sales_order_items` for a specific outlet
 * using the verified `(outletId, petpoojaItemCode, itemName)` identity.
 *
 * - Never overwrites already-mapped rows (`productId IS NOT NULL`).
 * - Preserves original `itemName` and `petpoojaItemCode`.
 * - Idempotent and safe to retry.
 */
export async function reprocessHistoricalSalesItems(
  input: ReprocessSalesItemsInput
): Promise<ReprocessSalesItemsResult> {
  const code = input.sourceItemCode.trim();
  const name = input.sourceItemName.trim();

  if (!code || !name) {
    return { updatedCount: 0, skippedCount: 0, failedCount: 0 };
  }

  const alreadyMappedCount = await prisma.salesOrderItem.count({
    where: {
      salesOrder: { outletId: input.outletId },
      petpoojaItemCode: code,
      itemName: name,
      productId: { not: null },
    },
  });

  const updated = await prisma.salesOrderItem.updateMany({
    where: {
      salesOrder: { outletId: input.outletId },
      petpoojaItemCode: code,
      itemName: name,
      productId: null,
    },
    data: {
      productId: input.productId,
    },
  });

  return {
    updatedCount: updated.count,
    skippedCount: alreadyMappedCount,
    failedCount: 0,
  };
}
