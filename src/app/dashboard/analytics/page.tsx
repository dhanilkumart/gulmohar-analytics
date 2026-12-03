import { PageContainer } from "@/components/layout/page-container";
import { AnalyticsKpiGrid } from "@/components/dashboard/analytics-kpi-grid";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getAnalyticsKpiDashboardData } from "@/lib/analytics/analytics-kpis";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const { range } = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();
  const data = await getAnalyticsKpiDashboardData(range, scope);

  return (
    <PageContainer
      title="Analytics"
      description="Core sales, guest, purchasing, consumption, and contribution KPIs"
    >
      <AnalyticsKpiGrid data={data} />
    </PageContainer>
  );
}

