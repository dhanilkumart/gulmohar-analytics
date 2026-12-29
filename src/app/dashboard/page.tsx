import { Suspense } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { AnalyticsKpiGrid } from "@/components/dashboard/analytics-kpi-grid";
import { RevenueOrderTrendChart } from "@/components/dashboard/revenue-order-trend-chart";
import { CategorySalesTable } from "@/components/dashboard/category-sales-table";
import { ItemPerformanceSection } from "@/components/dashboard/item-performance-section";
import { DailySalesPurchaseConsumptionSection } from "@/components/dashboard/daily-sales-purchase-consumption-section";
import { WastageAnalyticsSection } from "@/components/dashboard/wastage-analytics-section";
import { Tier5PlSection } from "@/components/dashboard/tier5-pl-section";
import { AnalyticsSectionBoundary } from "@/components/dashboard/analytics-section-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache } from "@/lib/cache/analytics-cache";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getAnalyticsKpiDashboardData, getTier2SalesAnalysisData } from "@/lib/analytics/analytics-kpis";
import { scheduleHeavyAnalytics } from "@/lib/analytics/query-scheduler";
import { getItemPerformance } from "@/lib/analytics/item-performance";
import { getDailySalesPurchaseConsumption } from "@/lib/analytics/daily-sales-purchase-consumption";
import { getWastageAnalytics } from "@/lib/analytics/wastage-register";
import { getMonthlyPlReport, getProfitabilityTrend } from "@/lib/analytics/pl";
import type { DateRange } from "@/lib/analytics";
import type { SalesScope } from "@/lib/data/sales";

export const dynamic = "force-dynamic";

async function Tier1KpiSection({ range, scope }: { range: DateRange; scope: SalesScope }) {
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
    extra: "tier1",
  });
  const data = await getOrSetAnalyticsCache(key, () =>
    scheduleHeavyAnalytics(() => getAnalyticsKpiDashboardData(range, scope))
  );
  return <AnalyticsKpiGrid data={data} />;
}

async function Tier2SalesSection({ range, scope }: { range: DateRange; scope: SalesScope }) {
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
    extra: "tier2",
  });
  const tier2 = await getOrSetAnalyticsCache(key, () =>
    scheduleHeavyAnalytics(() => getTier2SalesAnalysisData(range, scope))
  );
  return (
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
  );
}

function getLightweightBundle(range: DateRange, scope: SalesScope) {
  const key = buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
    extra: "lightweight",
  });
  return getOrSetAnalyticsCache(key, async () => {
    const [tier3, dailyTable] = await Promise.all([
      getItemPerformance(range, scope),
      getDailySalesPurchaseConsumption(range, scope),
    ]);
    const [wastageAnalytics, plReport, trendPoints] = await Promise.all([
      getWastageAnalytics(range, scope),
      getMonthlyPlReport(range, scope),
      getProfitabilityTrend(6, scope, range.to),
    ]);
    return { tier3, dailyTable, wastageAnalytics, plReport, trendPoints };
  });
}

async function ItemAndDailySection({ range, scope }: { range: DateRange; scope: SalesScope }) {
  const { tier3, dailyTable } = await getLightweightBundle(range, scope);
  return (
    <>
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-10">
          <div className="min-w-0 lg:col-span-7">
            <DailySalesPurchaseConsumptionSection data={dailyTable} />
          </div>
          <div className="min-w-0 lg:col-span-3">
            <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
              <WastageOnlySection range={range} scope={scope} />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

async function WastageOnlySection({ range, scope }: { range: DateRange; scope: SalesScope }) {
  const { wastageAnalytics } = await getLightweightBundle(range, scope);
  return <WastageAnalyticsSection data={wastageAnalytics} />;
}

async function WastagePlTrendSection({ range, scope }: { range: DateRange; scope: SalesScope }) {
  const { plReport, trendPoints } = await getLightweightBundle(range, scope);
  return <Tier5PlSection data={plReport} trendPoints={trendPoints} />;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const { range } = parseGlobalRangeParams(await searchParams);
  const scope = await getDashboardSalesScope();
  const scopeKey = `${scope.organizationId ?? "default"}:${scope.outletId ?? "all"}:${range.from}:${range.to}`;

  return (
    <PageContainer
      title="Analytics"
      description="Core sales, guest, purchasing, consumption, and contribution KPIs"
    >
      <AnalyticsSectionBoundary key={`t1-${scopeKey}`} sectionName="KPI Overview">
        <Suspense
          key={`t1-${scopeKey}`}
          fallback={
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-2xl" />
              ))}
            </div>
          }
        >
          <Tier1KpiSection range={range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>

      <AnalyticsSectionBoundary key={`t2-${scopeKey}`} sectionName="Sales Analysis">
        <Suspense key={`t2-${scopeKey}`} fallback={<Skeleton className="h-80 rounded-2xl" />}>
          <Tier2SalesSection range={range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>

      <AnalyticsSectionBoundary key={`t3-${scopeKey}`} sectionName="Item & Daily Performance">
        <Suspense key={`t3-${scopeKey}`} fallback={<Skeleton className="h-80 rounded-2xl" />}>
          <ItemAndDailySection range={range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>

      <AnalyticsSectionBoundary key={`t5-${scopeKey}`} sectionName="P&L & Profitability Trend">
        <Suspense key={`t5-${scopeKey}`} fallback={<Skeleton className="h-72 rounded-2xl" />}>
          <WastagePlTrendSection range={range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>
    </PageContainer>
  );
}
