import { Badge } from "@/components/ui/badge";
import { PlSummaryCards } from "@/components/dashboard/pl-summary-cards";
import { ProfitabilityTrendSection } from "@/components/dashboard/profitability-trend-section";
import type { MonthlyPlReport, ProfitabilityTrendPoint } from "@/lib/analytics/pl";

export function Tier5PlSection({
  data,
  trendPoints,
}: {
  data: MonthlyPlReport;
  trendPoints: ProfitabilityTrendPoint[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Profit &amp; Loss Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Read-only financial summary ({data.periodLabel}). Manage Staff Welfare and Admin Expenses in Operating Expenses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!data.hasConsumptionData && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              No consumption entries in period
            </Badge>
          )}
          {!data.hasExpenseData && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              No manual expense entries in period
            </Badge>
          )}
        </div>
      </div>

      <PlSummaryCards data={data} />

      <ProfitabilityTrendSection points={trendPoints} />
    </section>
  );
}
