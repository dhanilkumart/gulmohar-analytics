"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { MetricCard } from "@/components/dashboard/ui-kit";
import { KpiMiniChart } from "@/components/dashboard/kpi-mini-chart";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { inr, num } from "@/lib/format";
import type { AnalyticsKpiDashboardData } from "@/lib/analytics/analytics-kpis";

type CompletenessStatus = "Complete" | "Partial" | "Unavailable";

interface KpiBreakdownRow {
  label: string;
  value: string;
}

interface KpiDefinition {
  id: string;
  label: string;
  value: string;
  gradient:
    | "deep-green"
    | "royal-violet"
    | "ocean-blue"
    | "teal"
    | "flame-red"
    | "burnt-orange"
    | "saffron-amber"
    | "rose-pink";
  status: CompletenessStatus;
  statusNote: string;
  formula: string;
  breakdown: KpiBreakdownRow[];
  missingInputs: string[];
  sparkline?: { date: string; value: number }[];
  chartType?: "area-line" | "bar" | "line";
  valueType?: "currency" | "orders";
}

const STATUS_BADGE_VARIANT: Record<CompletenessStatus, "default" | "secondary" | "destructive"> = {
  Complete: "secondary",
  Partial: "default",
  Unavailable: "destructive",
};

export function AnalyticsKpiGrid({ data }: { data: AnalyticsKpiDashboardData }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const paxCoveragePct =
    data.netOrders > 0 ? Math.round((data.paxRecordedOrders / data.netOrders) * 100) : 0;

  const kpis: KpiDefinition[] = [
    {
      id: "total-sales",
      label: "Total Sales",
      value: inr(data.totalSales),
      gradient: "flame-red",
      status: "Complete",
      statusNote: "GST-inclusive · Successful orders",
      formula: "SUM(SalesOrder.totalAmount) where status = 'Success'",
      breakdown: [
        { label: "Successful Orders (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Net Sales (GST-exclusive)", value: inr(data.netSales) },
        { label: "Tax Collected", value: inr(data.totalTax) },
        { label: "Discounts Applied", value: `-${inr(data.totalDiscount)}` },
        { label: "Charges & Round-off", value: inr(data.otherChargesAndRoundOff) },
        { label: "Cancelled Invoice Value (Excluded)", value: inr(data.cancelledInvoiceValue) },
        { label: "Complimentary Value (Excluded)", value: inr(data.complimentaryValue) },
      ],
      missingInputs: [],
      sparkline: data.sparklines.totalSales,
      chartType: "area-line",
      valueType: "currency",
    },
    {
      id: "net-sales",
      label: "Net Sales",
      value: inr(data.netSales),
      gradient: "burnt-orange",
      status: "Complete",
      statusNote: "GST-exclusive · Successful orders",
      formula: "SUM(SalesOrder.coreTotal) where status = 'Success'",
      breakdown: [
        { label: "Net Sales (GST-exclusive)", value: inr(data.netSales) },
        { label: "Total Sales (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Tax Excluded", value: inr(data.totalTax) },
        { label: "Cancelled Invoice Value (Excluded)", value: inr(data.cancelledInvoiceValue) },
        { label: "Complimentary Value (Excluded)", value: inr(data.complimentaryValue) },
      ],
      missingInputs: [],
      sparkline: data.sparklines.netSales,
      chartType: "area-line",
      valueType: "currency",
    },
    {
      id: "net-orders",
      label: "Net Orders",
      value: num(data.netOrders),
      gradient: "saffron-amber",
      status: "Complete",
      statusNote: "Successful orders only",
      formula: "COUNT(SalesOrder) where status = 'Success'",
      breakdown: [
        { label: "Successful Orders", value: num(data.netOrders) },
        { label: "Cancelled Orders (Excluded)", value: num(data.cancelledOrderCount) },
        { label: "Complimentary Orders (Excluded)", value: num(data.complimentaryOrderCount) },
      ],
      missingInputs: [],
      sparkline: data.sparklines.netOrders,
      chartType: "bar",
      valueType: "orders",
    },
    {
      id: "total-pax",
      label: "Total Pax",
      value: data.totalPax !== null ? num(data.totalPax) : "—",
      gradient: "rose-pink",
      status:
        data.totalPax === null
          ? "Unavailable"
          : data.paxRecordedOrders < data.netOrders
            ? "Partial"
            : "Complete",
      statusNote:
        data.totalPax === null
          ? "No guest counts recorded"
          : `${paxCoveragePct}% of orders have pax`,
      formula: "SUM(SalesOrder.noOfPersons) where status = 'Success' and noOfPersons > 0",
      breakdown: [
        { label: "Total Recorded Pax", value: data.totalPax !== null ? num(data.totalPax) : "—" },
        { label: "Orders with Pax Recorded", value: num(data.paxRecordedOrders) },
        { label: "Total Successful Orders", value: num(data.netOrders) },
      ],
      missingInputs:
        data.paxRecordedOrders < data.netOrders
          ? [`${num(data.netOrders - data.paxRecordedOrders)} successful orders have no guest count (noOfPersons) recorded.`]
          : [],
      sparkline: data.sparklines.totalPax,
      chartType: "bar",
      valueType: "orders",
    },
    {
      id: "apc",
      label: "APC",
      value: data.apc !== null ? inr(data.apc) : "—",
      gradient: "deep-green",
      status:
        data.apc === null
          ? "Unavailable"
          : data.paxRecordedOrders < data.netOrders
            ? "Partial"
            : "Complete",
      statusNote:
        data.apc === null
          ? "Requires recorded pax"
          : `Based on ${paxCoveragePct}% pax coverage`,
      formula: "Total Sales (GST-inclusive) / Total Pax",
      breakdown: [
        { label: "Total Sales (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Total Recorded Pax", value: data.totalPax !== null ? num(data.totalPax) : "—" },
        { label: "Average Per Cover (APC)", value: data.apc !== null ? inr(data.apc) : "—" },
      ],
      missingInputs:
        data.totalPax === null
          ? ["Total Pax is unavailable because no guest counts are recorded in this period."]
          : data.paxRecordedOrders < data.netOrders
            ? [`${num(data.netOrders - data.paxRecordedOrders)} orders lack guest counts, so APC reflects partial pax coverage.`]
            : [],
      sparkline: data.sparklines.apc,
      chartType: "line",
      valueType: "currency",
    },
    {
      id: "aov",
      label: "Average Order Value",
      value: data.aov !== null ? inr(data.aov) : "—",
      gradient: "royal-violet",
      status: data.aov !== null ? "Complete" : "Unavailable",
      statusNote: "Total Sales / Net Orders",
      formula: "Total Sales (GST-inclusive) / Net Orders",
      breakdown: [
        { label: "Total Sales (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Net Orders (Successful)", value: num(data.netOrders) },
        { label: "Average Order Value", value: data.aov !== null ? inr(data.aov) : "—" },
      ],
      missingInputs: data.netOrders === 0 ? ["No successful orders recorded in this period."] : [],
      sparkline: data.sparklines.aov,
      chartType: "line",
      valueType: "currency",
    },
    {
      id: "total-purchases",
      label: "Total Purchases",
      value: data.totalPurchases !== null ? inr(data.totalPurchases) : "—",
      gradient: "ocean-blue",
      status: data.totalPurchases !== null ? "Complete" : "Unavailable",
      statusNote:
        data.totalPurchases !== null
          ? `${num(data.purchaseEntryCount)} monthly entries`
          : "No purchase entries",
      formula: "SUM(MonthlyPurchaseEntry.amount) for overlapping months",
      breakdown: [
        { label: "Total Purchases", value: data.totalPurchases !== null ? inr(data.totalPurchases) : "—" },
        { label: "Purchase Entries", value: num(data.purchaseEntryCount) },
      ],
      missingInputs:
        data.totalPurchases === null ? ["No MonthlyPurchaseEntry records found for the selected months."] : [],
    },
    {
      id: "total-consumption",
      label: "Total Consumption",
      value: data.totalConsumption !== null ? inr(data.totalConsumption) : "—",
      gradient: "teal",
      status: data.totalConsumption !== null ? "Complete" : "Unavailable",
      statusNote:
        data.totalConsumption !== null
          ? `${num(data.consumptionEntryCount)} monthly entries`
          : "No consumption entries",
      formula: "SUM(MonthlyConsumptionEntry.amount) for overlapping months",
      breakdown: [
        { label: "Total Consumption", value: data.totalConsumption !== null ? inr(data.totalConsumption) : "—" },
        { label: "Consumption Entries", value: num(data.consumptionEntryCount) },
      ],
      missingInputs:
        data.totalConsumption === null
          ? ["No MonthlyConsumptionEntry records found for the selected months."]
          : [],
    },
    {
      id: "estimated-contribution",
      label: "Estimated Contribution",
      value: data.contribution.contribution !== null ? inr(data.contribution.contribution) : "—",
      gradient: "burnt-orange",
      status: data.contribution.isComplete ? "Complete" : "Unavailable",
      statusNote: data.contribution.isComplete
        ? "All cost inputs complete"
        : `Missing: ${data.contribution.incompleteComponents.join(", ")}`,
      formula: "Net Sales - Food Cost - Wastage Cost - Breakage Cost - Operating Expenses",
      breakdown: [
        { label: "Net Sales (GST-exclusive)", value: inr(data.contribution.netSales) },
        { label: "Food Cost (Effective-dated)", value: inr(data.contribution.foodCost) },
        { label: "Wastage Cost", value: inr(data.contribution.wastageCost) },
        { label: "Breakage Cost", value: inr(data.contribution.breakageCost) },
        { label: "Operating Expenses", value: inr(data.contribution.operatingCosts) },
        { label: "Estimated Contribution", value: inr(data.contribution.contribution) },
      ],
      missingInputs: data.contribution.incompleteComponents.map(
        (c) => `${c} data is incomplete or unavailable for this period.`
      ),
    },
    {
      id: "cancelled-invoice-value",
      label: "Cancelled Invoice Value",
      value: inr(data.cancelledInvoiceValue),
      gradient: "saffron-amber",
      status: "Complete",
      statusNote: `${num(data.cancelledOrderCount)} cancelled · Excluded from sales`,
      formula: "SUM(SalesOrder.totalAmount) where status = 'Cancelled'",
      breakdown: [
        { label: "Cancelled Invoice Value", value: inr(data.cancelledInvoiceValue) },
        { label: "Cancelled Order Count", value: num(data.cancelledOrderCount) },
        { label: "Complimentary Value (Separate)", value: inr(data.complimentaryValue) },
        { label: "Complimentary Order Count", value: num(data.complimentaryOrderCount) },
      ],
      missingInputs: [],
      sparkline: data.sparklines.cancelled,
      chartType: "bar",
      valueType: "currency",
    },
  ];

  const selectedKpi = kpis.find((k) => k.id === selectedId) ?? null;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => (
          <div key={kpi.id} className="flex flex-col gap-1.5">
            <MetricCard
              label={kpi.label}
              value={kpi.value}
              gradient={kpi.gradient}
              rightSlot={
                kpi.sparkline && kpi.sparkline.length > 0 ? (
                  <KpiMiniChart
                    data={kpi.sparkline}
                    type={kpi.chartType ?? "area-line"}
                    label={kpi.label}
                    valueType={kpi.valueType ?? "currency"}
                    className="h-10 w-full"
                  />
                ) : undefined
              }
            />
            <div className="flex items-center justify-between gap-2 px-1 text-xs">
              {kpi.status !== "Complete" ? (
                <div className="flex min-w-0 items-center gap-1.5" title={kpi.statusNote}>
                  <Badge variant={STATUS_BADGE_VARIANT[kpi.status]} className="shrink-0 px-1.5 py-0 text-[10px]">
                    {kpi.status}
                  </Badge>
                  <span className="text-muted-foreground truncate">{kpi.statusNote}</span>
                </div>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setSelectedId(kpi.id)}
                className="text-primary hover:underline inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-medium"
              >
                View details
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Sheet open={selectedKpi !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="overflow-y-auto p-6 sm:max-w-md">
          {selectedKpi ? (
            <>
              <SheetHeader className="pr-6 text-left">
                <SheetTitle>{selectedKpi.label}</SheetTitle>
                <SheetDescription>{selectedKpi.formula}</SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                  <span className="text-muted-foreground">Current Value</span>
                  <span className="text-lg font-bold tabular-nums">{selectedKpi.value}</span>
                </div>

                <div className="space-y-2">
                  <h4 className="font-semibold">Calculation Breakdown</h4>
                  <div className="divide-y rounded-lg border">
                    {selectedKpi.breakdown.map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                        <span className="text-muted-foreground">{row.label}</span>
                        <span className="shrink-0 font-medium tabular-nums">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedKpi.missingInputs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-semibold text-destructive">Missing / Incomplete Inputs</h4>
                    <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                      {selectedKpi.missingInputs.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

