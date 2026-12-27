import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/scope";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import type { SalesScope } from "@/lib/data/sales";
import { IndianRupee, ReceiptIndianRupee, ChefHat, Trash2, TrendingUp } from "lucide-react";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { MetricCard } from "@/components/dashboard/ui-kit";
import { SalesPerformanceChart, type SalesPerformancePoint } from "@/components/dashboard/sales-performance-chart";
import { CategoryPerformanceChart, type CategoryPerformancePoint } from "@/components/dashboard/category-performance-chart";
import { TopPerformingItems } from "@/components/dashboard/top-performing-items";
import { ItemsNeedingAttention, type AttentionProduct } from "@/components/dashboard/items-needing-attention";
import { PreparedVsSoldTrendChart } from "@/components/dashboard/prepared-vs-sold-trend-chart";
import { FoodPrepWastageChart, type PreparationChartPoint } from "@/components/dashboard/food-prep-wastage-chart";
import { ManpowerOverview } from "@/components/dashboard/manpower-overview";
import { BreakageSummary } from "@/components/dashboard/breakage-summary";
import { ManagementAttention } from "@/components/dashboard/management-attention";
import { inr, num, pct } from "@/lib/format";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getCategoriesFromDatabase } from "@/lib/data/categories";
import {
  getSalesSummary,
  getSalesTrend,
  getOrdersTrend,
  getProductProfitability,
  getLossMakingProducts,
  getHighSalesLowMarginProducts,
  getPreparationVsSoldVsWasted,
  getPreparationTrend,
  getWastageInRange,
  getWastageCost,
  getAttendanceInRange,
  getAttendanceSummary,
  getDepartmentManpower,
  getBreakageInRange,
  getBreakageCost,
  getHighestCostBreakageDepartment,
  getOperationalContributionForRange,
  comparePeriodValues,
  type DateRange,
  type OperationalContributionForRange,
} from "@/lib/analytics";

/**
 * All server-side data for the Executive Dashboard, for a single
 * concrete range. Fetched once for the current range, and again for the
 * previous range only when comparison is active (see the page component
 * below) — every field here comes from an existing analytics function;
 * nothing is computed from raw JSON in this file.
 */
async function getExecutiveDashboardData(range: DateRange, scope: SalesScope) {
  const [
    contribution,
    salesSummary,
    salesTrend,
    ordersTrend,
    productProfitability,
    categories,
    preparationTotals,
    wastageInRange,
    attendanceInRange,
    departments,
    breakageInRange,
    highestCostDepartment,
  ] = await Promise.all([
    getOperationalContributionForRange(range, scope),
    getSalesSummary(range, scope),
    getSalesTrend(range, undefined, scope),
    getOrdersTrend(range, undefined, scope),
    getProductProfitability(range, scope),
    getCategoriesFromDatabase(scope),
    getPreparationVsSoldVsWasted(range, scope),
    getWastageInRange(range, scope),
    getAttendanceInRange(range),
    getDepartmentManpower(scope),
    getBreakageInRange(range, scope),
    getHighestCostBreakageDepartment(range, scope),
  ]);

  return {
    contribution,
    orderCount: salesSummary.orderCount,
    salesTrend,
    ordersTrend,
    productProfitability,
    categories,
    preparationTotals,
    wastageCost: getWastageCost(wastageInRange),
    attendance: getAttendanceSummary(attendanceInRange),
    departments,
    breakageCost: getBreakageCost(breakageInRange),
    breakageEventCount: breakageInRange.length,
    highestCostDepartment,
  };
}

function buildKpiComparisons(
  current: Pick<OperationalContributionForRange, "netSales" | "foodCost" | "wastageCost" | "breakageCost" | "contribution">,
  currentOrderCount: number,
  previous: Pick<OperationalContributionForRange, "netSales" | "foodCost" | "wastageCost" | "breakageCost" | "contribution">,
  previousOrderCount: number
) {
  return {
    netSales: comparePeriodValues(current.netSales, previous.netSales),
    orderCount: comparePeriodValues(currentOrderCount, previousOrderCount),
    foodCost: comparePeriodValues(current.foodCost, previous.foodCost),
    wastageCost: comparePeriodValues(current.wastageCost, previous.wastageCost),
    breakageCost: comparePeriodValues(current.breakageCost, previous.breakageCost),
    contribution: comparePeriodValues(current.contribution, previous.contribution),
  };
}

export default async function DashboardOverviewPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user || user.role !== "superuser") {
    redirect("/dashboard/sales");
  }
  const params = await searchParams;
  const resolvedRange = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();
  const { range, comparison, previousRange } = resolvedRange;

  const [current, previous, preparationTrend] = await Promise.all([
    getExecutiveDashboardData(range, scope),
    comparison === "previous" && previousRange
      ? getExecutiveDashboardData(previousRange, scope)
      : Promise.resolve(null),
    getPreparationTrend(range, "day", scope),
  ]);

  const deltas =
    previous !== null
      ? buildKpiComparisons(current.contribution, current.orderCount, previous.contribution, previous.orderCount)
      : null;
  const comparisonLabel = deltas ? "vs previous period" : undefined;

  const { netSales, foodCost, contribution } = current.contribution;
  const foodCostPct = netSales !== null && foodCost !== null && netSales > 0 ? (foodCost / netSales) * 100 : null;
  const wastagePctOfSales = netSales !== null && netSales > 0 ? (current.wastageCost / netSales) * 100 : null;
  const contributionPct = netSales !== null && contribution !== null && netSales > 0 ? (contribution / netSales) * 100 : null;

  // --- Sales Performance chart: merge getSalesTrend + getOrdersTrend by period ---
  const ordersByPeriod = new Map(current.ordersTrend.map((point) => [point.period, point.orderCount]));
  const salesPerformanceData: SalesPerformancePoint[] = current.salesTrend.map((point) => ({
    period: point.period,
    netSales: point.netSales,
    orderCount: ordersByPeriod.get(point.period) ?? 0,
  }));

  // --- Category Performance: group getProductProfitability by categoryId, join getCategories names ---
  const categoryNameById = new Map(current.categories.map((c) => [c.category_id, c.name]));
  const netSalesByCategory = new Map<string, number>();
  for (const product of current.productProfitability) {
    netSalesByCategory.set(
      product.categoryId,
      (netSalesByCategory.get(product.categoryId) ?? 0) + product.revenue
    );
  }
  const categoryPerformanceData: CategoryPerformancePoint[] = Array.from(
    netSalesByCategory.entries()
  ).map(([categoryId, netSalesForCategory]) => ({
    categoryId,
    name: categoryNameById.get(categoryId) ?? categoryId,
    netSales: netSalesForCategory,
  }));

  // --- Items Needing Attention: loss-making + high-sales/low-margin, deduped ---
  const lossMaking = getLossMakingProducts(current.productProfitability);
  const highSalesLowMargin = getHighSalesLowMarginProducts(current.productProfitability);
  const lossMakingIds = new Set(lossMaking.map((p) => p.productId));
  const attentionProducts: AttentionProduct[] = [
    ...lossMaking.map((product) => ({ product, classification: "Loss-Making Product" as const })),
    ...highSalesLowMargin
      .filter((product) => !lossMakingIds.has(product.productId))
      .map((product) => ({ product, classification: "High Sales / Low Margin" as const })),
  ];

  const preparationChartData: PreparationChartPoint[] = current.preparationTotals
    .map((totals) => ({
      productId: totals.productId,
      name: totals.name,
      prepared: totals.preparedQuantity,
      sold: totals.soldQuantity,
      wasted: totals.wastedQuantity,
    }))
    .sort((a, b) => b.prepared - a.prepared);
  const totalPrepared = current.preparationTotals.reduce((sum, p) => sum + p.preparedQuantity, 0);
  const totalSold = current.preparationTotals.reduce((sum, p) => sum + p.soldQuantity, 0);
  const totalWasted = current.preparationTotals.reduce((sum, p) => sum + p.wastedQuantity, 0);
  const preparationUnits = new Set(current.preparationTotals.flatMap((row) => row.preparationUnit ?? []));
  const preparationWastagePct = preparationUnits.size === 1 && totalPrepared > 0
    ? (totalWasted / totalPrepared) * 100
    : null;

  // --- Management Attention: the two approved threshold-free insights ---
  const departmentsOverBenchmark = current.departments.filter((dept) => dept.variance > 0);

  return (
    <PageContainer
      title="Executive Dashboard"
      description="Restaurant performance overview and management analytics"
    >
      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label="Net Sales"
          value={inr(netSales)}
          delta={deltas?.netSales.percentageChange ?? undefined}
          comparisonLabel={comparisonLabel}
          icon={IndianRupee}
          highlight
        />
        <MetricCard
          label="Orders"
          value={num(current.orderCount)}
          delta={deltas?.orderCount.percentageChange ?? undefined}
          comparisonLabel={comparisonLabel}
          icon={ReceiptIndianRupee}
          tone="accent"
        />
        <MetricCard
          label="Food Cost"
          value={inr(foodCost)}
          delta={deltas?.foodCost.percentageChange ?? undefined}
          deltaInvert
          comparisonLabel={comparisonLabel}
          sub={`${pct(foodCostPct)} of net sales`}
          icon={ChefHat}
          tone="warning"
        />
        <Link href="/dashboard/wastage" className="block">
          <MetricCard
            label="Wastage"
            value={inr(current.wastageCost)}
            delta={deltas?.wastageCost.percentageChange ?? undefined}
            deltaInvert
            comparisonLabel={comparisonLabel}
            sub={`${pct(wastagePctOfSales)} of net sales`}
            icon={Trash2}
            tone="negative"
          />
        </Link>
        <MetricCard
          label="Est. Operational Contribution"
          value={inr(contribution)}
          delta={deltas?.contribution.percentageChange ?? undefined}
          comparisonLabel={comparisonLabel}
          sub={`${pct(contributionPct)} of net sales`}
          icon={TrendingUp}
          tone="positive"
        />
      </div>

      {/* Sales + category */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SalesPerformanceChart data={salesPerformanceData} />
        <CategoryPerformanceChart data={categoryPerformanceData} />
      </div>

      {/* Top items + attention */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TopPerformingItems items={current.productProfitability} categoryNameById={categoryNameById} />
        <ItemsNeedingAttention items={attentionProducts} />
      </div>

      {/* Preparation & wastage + manpower/breakage */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="surface-card flex flex-col p-5 xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">Food Preparation &amp; Wastage</h3>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Prepared, sold and wasted quantities for tracked preparation items.
              </p>
            </div>
            <Link
              href="/dashboard/wastage"
              className="border-border hover:bg-secondary inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
            >
              View Wastage Analysis
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_190px]">
            <FoodPrepWastageChart data={preparationChartData} />
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
              <div className="bg-secondary rounded-xl p-3">
                <p className="text-muted-foreground text-[11px]">Wastage Cost</p>
                <p className="num mt-1 text-lg font-bold">{inr(current.wastageCost)}</p>
              </div>
              <div className="bg-secondary rounded-xl p-3">
                <p className="text-muted-foreground text-[11px]">Wastage %</p>
                <p className="num text-danger mt-1 text-lg font-bold">{preparationWastagePct === null ? "—" : pct(preparationWastagePct)}</p>
              </div>
              <div className="bg-secondary rounded-xl p-3">
                <p className="text-muted-foreground text-[11px]">Units Sold</p>
                <p className="num text-success mt-1 text-lg font-bold">{num(totalSold)}</p>
              </div>
            </div>
          </div>
          <p className="text-muted-foreground mt-4 text-xs">
            <span className="bg-warning mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" />
            Preparation and wastage are grouped by preparation item. Sales are grouped by menu product.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <PreparedVsSoldTrendChart data={preparationTrend} />
          <ManpowerOverview attendance={current.attendance} departments={current.departments} />
          <BreakageSummary
            totalCost={current.breakageCost}
            eventCount={current.breakageEventCount}
            highestCostDepartment={current.highestCostDepartment}
            comparison={deltas?.breakageCost}
          />
        </div>
      </div>

      {/* Management attention */}
      <ManagementAttention
        highSalesLowMarginProducts={highSalesLowMargin}
        departmentsOverBenchmark={departmentsOverBenchmark}
      />
    </PageContainer>
  );
}
