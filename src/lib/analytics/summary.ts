import "server-only";

import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";
import { getSalesInRange, getNetSales } from "./sales";
import { getProductProfitability, getUnmappedSalesSummary } from "./profitability";
import { getOperatingCostsInRange, getTotalOperatingCosts } from "./operating-costs";
import {
  getEstimatedOperationalContribution,
  type OperationalContributionInputs,
} from "./operational-contribution";

export interface OperationalContributionForRange extends OperationalContributionInputs {
  range: DateRange;
  contribution: number | null;
  isComplete: boolean;
  incompleteComponents: string[];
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
  const [salesInRange, productProfitability, unmappedSummary, operatingCostsInRange] =
    await Promise.all([
      getSalesInRange(range, scope),
      getProductProfitability(range, scope),
      scope ? getUnmappedSalesSummary(range, scope) : Promise.resolve({ unmappedItemCount: 0, unmappedQuantity: 0, unmappedRevenue: 0 }),
      getOperatingCostsInRange(range, scope?.outletId),
    ]);

  const netSales = getNetSales(salesInRange);
  const hasIncompleteCosting =
    unmappedSummary.unmappedItemCount > 0 || productProfitability.some((p) => !p.isCostKnown);
  const foodCost = hasIncompleteCosting
    ? null
    : productProfitability.reduce((sum, p) => sum + (p.foodCost ?? 0), 0);
  // Wastage and breakage are quantity-only modules in this phase; do not deduct monetary values or fall back to mock data.
  const wastageCost = 0;
  const breakageCost = 0;
  const operatingCosts = getTotalOperatingCosts(operatingCostsInRange);

  const incompleteComponents: string[] = [];
  if (netSales === null) incompleteComponents.push("Sales");
  if (foodCost === null) incompleteComponents.push("Food Cost");

  const isComplete = incompleteComponents.length === 0;

  const contribution = getEstimatedOperationalContribution({
    netSales,
    foodCost,
    wastageCost,
    breakageCost,
    operatingCosts,
    isWastageCostComplete: true,
    isBreakageCostComplete: true,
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
  };
}
