import { resolveApplicableDishCost, type DishCostEntry } from "./menu-cost";

export interface SoldCategoryItemRow {
  categoryId: string;
  productId: string;
  orderDate: string;
  quantity: number;
}

export function computeCategoryMaterialCosts(
  soldItems: SoldCategoryItemRow[],
  costsByProductId: Map<string, DishCostEntry[]>
): Map<string, { materialCost: number; missingCostCount: number }> {
  const byCategory = new Map<
    string,
    { materialCost: number; missingProductIds: Set<string> }
  >();

  for (const item of soldItems) {
    let entry = byCategory.get(item.categoryId);
    if (!entry) {
      entry = { materialCost: 0, missingProductIds: new Set() };
      byCategory.set(item.categoryId, entry);
    }
    const unitCost = resolveApplicableDishCost(
      costsByProductId.get(item.productId) ?? [],
      item.orderDate
    );
    if (unitCost === null) {
      entry.missingProductIds.add(item.productId);
    } else {
      entry.materialCost += item.quantity * unitCost;
    }
  }

  const result = new Map<string, { materialCost: number; missingCostCount: number }>();
  for (const [categoryId, data] of byCategory.entries()) {
    result.set(categoryId, {
      materialCost: Number(data.materialCost.toFixed(2)),
      missingCostCount: data.missingProductIds.size,
    });
  }
  return result;
}
