"use client";

import { useState } from "react";
import { CalendarRange, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/dashboard/ui-kit";
import { inr, pct } from "@/lib/format";
import type { DailySalesPurchaseConsumptionData } from "@/lib/analytics/daily-sales-purchase-consumption";
import type {
  MonthAnalysisRow,
  MonthAnalysisTotals,
  MonthlyMajorStoreItemsResult,
} from "@/lib/analytics/daily-summary-month-analysis";

function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export function DailySalesPurchaseConsumptionSection({
  data,
}: {
  data: DailySalesPurchaseConsumptionData;
}) {
  const [infoOpen, setInfoOpen] = useState(false);

  const [monthAnalysisOpen, setMonthAnalysisOpen] = useState(false);
  const [monthRows, setMonthRows] = useState<MonthAnalysisRow[]>([]);
  const [monthTotals, setMonthTotals] = useState<MonthAnalysisTotals | null>(null);
  const [monthLoading, setMonthLoading] = useState(false);
  const [monthError, setMonthError] = useState<string | null>(null);

  const [majorItemsOpen, setMajorItemsOpen] = useState(false);
  const [majorItemsData, setMajorItemsData] = useState<MonthlyMajorStoreItemsResult | null>(null);
  const [majorItemsLoading, setMajorItemsLoading] = useState(false);
  const [majorItemsError, setMajorItemsError] = useState<string | null>(null);

  async function openMonthAnalysis() {
    setMonthAnalysisOpen(true);
    setMonthLoading(true);
    setMonthError(null);
    try {
      const res = await fetch("/api/dashboard/daily-summary/month-analysis", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load month analysis.");
      }
      setMonthRows(Array.isArray(json.months) ? json.months : []);
      setMonthTotals(json.totals ?? null);
    } catch (err) {
      setMonthError(err instanceof Error ? err.message : "Failed to load month analysis.");
    } finally {
      setMonthLoading(false);
    }
  }

  async function openMajorItems(month: string) {
    setMajorItemsOpen(true);
    setMajorItemsLoading(true);
    setMajorItemsError(null);
    setMajorItemsData(null);
    try {
      const res = await fetch(
        `/api/dashboard/daily-summary/month-analysis?month=${encodeURIComponent(month)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load major items.");
      }
      setMajorItemsData(json as MonthlyMajorStoreItemsResult);
    } catch (err) {
      setMajorItemsError(err instanceof Error ? err.message : "Failed to load major items.");
    } finally {
      setMajorItemsLoading(false);
    }
  }

  const periodLabel =
    data.rows.length > 0
      ? `${formatShortDate(data.rows[0].date)} – ${formatShortDate(data.rows[data.rows.length - 1].date)}`
      : "Selected period";

  return (
    <div className="w-full h-full">
      <Card className="flex h-full flex-col gap-0">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Daily Summary</CardTitle>
              <CardDescription className="mt-1">
                Daily sales with recorded purchases and consumption entries; missing entries are shown as —.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openMonthAnalysis}
              className="cursor-pointer gap-1.5"
            >
              <CalendarRange className="h-3.5 w-3.5" />
              <span>Month Analysis</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-3">
          <div
            className="min-h-0 flex-1 overflow-auto rounded-md border border-border/70 [&_[data-slot=table-container]]:overflow-visible"
            style={{ maxHeight: "552px" }}
          >
            <Table className="[&_th:not(:first-child)]:border-l [&_th:not(:first-child)]:border-border/70 [&_td:not(:first-child)]:border-l [&_td:not(:first-child)]:border-border/60 [&_tbody_tr]:border-b [&_tbody_tr]:border-border/60 [&_tfoot]:border-t-2 [&_tfoot]:border-border">
              <TableHeader className="sticky top-0 z-10 bg-card [&_th]:bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                <TableRow className="border-b-0">
                  <TableHead rowSpan={2} className="align-middle whitespace-nowrap border-b border-border">
                    Date
                  </TableHead>
                  <TableHead rowSpan={2} className="text-right align-middle whitespace-nowrap border-b border-border">
                    Total Sales
                  </TableHead>
                  <TableHead rowSpan={2} className="text-right align-middle whitespace-nowrap border-b border-border">
                    Total Purchases
                  </TableHead>
                  <TableHead colSpan={2} className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]">
                    <span className="inline-flex items-center justify-center gap-1">
                      <span>Total Consumption</span>
                      <button
                        type="button"
                        onClick={() => setInfoOpen(true)}
                        aria-label="How Total Consumption is calculated"
                        title="How Total Consumption is calculated"
                        className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </TableHead>
                  <TableHead colSpan={2} className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]">
                    Cancelled Consumption
                  </TableHead>
                  <TableHead colSpan={2} className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]">
                    Cons. %
                  </TableHead>
                </TableRow>
                <TableRow>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                    Store
                  </TableHead>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Gas/Fuel
                  </TableHead>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                    Store
                  </TableHead>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Gas/Fuel
                  </TableHead>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                    Store %
                  </TableHead>
                  <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Gas %
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {data.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="p-6">
                      <EmptyState title="No dates in selected range." message="" />
                    </TableCell>
                  </TableRow>
                ) : (
                  data.rows.map((row) => (
                    <TableRow key={row.date} className="transition-colors hover:bg-[#f6fbff]">
                      <TableCell className="font-normal whitespace-nowrap">
                        {formatShortDate(row.date)}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.totalSales !== null ? inr(row.totalSales) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.totalPurchases !== null ? inr(row.totalPurchases) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.storeConsumption !== null ? inr(row.storeConsumption) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.gasConsumption !== null ? inr(row.gasConsumption) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.cancelledStoreConsumption > 0 ? inr(row.cancelledStoreConsumption) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.cancelledGasConsumption > 0 ? inr(row.cancelledGasConsumption) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.storePct !== null ? pct(row.storePct) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                        {row.gasPct !== null ? pct(row.gasPct) : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>

              {data.rows.length > 0 && (
                <tfoot className="sticky bottom-0 z-10 bg-card font-semibold shadow-[0_-1px_0_0_hsl(var(--border))]">
                  <TableRow>
                    <TableCell className="font-semibold">TOTAL</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {inr(data.totals.totalSales)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.totalPurchases !== null ? inr(data.totals.totalPurchases) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.storeConsumption !== null ? inr(data.totals.storeConsumption) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.gasConsumption !== null ? inr(data.totals.gasConsumption) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.cancelledStoreConsumption > 0
                        ? inr(data.totals.cancelledStoreConsumption)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.cancelledGasConsumption > 0
                        ? inr(data.totals.cancelledGasConsumption)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.storePct !== null ? pct(data.totals.storePct) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {data.totals.gasPct !== null ? pct(data.totals.gasPct) : "—"}
                    </TableCell>
                  </TableRow>
                </tfoot>
              )}
            </Table>
          </div>
        </CardContent>
      </Card>

      <DetailDrawer
        open={infoOpen}
        onOpenChange={setInfoOpen}
        title="How Total Consumption Is Calculated"
        description={`Reporting period: ${periodLabel}`}
      >
        <div className="space-y-4 text-sm">
          <div className="space-y-1">
            <h4 className="font-semibold text-foreground">What is Store Consumption?</h4>
            <p className="text-muted-foreground">
              The value of restaurant items and materials consumed, excluding Gas and Fuel. It includes applicable daily consumption entries.
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-foreground">What is Gas/Fuel Consumption?</h4>
            <p className="text-muted-foreground">
              The value of Gas Cylinder 35 Kg, Gas Cylinder 19 Kg, and Fuel recorded in Petpooja Consumption Invoices.
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-foreground">How do we calculate Total Consumption?</h4>
            <p className="text-muted-foreground">
              We separate consumption into Store and Gas/Fuel. Adding both gives the total consumption for the selected reporting period.
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-foreground">How are cancelled invoices handled?</h4>
            <p className="text-muted-foreground">
              Cancelled invoice values are not included in active consumption. They are shown separately under Cancelled Consumption so the restaurant can still track them.
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-foreground">How are percentages calculated?</h4>
            <p className="text-muted-foreground">
              Store % = Active Store Consumption / Total Sales × 100. Gas % = Active Gas/Fuel Consumption / Total Sales × 100. Cancelled values are excluded from both percentages.
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3.5">
            <h4 className="font-semibold text-foreground">Calculation Summary</h4>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Active Store Consumption</span>
              <span className="font-medium tabular-nums">
                {data.totals.storeConsumption !== null ? inr(data.totals.storeConsumption) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Active Gas/Fuel Consumption</span>
              <span className="font-medium tabular-nums">
                {data.totals.gasConsumption !== null ? inr(data.totals.gasConsumption) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
              <span className="font-medium text-foreground">Total Active Consumption</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {data.totals.totalConsumption !== null ? inr(data.totals.totalConsumption) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-muted-foreground">Cancelled Store Consumption</span>
              <span className="font-medium tabular-nums">
                {inr(data.totals.cancelledStoreConsumption)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Cancelled Gas/Fuel Consumption</span>
              <span className="font-medium tabular-nums">
                {inr(data.totals.cancelledGasConsumption)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
              <span className="font-medium text-foreground">Total Cancelled Consumption</span>
              <span className="font-semibold tabular-nums">
                {inr(data.totals.cancelledConsumption)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
              <span className="text-muted-foreground">Store Percentage</span>
              <span className="font-medium tabular-nums">
                {data.totals.storePct !== null ? pct(data.totals.storePct) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Gas Percentage</span>
              <span className="font-medium tabular-nums">
                {data.totals.gasPct !== null ? pct(data.totals.gasPct) : "—"}
              </span>
            </div>
          </div>
        </div>
      </DetailDrawer>

      <Dialog open={monthAnalysisOpen} onOpenChange={setMonthAnalysisOpen}>
        <DialogContent className="flex h-[88vh] w-[90vw] max-w-[90vw] sm:max-w-[90vw] flex-col overflow-hidden p-5">
          <DialogHeader className="shrink-0">
            <DialogTitle>Month Analysis</DialogTitle>
            <DialogDescription>
              All available historical months (independent of dashboard date filter). Click Store Consumption to view major items.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto">
            {monthLoading ? (
              <p className="text-sm text-muted-foreground">Loading monthly consumption…</p>
            ) : monthError ? (
              <p className="text-sm text-destructive">{monthError}</p>
            ) : monthRows.length === 0 ? (
              <EmptyState title="No historical consumption months found." message="" />
            ) : (
              <div className="overflow-auto rounded-md border border-border/70">
                <Table className="[&_th:not(:first-child)]:border-l [&_th:not(:first-child)]:border-border/70 [&_td:not(:first-child)]:border-l [&_td:not(:first-child)]:border-border/60 [&_tbody_tr]:border-b [&_tbody_tr]:border-border/60 [&_tfoot]:border-t-2 [&_tfoot]:border-border">
                  <TableHeader className="sticky top-0 z-10 bg-card [&_th]:bg-card shadow-[0_1px_0_0_var(--border)]">
                    <TableRow className="border-b-0">
                      <TableHead rowSpan={2} className="align-middle whitespace-nowrap border-b border-border">
                        Month
                      </TableHead>
                      <TableHead rowSpan={2} className="text-right align-middle whitespace-nowrap border-b border-border">
                        Total Sales
                      </TableHead>
                      <TableHead rowSpan={2} className="text-right align-middle whitespace-nowrap border-b border-border">
                        Total Purchases
                      </TableHead>
                      <TableHead
                        colSpan={2}
                        className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]"
                      >
                        Total Consumption
                      </TableHead>
                      <TableHead
                        colSpan={2}
                        className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]"
                      >
                        Cancelled Consumption
                      </TableHead>
                      <TableHead
                        colSpan={2}
                        className="h-7 py-1 text-center whitespace-nowrap border-l border-border/70 shadow-[inset_0_-1px_0_0_var(--border)]"
                      >
                        Cons. %
                      </TableHead>
                    </TableRow>
                    <TableRow>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                        Store
                      </TableHead>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                        Gas/Fuel
                      </TableHead>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                        Store
                      </TableHead>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                        Gas/Fuel
                      </TableHead>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap border-l border-border/70">
                        Store %
                      </TableHead>
                      <TableHead className="h-7 py-1 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">
                        Gas %
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthRows.map((m) => (
                      <TableRow key={m.month}>
                        <TableCell className="font-medium whitespace-nowrap">{m.monthLabel}</TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {inr(m.totalSales)}
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {inr(m.totalPurchases)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap tabular-nums">
                          <button
                            type="button"
                            onClick={() => openMajorItems(m.month)}
                            className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {inr(m.storeConsumption)}
                          </button>
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {inr(m.gasConsumption)}
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {m.cancelledStoreConsumption > 0 ? inr(m.cancelledStoreConsumption) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {m.cancelledGasConsumption > 0 ? inr(m.cancelledGasConsumption) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {m.storePct !== null ? pct(m.storePct) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-normal whitespace-nowrap tabular-nums">
                          {m.gasPct !== null ? pct(m.gasPct) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  {monthTotals ? (
                    <tfoot className="sticky bottom-0 z-10 border-t-2 border-border bg-card shadow-[0_-1px_0_0_var(--border)]">
                      <TableRow className="hover:bg-transparent">
                        <TableCell className="font-semibold whitespace-nowrap">TOTAL</TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {inr(monthTotals.totalSales)}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {inr(monthTotals.totalPurchases)}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {inr(monthTotals.storeConsumption)}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {inr(monthTotals.gasConsumption)}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {monthTotals.cancelledStoreConsumption > 0
                            ? inr(monthTotals.cancelledStoreConsumption)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {monthTotals.cancelledGasConsumption > 0
                            ? inr(monthTotals.cancelledGasConsumption)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {monthTotals.storePct !== null ? pct(monthTotals.storePct) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {monthTotals.gasPct !== null ? pct(monthTotals.gasPct) : "—"}
                        </TableCell>
                      </TableRow>
                    </tfoot>
                  ) : null}
                </Table>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={majorItemsOpen} onOpenChange={setMajorItemsOpen}>
        <DialogContent className="flex h-[88vh] w-[95vw] max-w-[95vw] sm:max-w-[95vw] flex-col overflow-hidden p-5">
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {majorItemsData
                ? `Major Items Consumed — ${majorItemsData.monthLabel}`
                : "Major Items Consumed"}
            </DialogTitle>
            <DialogDescription>
              {majorItemsData
                ? `Full calendar month (${majorItemsData.startDate} to ${majorItemsData.endDate}), excluding Gas/Fuel and cancelled invoices.`
                : "Loading full-month Store consumption breakdown…"}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto">
            {majorItemsLoading ? (
              <p className="text-sm text-muted-foreground">Loading major items…</p>
            ) : majorItemsError ? (
              <p className="text-sm text-destructive">{majorItemsError}</p>
            ) : !majorItemsData || majorItemsData.items.length === 0 ? (
              <EmptyState title="No Store consumption items found for this month." message="" />
            ) : (
              <div className="flex h-full flex-col gap-4">
                <div className="grid shrink-0 grid-cols-1 gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-muted-foreground">Total Store Consumption</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                      {inr(majorItemsData.totalStoreConsumption)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Top {majorItemsData.items.length} Items Value
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                      {inr(majorItemsData.achievedAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Achieved Coverage</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                      {pct(majorItemsData.coveragePct)}
                    </p>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border/70">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-card [&_th]:bg-card">
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead className="sticky left-0 z-20 bg-card">Item Name</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">% of Store</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {majorItemsData.items.map((item, idx) => (
                        <TableRow key={item.itemId}>
                          <TableCell className="text-muted-foreground tabular-nums">{idx + 1}</TableCell>
                          <TableCell className="sticky left-0 z-10 bg-card font-normal">
                            {item.itemName}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {item.totalQty.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                            {item.unit ? ` ${item.unit}` : ""}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {inr(item.totalAmount)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {pct(item.sharePct)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
