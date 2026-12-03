import "server-only";

import type { SalesScope } from "@/lib/data/sales";
import type { DateRange } from "./date-range";
import { getSalesInRange, getNetSales } from "./sales";
import { getProductProfitability, getUnmappedSalesSummary } from "./profitability";
import { getWastageInRange, getWastageCostSummary } from "./wastage";
import { getBreakageInRange, getBreakageCostSummary } from "./breakage";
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
  const [salesInRange, productProfitability, unmappedSummary, wastageInRange, breakageInRange, operatingCostsInRange] =
    await Promise.all([
      getSalesInRange(range, scope),
      getProductProfitability(range, scope),
      scope ? getUnmappedSalesSummary(range, scope) : Promise.resolve({ unmappedItemCount: 0, unmappedQuantity: 0, unmappedRevenue: 0 }),
      getWastageInRange(range, scope),
      getBreakageInRange(range, scope),
      getOperatingCostsInRange(range, scope?.outletId),
    ]);

  const netSales = getNetSales(salesInRange);
  const hasIncompleteCosting =
    unmappedSummary.unmappedItemCount > 0 || productProfitability.some((p) => !p.isCostKnown);
  const foodCost = hasIncompleteCosting
    ? null
    : productProfitability.reduce((sum, p) => sum + (p.foodCost ?? 0), 0);
  const wastageSummary = getWastageCostSummary(wastageInRange);
  const breakageSummary = getBreakageCostSummary(breakageInRange);
  const wastageCost = wastageSummary.totalCost;
  const breakageCost = breakageSummary.totalCost;
  const operatingCosts = getTotalOperatingCosts(operatingCostsInRange);

  const incompleteComponents: string[] = [];
  if (netSales === null) incompleteComponents.push("Sales");
  if (foodCost === null) incompleteComponents.push("Food Cost");
  if (!wastageSummary.isComplete) incompleteComponents.push("Wastage");
  if (!breakageSummary.isComplete) incompleteComponents.push("Breakage");

  const isComplete = incompleteComponents.length === 0;

  const contribution = getEstimatedOperationalContribution({
    netSales,
    foodCost,
    wastageCost,
    breakageCost,
    operatingCosts,
    isWastageCostComplete: wastageSummary.isComplete,
    isBreakageCostComplete: breakageSummary.isComplete,
  });

  return {
    range,
    netSales,
    foodCost,
    wastageCost,
    breakageCost,
    operatingCosts,
    isWastageCostComplete: wastageSummary.isComplete,
    isBreakageCostComplete: breakageSummary.isComplete,
    contribution,
    isComplete,
    incompleteComponents,
  };
}
