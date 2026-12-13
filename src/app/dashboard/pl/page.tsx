import { PageContainer } from "@/components/layout/page-container";
import { PlSummaryCards } from "@/components/dashboard/pl-summary-cards";
import { MonthlyPlStatement } from "@/components/dashboard/monthly-pl-statement";
import { Badge } from "@/components/ui/badge";
import { getRestaurantContext } from "@/lib/context/restaurant-context";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getMonthlyPlReport } from "@/lib/analytics/pl";

export default async function PlPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const { range } = parseGlobalRangeParams(params);
  const scope = await getRestaurantContext();
  const plReport = await getMonthlyPlReport(range, scope);

  return (
    <PageContainer
      title="Profit & Loss"
      description="View your monthly financial performance and expense breakdown."
    >
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Profit &amp; Loss Overview
          </h2>
          <div className="flex flex-wrap gap-2">
            {!plReport.hasConsumptionData && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                No consumption entries in period
              </Badge>
            )}
            {!plReport.hasExpenseData && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                No manual expense entries in period
              </Badge>
            )}
          </div>
        </div>
        <PlSummaryCards data={plReport} />
      </section>

      <MonthlyPlStatement data={plReport} />
    </PageContainer>
  );
}
