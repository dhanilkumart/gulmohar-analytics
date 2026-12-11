import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DailySalesPurchaseConsumptionData } from "@/lib/analytics/daily-sales-purchase-consumption";
import { inr, pct } from "@/lib/format";

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIdx = Number(m) - 1;
  return `${d}-${months[monthIdx] ?? m}-${y.slice(2)}`;
}

export function DailySalesPurchaseConsumptionSection({
  data,
}: {
  data: DailySalesPurchaseConsumptionData;
}) {
  return (
    <div className="w-full h-full">
      <Card className="flex h-full flex-col">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Daily Summary ({data.rows.length} days)</CardTitle>
            {data.hasIncompleteDailyData && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Partial daily entries
              </Badge>
            )}
          </div>
            <CardDescription>
              Daily sales with recorded purchases and consumption entries; missing entries are shown as —.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            {data.rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No dates in selected range.
              </p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                {/* Fixed Header */}
                <table className="w-full table-fixed border-b bg-card text-sm">
                  <colgroup>
                    <col className="w-[20%]" />
                    <col className="w-[22%]" />
                    <col className="w-[22%]" />
                    <col className="w-[22%]" />
                    <col className="w-[14%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b">
                      <th className="h-10 px-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                      <th className="h-10 px-2 text-right text-xs font-medium text-muted-foreground">Total Sales</th>
                      <th className="h-10 px-2 text-right text-xs font-medium text-muted-foreground">Total Purchases</th>
                      <th className="h-10 px-2 text-right text-xs font-medium text-muted-foreground">Total Consumption</th>
                      <th className="h-10 px-2 text-right text-xs font-medium text-muted-foreground">Cons. %</th>
                    </tr>
                  </thead>
                </table>

                {/* Scrollable Body */}
                <div className="max-h-[360px] overflow-y-auto overflow-x-hidden">
                  <table className="w-full table-fixed text-sm">
                    <colgroup>
                      <col className="w-[20%]" />
                      <col className="w-[22%]" />
                      <col className="w-[22%]" />
                      <col className="w-[22%]" />
                      <col className="w-[14%]" />
                    </colgroup>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr
                          key={row.date}
                          className="border-b last:border-b-0 transition-colors hover:bg-[#f6fbff]"
                        >
                          <td className="px-2 py-2 text-xs font-medium tabular-nums">
                            {formatShortDate(row.date)}
                          </td>
                          <td className="px-2 py-2 text-right text-xs tabular-nums">
                            {row.totalSales !== null ? inr(row.totalSales) : "—"}
                          </td>
                          <td className="px-2 py-2 text-right text-xs tabular-nums">
                            {row.totalPurchases !== null ? inr(row.totalPurchases) : "—"}
                          </td>
                          <td className="px-2 py-2 text-right text-xs tabular-nums">
                            {row.totalConsumption !== null ? inr(row.totalConsumption) : "—"}
                          </td>
                          <td className="px-2 py-2 text-right text-xs tabular-nums">
                            {row.consumptionPct !== null ? pct(row.consumptionPct) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Fixed TOTAL Footer */}
                <table className="w-full table-fixed border-t bg-card text-sm font-semibold">
                  <colgroup>
                    <col className="w-[20%]" />
                    <col className="w-[22%]" />
                    <col className="w-[22%]" />
                    <col className="w-[22%]" />
                    <col className="w-[14%]" />
                  </colgroup>
                  <tfoot>
                    <tr>
                      <td className="px-2 py-2.5 text-xs font-bold">TOTAL</td>
                      <td className="px-2 py-2.5 text-right text-xs font-bold tabular-nums">
                        {inr(data.totals.totalSales)}
                      </td>
                      <td className="px-2 py-2.5 text-right text-xs font-bold tabular-nums">
                        {data.totals.totalPurchases !== null ? inr(data.totals.totalPurchases) : "—"}
                      </td>
                      <td className="px-2 py-2.5 text-right text-xs font-bold tabular-nums">
                        {data.totals.totalConsumption !== null ? inr(data.totals.totalConsumption) : "—"}
                      </td>
                      <td className="px-2 py-2.5 text-right text-xs font-bold tabular-nums">
                        {data.totals.consumptionPct !== null ? pct(data.totals.consumptionPct) : "—"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}

