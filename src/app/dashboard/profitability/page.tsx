import { Suspense } from "react";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache } from "@/lib/cache/analytics-cache";
import { scheduleHeavyAnalytics } from "@/lib/analytics/query-scheduler";
import { AnalyticsSectionBoundary } from "@/components/dashboard/analytics-section-boundary";
import type { SalesScope } from "@/lib/data/sales";
import { ArrowDownCircle, ArrowUpCircle, ChefHat, IndianRupee, Percent, Scale } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { MetricCard } from "@/components/dashboard/ui-kit";
import {
  ProfitabilityMatrixChart,
  type ProfitabilityClassification,
  type ProfitabilityMatrixPoint,
} from "@/components/dashboard/profitability-matrix-chart";
import { ProfitabilityClassificationTable } from "@/components/dashboard/profitability-classification-table";
import { ProductProfitabilityTable, type ProductProfitabilityRow } from "@/components/dashboard/product-profitability-table";
import { inr, num, pct } from "@/lib/format";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getCategoriesFromDatabase } from "@/lib/data/categories";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  getProductProfitability,
  getUnmappedSalesSummary,
  getHighestSellingProducts,
  getPriceRevisionCandidates,
  getHighProfitProducts,
  getHighSalesLowMarginProducts,
  getLossMakingProducts,
  getLowSalesLowMarginProducts,
  getGrossFoodMargin,
  comparePeriodValues,
  type DateRange,
  type ProductProfitability,
} from "@/lib/analytics";

/**
 * All server-side data for the Profitability page, for a single
 * concrete range. Every field comes from the existing
 * `src/lib/analytics/profitability.ts` — nothing is computed from raw
 * JSON here.
 */
async function getProfitabilityPageData(range: DateRange, scope: SalesScope, menuType?: string) {
  const cacheKey = `${buildAnalyticsCacheKey({
    domain: "analytics",
    organizationId: scope.organizationId ?? "default",
    outletId: scope.outletId,
    from: range.from,
    to: range.to,
  })}:profitability:${menuType ?? "all"}`;

  const [productProfitability, categories, unmappedSummary] = await getOrSetAnalyticsCache(cacheKey, () =>
    scheduleHeavyAnalytics(() =>
      Promise.all([
        getProductProfitability(range, scope, menuType),
        getCategoriesFromDatabase(scope),
        getUnmappedSalesSummary(range, scope),
      ])
    )
  );

  const revenue = productProfitability.reduce((sum, p) => sum + p.revenue, 0);
  const costedItems = productProfitability.filter((p) => p.isCostKnown);
  const costedRevenue = costedItems.reduce((sum, p) => sum + p.revenue, 0);
  const knownFoodCost = costedItems.reduce((sum, p) => sum + (p.foodCost ?? 0), 0);
  const knownGrossMargin = costedRevenue - knownFoodCost;
  const anyUncosted = productProfitability.some((p) => p.foodCost === null);
  const missingCostCount = productProfitability.filter((p) => !p.isCostKnown).length;
  const foodCost = anyUncosted ? null : knownFoodCost;
  const grossMargin = getGrossFoodMargin(revenue, foodCost);

  return {
    productProfitability,
    categories,
    unmappedSummary,
    missingCostCount,
    costedRevenue,
    knownFoodCost,
    knownGrossMargin,
    revenue,
    foodCost,
    grossMargin,
  };
}

/**
 * Classifies a product against the existing, unmodified classification
 * functions (no new thresholds) — used to color the Profitability
 * Matrix and to label the full Product Profitability table. Precedence
 * (a product can satisfy more than one filter, e.g. loss-making AND
 * high-sales/low-margin, since margin < 0 also satisfies "<= 25%"):
 * Loss-Making > High Sales/Low Margin > Low Sales/Low Margin > Other.
 */
function classifyProducts(productProfitability: ProductProfitability[]) {
  const lossMaking = getLossMakingProducts(productProfitability);
  const highSalesLowMargin = getHighSalesLowMarginProducts(productProfitability);
  const lowSalesLowMargin = getLowSalesLowMarginProducts(productProfitability);

  const lossMakingIds = new Set(lossMaking.map((p) => p.productId));
  const highSalesLowMarginIds = new Set(highSalesLowMargin.map((p) => p.productId));
  const lowSalesLowMarginIds = new Set(lowSalesLowMargin.map((p) => p.productId));

  const classificationById = new Map<string, ProfitabilityClassification>();
  for (const product of productProfitability) {
    if (lossMakingIds.has(product.productId)) {
      classificationById.set(product.productId, "Loss-Making");
    } else if (highSalesLowMarginIds.has(product.productId)) {
      classificationById.set(product.productId, "High Sales / Low Margin");
    } else if (lowSalesLowMarginIds.has(product.productId)) {
      classificationById.set(product.productId, "Low Sales / Low Margin");
    } else {
      classificationById.set(product.productId, "Other");
    }
  }

  return { lossMaking, highSalesLowMargin, lowSalesLowMargin, classificationById };
}

export default async function ProfitabilityPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const resolvedRange = parseGlobalRangeParams(params);
  const scope = await getDashboardSalesScope();
  const menuType = typeof params.menuType === "string" ? params.menuType : "ALL";

  return (
    <PageContainer title="Profitability" description="Product margins based on product-level food cost">
      <AnalyticsSectionBoundary sectionName="Product Profitability">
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
          <ProfitabilityContent resolvedRange={resolvedRange} scope={scope} menuType={menuType} />
        </Suspense>
      </AnalyticsSectionBoundary>
    </PageContainer>
  );
}

async function ProfitabilityContent({
  resolvedRange,
  scope,
  menuType,
}: {
  resolvedRange: ReturnType<typeof parseGlobalRangeParams>;
  scope: SalesScope;
  menuType: string;
}) {
  const { range, comparison, previousRange } = resolvedRange;

  const [current, previous] = await Promise.all([
    getProfitabilityPageData(range, scope, menuType),
    comparison === "previous" && previousRange ? getProfitabilityPageData(previousRange, scope, menuType) : Promise.resolve(null),
  ]);

  const highestSelling = getHighestSellingProducts(current.productProfitability, 10);
  const priceRevisionCandidates = getPriceRevisionCandidates(current.productProfitability, 10);
  const missingCostItems = current.productProfitability.filter((p) => !p.isCostKnown).slice(0, 15);
  const channels = ["ALL", "NORMAL", "DELIVERY", "TAKEAWAY", "DAY_SPECIAL"] as const;

  const deltas = previous
    ? {
        revenue: comparePeriodValues(current.revenue, previous.revenue),
        foodCost: comparePeriodValues(current.foodCost, previous.foodCost),
        grossMargin: comparePeriodValues(current.grossMargin, previous.grossMargin),
      }
    : null;
  const comparisonLabel = deltas ? "vs previous period" : undefined;

  const marginPercentage =
    current.grossMargin !== null && current.revenue > 0
      ? (current.grossMargin / current.revenue) * 100
      : null;

  const { lossMaking, highSalesLowMargin, lowSalesLowMargin, classificationById } = classifyProducts(
    current.productProfitability
  );
  const mostProfitable = getHighProfitProducts(current.productProfitability, 6);

  const categoryNameById = new Map(current.categories.map((c) => [c.category_id, c.name]));
  const matrixData: ProfitabilityMatrixPoint[] = current.productProfitability.map((product) => ({
    product,
    classification: classificationById.get(product.productId) ?? "Other",
  }));
  const tableRows: ProductProfitabilityRow[] = current.productProfitability.map((product) => ({
    product,
    categoryName: categoryNameById.get(product.categoryId) ?? product.categoryId,
    classification: classificationById.get(product.productId) ?? "Other",
  }));

  return (
    <>
      {/* Channel Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {channels.map((channel) => {
          const isActive = (menuType ?? "ALL") === channel;
          const href =
            channel === "ALL"
              ? "/dashboard/profitability"
              : `/dashboard/profitability?menuType=${channel}`;
          return (
            <Link
              key={channel}
              href={href}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {channel === "ALL" ? "All Channels" : channel.replace("_", " ")}
            </Link>
          );
        })}
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <MetricCard
          label="Revenue"
          value={inr(current.revenue)}
          delta={deltas?.revenue.percentageChange ?? undefined}
          comparisonLabel={comparisonLabel}
          icon={IndianRupee}
          highlight
        />
        <MetricCard
          label="Food Cost"
          value={inr(current.foodCost)}
          delta={deltas?.foodCost.percentageChange ?? undefined}
          deltaInvert
          comparisonLabel={comparisonLabel}
          icon={ChefHat}
          tone="warning"
        />
        <MetricCard
          label="Gross Food Margin"
          value={inr(current.grossMargin)}
          delta={deltas?.grossMargin.percentageChange ?? undefined}
          comparisonLabel={comparisonLabel}
          icon={Scale}
          tone="positive"
        />
        <MetricCard label="Margin %" value={pct(marginPercentage)} icon={Percent} tone="accent" />
        <MetricCard
          label="Loss-Making Products"
          value={num(lossMaking.length)}
          sub="Negative gross food margin"
          icon={ArrowDownCircle}
          tone="negative"
        />
        <MetricCard
          label="High Sales / Low Margin"
          value={num(highSalesLowMargin.length)}
          sub="Existing classification"
          icon={ArrowUpCircle}
          tone="warning"
        />
      </div>

      <ProfitabilityMatrixChart data={matrixData} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ProfitabilityClassificationTable
          title="Most Profitable Products"
          description="Highest gross food margin."
          rows={mostProfitable}
          emptyMessage="No products sold in the selected period."
        />
        <ProfitabilityClassificationTable
          title="High Sales / Low Margin"
          description="Strong volume, weak margin (existing classification)."
          rows={highSalesLowMargin}
          emptyMessage="No products match this classification for the selected period."
        />
        <ProfitabilityClassificationTable
          title="Loss-Making Products"
          description="Negative gross food margin."
          rows={lossMaking}
          emptyMessage="No loss-making products for the selected period."
        />
        <ProfitabilityClassificationTable
          title="Low Sales / Low Margin"
          description="Low volume and weak margin (existing classification)."
          rows={lowSalesLowMargin}
          emptyMessage="No products match this classification for the selected period."
        />
      </div>

      <ProductProfitabilityTable rows={tableRows} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ProfitabilityClassificationTable
          title="Highest-Selling Products"
          description="Top 10 dishes by quantity sold in the selected period."
          rows={highestSelling}
          emptyMessage="No products sold in the selected period."
        />
        <ProfitabilityClassificationTable
          title="Potential Price-Revision Candidates (Suggestions)"
          description="Costed dishes with high volume (>= 5 qty) and gross margin below 30%. Review before changing menu prices."
          rows={priceRevisionCandidates}
          emptyMessage="No costed items currently meet the price-revision suggestion criteria."
        />
      </div>

      {(current.unmappedSummary.unmappedItemCount > 0 || current.missingCostCount > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Coverage &amp; Data Completeness</CardTitle>
            <CardDescription>
              Costed Revenue: {inr(current.costedRevenue)} · Known Gross Profit (costed items only): {inr(current.knownGrossMargin)}.
              Items without mappings or effective-dated costs are excluded from complete totals.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-3">
              <Badge variant="secondary">
                Unmapped Order Lines: {num(current.unmappedSummary.unmappedItemCount)} ({num(current.unmappedSummary.unmappedQuantity)} qty · {inr(current.unmappedSummary.unmappedRevenue)})
              </Badge>
              <Badge variant={current.missingCostCount > 0 ? "destructive" : "secondary"}>
                Dishes Missing Cost in Period: {num(current.missingCostCount)}
              </Badge>
            </div>
            {missingCostItems.length > 0 && (
              <div className="text-xs text-muted-foreground">
                Missing cost examples: {missingCostItems.map((m) => m.name).join(", ")}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
