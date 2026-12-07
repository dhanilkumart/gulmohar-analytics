import { PageContainer } from "@/components/layout/page-container";
import { AnalyticsKpiGrid } from "@/components/dashboard/analytics-kpi-grid";
import { RevenueOrderTrendChart } from "@/components/dashboard/revenue-order-trend-chart";
import { CategorySalesTable } from "@/components/dashboard/category-sales-table";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getAnalyticsKpiDashboardData, getTier2SalesAnalysisData } from "@/lib/analytics/analytics-kpis";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const { range } = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();
  const [data, tier2] = await Promise.all([
    getAnalyticsKpiDashboardData(range, scope),
    getTier2SalesAnalysisData(range, scope),
  ]);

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
    </PageContainer>
  );
}

