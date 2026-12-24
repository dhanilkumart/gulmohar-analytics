import { Suspense } from "react";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache } from "@/lib/cache/analytics-cache";
import { scheduleHeavyAnalytics } from "@/lib/analytics/query-scheduler";
import { AnalyticsSectionBoundary } from "@/components/dashboard/analytics-section-boundary";
import type { SalesScope } from "@/lib/data/sales";
import { BadgePercent, ReceiptText } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { DeltaBadge, MetricCard } from "@/components/dashboard/ui-kit";
import { KpiMiniChart } from "@/components/dashboard/kpi-mini-chart";
import { RevenueOrderTrendChart, type SalesPerformancePoint } from "@/components/dashboard/revenue-order-trend-chart";
import { HourlySalesChart } from "@/components/dashboard/hourly-sales-chart";
import { OrderTypeChart } from "@/components/dashboard/order-type-chart";
import { TopSellingItemsChart } from "@/components/dashboard/top-selling-items-chart";
import { OrderHealthSection } from "@/components/dashboard/order-health-section";
import { CategoryPerformanceChart, type CategoryPerformancePoint } from "@/components/dashboard/category-performance-chart";
import { ProductPerformanceTable, type ProductSalesRow } from "@/components/dashboard/product-performance-table";
import { UnmappedMenuItemsSection } from "@/components/dashboard/unmapped-menu-items-section";
import { getUnmappedSalesItems } from "@/lib/analytics/unmapped-sales";
import { inr, num } from "@/lib/format";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getCategoriesFromDatabase } from "@/lib/data/categories";
import {
  getSalesInRange,
  getSaleItemsInRange,
  getSalesSummary,
  getOrderHealth,
  getSalesTrend,
  getOrdersTrend,
  getHourlySales,
  getSalesByOrderType,
  getSalesByPaymentMethod,
  getItemSalesRanking,
  getProductProfitability,
  getDailySalesKpiTrends,
  comparePeriodValues,
  resolveTrendGranularity,
  type DateRange,
  type SalesSummary,
} from "@/lib/analytics";

/**
 * All server-side data for the Sales Analytics page, for a single
 * concrete range. Every field comes from an existing analytics function
 * — see the data-contract mapping in the integration report.
 */
function getCachedOrderHealth(range: DateRange, scope: SalesScope) {
  const cacheKey = `${buildAnalyticsCacheKey({
    domain: "sales",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
  })}:order-health`;
  return getOrSetAnalyticsCache(cacheKey, () => getOrderHealth(range, scope));
}

async function getSalesPageData(range: DateRange, scope: SalesScope) {
  const cacheKey = buildAnalyticsCacheKey({
    domain: "sales",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
  });
  return getOrSetAnalyticsCache(cacheKey, () =>
    scheduleHeavyAnalytics(async () => {
      // Fetch shared sales and sale-items datasets once per cold cache load
      const [salesInRange, saleItemsInRange] = await Promise.all([
        getSalesInRange(range, scope),
        getSaleItemsInRange(range, scope),
      ]);

      // In-memory aggregations over shared datasets (zero extra DB queries)
      const [
        salesSummary,
        salesTrend,
        ordersTrend,
        hourlySales,
        byOrderType,
        byPaymentMethod,
        itemRankings,
        itemRankingsByMode,
      ] = await Promise.all([
        getSalesSummary(range, scope, { sales: salesInRange, saleItems: saleItemsInRange }),
        getSalesTrend(range, undefined, scope, salesInRange),
        getOrdersTrend(range, undefined, scope, salesInRange),
        getHourlySales(range, scope, salesInRange),
        getSalesByOrderType(range, scope, salesInRange),
        getSalesByPaymentMethod(range, scope, salesInRange),
        getItemSalesRanking(range, scope, saleItemsInRange),
        Promise.all([
          getItemSalesRanking(range, scope, saleItemsInRange, { sales: salesInRange, orderType: "Dine-in" }),
          getItemSalesRanking(range, scope, saleItemsInRange, { sales: salesInRange, orderType: "Takeaway" }),
          getItemSalesRanking(range, scope, saleItemsInRange, { sales: salesInRange, orderType: "Delivery" }),
        ]).then(([dineIn, takeaway, delivery]) => ({ dineIn, takeaway, delivery })),
      ]);

      // Remaining independent DB queries in a single bounded batch
      const [orderHealth, productProfitability, categories, kpiTrends] =
        await Promise.all([
          getCachedOrderHealth(range, scope),
          getProductProfitability(range, scope, undefined, saleItemsInRange),
          getCategoriesFromDatabase(scope),
          getDailySalesKpiTrends(range, scope),
        ]);

      return {
        salesSummary,
        orderHealth,
        salesTrend,
        ordersTrend,
        hourlySales,
        byOrderType,
        byPaymentMethod,
        productProfitability,
        categories,
        itemRankings,
        itemRankingsByMode,
        kpiTrends,
      };
    })
  );
}

function buildSalesKpiComparisons(
  current: SalesSummary,
  previous: SalesSummary,
  currentTotalOrders?: number,
  previousTotalOrders?: number
) {
  const currentAov = current.orderCount > 0 && current.netSales !== null ? current.netSales / current.orderCount : null;
  const previousAov = previous.orderCount > 0 && previous.netSales !== null ? previous.netSales / previous.orderCount : null;
  return {
    netSales: comparePeriodValues(current.netSales, previous.netSales),
    orderCount: comparePeriodValues(currentTotalOrders ?? current.orderCount, previousTotalOrders ?? previous.orderCount),
    aov: comparePeriodValues(currentAov, previousAov),
    itemQuantitySold: comparePeriodValues(current.itemQuantitySold, previous.itemQuantitySold),
    totalDiscount: comparePeriodValues(current.totalDiscount, previous.totalDiscount),
    totalTax: comparePeriodValues(current.totalTax, previous.totalTax),
  };
}

async function SalesOrderHealthSection({
  range,
  scope,
}: {
  range: DateRange;
  scope: SalesScope;
}) {
  const orderHealth = await getCachedOrderHealth(range, scope);
  return <OrderHealthSection metrics={orderHealth} />;
}

async function SalesUnmappedItemsSection({
  range,
  scope,
}: {
  range: DateRange;
  scope: SalesScope;
}) {
  const unmappedItems = await getUnmappedSalesItems(range, scope);
  return <UnmappedMenuItemsSection items={unmappedItems} />;
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const resolvedRange = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();

  return (
    <PageContainer title="Sales Analytics" description="Understand restaurant revenue and order behaviour">
      <AnalyticsSectionBoundary sectionName="Sales Overview & Trends">
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="surface-card h-28 animate-pulse rounded-2xl border bg-muted/40" />
                ))}
              </div>
              <div className="surface-card h-72 animate-pulse rounded-2xl border bg-muted/40" />
            </div>
          }
        >
          <SalesContent resolvedRange={resolvedRange} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>

      <AnalyticsSectionBoundary sectionName="Order Health">
        <Suspense fallback={<div className="surface-card h-40 animate-pulse rounded-2xl border bg-muted/40" />}>
          <SalesOrderHealthSection range={resolvedRange.range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>

      <AnalyticsSectionBoundary sectionName="Unmapped Menu Items">
        <Suspense fallback={<div className="surface-card h-40 animate-pulse rounded-2xl border bg-muted/40" />}>
          <SalesUnmappedItemsSection range={resolvedRange.range} scope={scope} />
        </Suspense>
      </AnalyticsSectionBoundary>
    </PageContainer>
  );
}

async function SalesContent({
  resolvedRange,
  scope,
}: {
  resolvedRange: ReturnType<typeof parseGlobalRangeParams>;
  scope: SalesScope;
}) {
  const { range, comparison, previousRange } = resolvedRange;

  const [current, previous] = await Promise.all([
    getSalesPageData(range, scope),
    comparison === "previous" && previousRange ? getSalesPageData(previousRange, scope) : Promise.resolve(null),
  ]);

  const deltas = previous
    ? buildSalesKpiComparisons(
        current.salesSummary,
        previous.salesSummary,
        current.orderHealth.totalOrders,
        previous.orderHealth.totalOrders
      )
    : null;
  const comparisonLabel = deltas ? "vs previous period" : undefined;

  const { netSales, orderCount: successfulOrderCount, itemQuantitySold, totalDiscount, totalTax } = current.salesSummary;
  const totalOrdersCount = current.orderHealth.totalOrders;
  const aov = successfulOrderCount > 0 && netSales !== null ? netSales / successfulOrderCount : null;

  // --- Sales/Orders trend: merge getSalesTrend + getOrdersTrend by period (same as Executive Dashboard) ---
  const ordersByPeriod = new Map(current.ordersTrend.map((point) => [point.period, point.orderCount]));
  const trendData: SalesPerformancePoint[] = current.salesTrend.map((point) => ({
    period: point.period,
    netSales: point.netSales,
    orderCount: ordersByPeriod.get(point.period) ?? 0,
  }));

  const comparisonOrdersByPeriod = previous
    ? new Map(previous.ordersTrend.map((point) => [point.period, point.orderCount]))
    : null;
  const comparisonTrendData: SalesPerformancePoint[] | undefined = previous
    ? previous.salesTrend.map((point) => ({
        period: point.period,
        netSales: point.netSales,
        orderCount: comparisonOrdersByPeriod?.get(point.period) ?? 0,
      }))
    : undefined;

  // --- Category Performance: group getProductProfitability by categoryId, join getCategories names ---
  const categoryNameById = new Map(current.categories.map((c) => [c.category_id, c.name]));
  const netSalesByCategory = new Map<string, number>();
  for (const product of current.productProfitability) {
    netSalesByCategory.set(product.categoryId, (netSalesByCategory.get(product.categoryId) ?? 0) + product.revenue);
  }
  const categoryPerformanceData: CategoryPerformancePoint[] = Array.from(netSalesByCategory.entries()).map(
    ([categoryId, netSalesForCategory]) => ({
      categoryId,
      name: categoryNameById.get(categoryId) ?? categoryId,
      netSales: netSalesForCategory,
    })
  );

  // --- Product Performance table: prefer itemRankings (includes unmapped items from POS) ---
  const productRows: ProductSalesRow[] =
    current.itemRankings && current.itemRankings.length > 0
      ? current.itemRankings.map((item) => ({
          productId: item.productId || item.itemName,
          name: item.itemName,
          categoryName: "—",
          quantitySold: item.quantitySold,
          revenue: item.revenue,
        }))
      : current.productProfitability.map((product) => ({
          productId: product.productId,
          name: product.name,
          categoryName: categoryNameById.get(product.categoryId) ?? "—",
          quantitySold: product.quantitySold,
          revenue: product.revenue,
        }));

  // KPI Mini chart series: real daily aggregated data
  const { points: dailyPoints } = current.kpiTrends;
  const salesMiniData = dailyPoints.map((p) => ({ date: p.date, value: p.netSales }));
  const ordersMiniData = dailyPoints.map((p) => ({ date: p.date, value: p.totalOrders }));
  const aovMiniData = dailyPoints.map((p) => ({ date: p.date, value: p.aov }));
  const itemsMiniData = dailyPoints.map((p) => ({ date: p.date, value: p.itemsSold }));

  return (
    <>
      {/* KPI Overview (Concept A: 4 Primary Cards + Compact Financial Summary) */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard
            label="Total Sales"
            value={inr(netSales)}
            delta={deltas?.netSales.percentageChange ?? undefined}
            comparisonLabel={comparisonLabel}
            rightSlot={
              <KpiMiniChart
                data={salesMiniData}
                type="area-line"
                label="Total Sales"
                valueType="currency"
                className="h-10 w-full"
              />
            }
            gradient="deep-green"
          />
          <MetricCard
            label="Total Orders"
            value={num(totalOrdersCount)}
            delta={deltas?.orderCount.percentageChange ?? undefined}
            comparisonLabel={comparisonLabel}
            rightSlot={
              <KpiMiniChart
                data={ordersMiniData}
                type="bar"
                label="Total Orders"
                valueType="orders"
                className="h-10 w-full"
              />
            }
            gradient="royal-violet"
          />
          <MetricCard
            label="Average Order Value"
            value={inr(aov)}
            delta={deltas?.aov.percentageChange ?? undefined}
            comparisonLabel={comparisonLabel}
            rightSlot={
              <KpiMiniChart
                data={aovMiniData}
                type="line"
                label="Average Order Value"
                valueType="currency"
                className="h-10 w-full"
              />
            }
            gradient="ocean-blue"
          />
          <MetricCard
            label="Items Sold"
            value={num(itemQuantitySold)}
            delta={deltas?.itemQuantitySold.percentageChange ?? undefined}
            comparisonLabel={comparisonLabel}
            rightSlot={
              <KpiMiniChart
                data={itemsMiniData}
                type="bar"
                label="Items Sold"
                valueType="items"
                className="h-10 w-full"
              />
            }
            gradient="teal"
          />
        </div>

        {/* Secondary Financial Summary (Discount & Tax) */}
        <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-xl px-4 py-3 border text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
                <BadgePercent className="h-4 w-4" />
              </span>
              <div>
                <span className="text-muted-foreground text-xs font-medium">Discount</span>
                <div className="flex items-center gap-2">
                  <span className="num font-semibold text-foreground">{inr(totalDiscount)}</span>
                  {typeof deltas?.totalDiscount.percentageChange === "number" ? (
                    <DeltaBadge
                      value={deltas.totalDiscount.percentageChange}
                      invert
                      label={comparisonLabel}
                      className="text-[11px]"
                    />
                  ) : null}
                </div>
              </div>
            </div>

            <div className="h-6 w-px bg-border hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                <ReceiptText className="h-4 w-4" />
              </span>
              <div>
                <span className="text-muted-foreground text-xs font-medium">Tax (GST)</span>
                <div className="flex items-center gap-2">
                  <span className="num font-semibold text-foreground">{inr(totalTax)}</span>
                  {typeof deltas?.totalTax.percentageChange === "number" ? (
                    <DeltaBadge
                      value={deltas.totalTax.percentageChange}
                      label={comparisonLabel}
                      className="text-[11px]"
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="text-muted-foreground text-[11px]">
            Financial deductions & taxes included in gross sales
          </div>
        </div>
      </div>

      {/* Sales/Orders trend (Net Sales + Orders toggle, full width with ECharts) */}
      <div className="grid grid-cols-1 gap-4">
        <RevenueOrderTrendChart
          data={trendData}
          comparisonData={comparisonTrendData}
          granularity={resolveTrendGranularity(range)}
          comparisonLabel={comparisonLabel}
        />
      </div>

      {/* Hourly sales + Order type */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <HourlySalesChart data={current.hourlySales} />
        <OrderTypeChart data={current.byOrderType} />
      </div>

      {/* Top-selling items + category performance */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TopSellingItemsChart data={current.itemRankings} dataByMode={current.itemRankingsByMode} />
        <CategoryPerformanceChart data={categoryPerformanceData} />
      </div>

      {/* Product performance table */}
      <ProductPerformanceTable rows={productRows} />
    </>
  );
}
