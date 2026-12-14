import { PageContainer } from "@/components/layout/page-container";
import { AnalyticsKpiGrid } from "@/components/dashboard/analytics-kpi-grid";
import { RevenueOrderTrendChart } from "@/components/dashboard/revenue-order-trend-chart";
import { CategorySalesTable } from "@/components/dashboard/category-sales-table";
import { ItemPerformanceSection } from "@/components/dashboard/item-performance-section";
import { DailySalesPurchaseConsumptionSection } from "@/components/dashboard/daily-sales-purchase-consumption-section";
import { WastageAnalyticsSection } from "@/components/dashboard/wastage-analytics-section";
import { Tier5PlSection } from "@/components/dashboard/tier5-pl-section";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache } from "@/lib/cache/analytics-cache";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getAnalyticsKpiDashboardData, getTier2SalesAnalysisData } from "@/lib/analytics/analytics-kpis";
import { getItemPerformance } from "@/lib/analytics/item-performance";
import { getDailySalesPurchaseConsumption } from "@/lib/analytics/daily-sales-purchase-consumption";
import { getWastageAnalytics } from "@/lib/analytics/wastage-register";
import { getMonthlyPlReport, getProfitabilityTrend } from "@/lib/analytics/pl";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const { range } = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();
  // Batch analytics queries in controlled stages to stay within Prisma's connection_limit=5 pool
  const cacheKey = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
  });
  const [data, tier2, tier3, dailyTable, wastageAnalytics, plReport, trendPoints] =
    await getOrSetAnalyticsCache(cacheKey, async () => {
      const [d, t2] = await Promise.all([
        getAnalyticsKpiDashboardData(range, scope),
        getTier2SalesAnalysisData(range, scope),
      ]);
      const [t3, dt] = await Promise.all([
        getItemPerformance(range, scope),
        getDailySalesPurchaseConsumption(range, scope),
      ]);
      const [wa, pl, tp] = await Promise.all([
        getWastageAnalytics(range, scope),
        getMonthlyPlReport(range, scope),
        getProfitabilityTrend(6, scope, range.to),
      ]);
      return [d, t2, t3, dt, wa, pl, tp] as const;
    });

  return (
    <PageContainer
      title="Analytics"
      description="Core sales, guest, purchasing, consumption, and contribution KPIs"
    >
      <AnalyticsKpiGrid data={data} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RevenueOrderTrendChart
            title="Sales Performance Trend"
            data={tier2.trend}
            granularity={tier2.granularity}
          />
        </div>
        <CategorySalesTable rows={tier2.categories} />
      </div>

      <ItemPerformanceSection data={tier3} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Daily Sales, Purchase &amp; Consumption
          </h2>
          <p className="text-sm text-muted-foreground">
            Daily sales, purchase and consumption summary alongside quantity-based wastage insights.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <DailySalesPurchaseConsumptionSection data={dailyTable} />
          </div>
          <div className="min-w-0">
            <WastageAnalyticsSection data={wastageAnalytics} />
          </div>
        </div>
      </section>

      <Tier5PlSection data={plReport} trendPoints={trendPoints} />
    </PageContainer>
  );
}

