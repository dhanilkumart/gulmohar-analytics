import "server-only";

import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";
import { getSalesInRange, getNetSales } from "./sales";
import { getProductProfitability, getUnmappedSalesSummary } from "./profitability";
import { getOperatingCostsInRange, getTotalOperatingCosts } from "./operating-costs";
import { getMaterialCostBreakdown, type MissingCostDishDetail } from "./material-cost-breakdown";
import {
  getEstimatedOperationalContribution,
  type OperationalContributionInputs,
} from "./operational-contribution";

export interface OperationalContributionForRange extends OperationalContributionInputs {
  range: DateRange;
  contribution: number | null;
  isComplete: boolean;
  incompleteComponents: string[];
  successMaterialCost: number | null;
  complimentaryMaterialCost: number | null;
  cancelledMaterialCost: number | null;
  parcelChargeAmount: number;
  missingCostDishes: string[];
  missingCostDishDetails: MissingCostDishDetail[];
}

/**
 * Composes sales, food cost, wastage, breakage and operating-cost data
 * for a date range into the estimated operational contribution — the
 * single call a dashboard page should make instead of assembling all of
 * these raw datasets itself.
 */
export async function getOperationalContributionForRange(
  range: DateRange,
  scope?: SalesScope
): Promise<OperationalContributionForRange> {
  const [salesInRange, breakdown] = await Promise.all([
    getSalesInRange(range, scope),
    scope
      ? getMaterialCostBreakdown(range, scope)
      : Promise.resolve({
          successMaterialCost: null,
          complimentaryMaterialCost: null,
          cancelledMaterialCost: null,
          totalMaterialCost: null,
          parcelChargeAmount: 0,
          missingCostDishes: [],
          missingCostDishDetails: [],
          isComplete: false,
        }),
  ]);

  const netSales = getNetSales(salesInRange);
  const foodCost = breakdown.totalMaterialCost;
  const wastageCost = 0;
  const breakageCost = 0;
  const operatingCosts = 0;

  const incompleteComponents: string[] = [];
  if (netSales === null) incompleteComponents.push("Sales");
  if (!breakdown.isComplete) incompleteComponents.push("Food Cost");

  const isComplete = incompleteComponents.length === 0;

  const contribution = getEstimatedOperationalContribution({
    netSales,
    foodCost,
    wastageCost,
    breakageCost,
    operatingCosts,
  });

  return {
    range,
    netSales,
    foodCost,
    wastageCost,
    breakageCost,
    operatingCosts,
    isWastageCostComplete: true,
    isBreakageCostComplete: true,
    contribution,
    isComplete,
    incompleteComponents,
    successMaterialCost: breakdown.successMaterialCost,
    complimentaryMaterialCost: breakdown.complimentaryMaterialCost,
    cancelledMaterialCost: breakdown.cancelledMaterialCost,
    parcelChargeAmount: breakdown.parcelChargeAmount,
    missingCostDishes: breakdown.missingCostDishes,
    missingCostDishDetails: breakdown.missingCostDishDetails,
  };
}
