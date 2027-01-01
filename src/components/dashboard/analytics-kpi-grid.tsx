"use client";

import { useState } from "react";
import { ChevronRight, History } from "lucide-react";
import { MetricCard, kpiGradientTheme } from "@/components/dashboard/ui-kit";
import { Tooltip } from "@/components/ui/tooltip";
import { KpiHistoryModal } from "@/components/dashboard/kpi-history-modal";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { inr, num } from "@/lib/format";
import type { AnalyticsKpiDashboardData } from "@/lib/analytics/analytics-kpis";

type CompletenessStatus = "Complete" | "Partial" | "Unavailable";

interface KpiBreakdownRow {
  label: string;
  value: string;
}

interface KpiDefinition {
  id: string;
  historyIconBackground: string;
  historyIconColor: string;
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
  description: string;
  howCalculated: string;
  references: string[];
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

export function AnalyticsKpiGrid({
  data,
  isLoading = false,
}: {
  data: AnalyticsKpiDashboardData | null;
  isLoading?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [missingDishesOpen, setMissingDishesOpen] = useState(false);
  const [historyKpi, setHistoryKpi] = useState<{ key: string; title: string; isCurrency: boolean } | null>(null);

  const loading = isLoading || !data;

  if (loading) {
    const skeletonCards = [
      { id: "total-sales", label: "Total Sales", gradient: "flame-red" as const },
      { id: "net-orders", label: "Net Orders", gradient: "saffron-amber" as const },
      { id: "total-pax", label: "Total Pax", gradient: "rose-pink" as const },
      { id: "apc", label: "APC", gradient: "deep-green" as const },
      { id: "average-order-value", label: "Average Order Value", gradient: "royal-violet" as const },
      { id: "average-sales", label: "Average Sales", gradient: "burnt-orange" as const },
      { id: "total-purchases", label: "Total Purchases", gradient: "ocean-blue" as const },
      { id: "total-consumption", label: "Total Consumption", gradient: "teal" as const },
      { id: "estimated-contribution", label: "Est. Contribution", gradient: "burnt-orange" as const },
      { id: "cancelled-invoice-value", label: "CIV", gradient: "saffron-amber" as const },
    ];

    const renderSkeletonCard = (card: (typeof skeletonCards)[number]) => (
      <div
        key={card.id}
        title={card.id === "apc" ? "Average Per Cover" : undefined}
        className="flex flex-col gap-1.5"
      >
        <MetricCard
          label={
            card.id === "estimated-contribution" ? (
              <Tooltip content="Estimated Contribution">
                <span className="rounded-xs">Est. Contribution</span>
              </Tooltip>
            ) : card.id === "cancelled-invoice-value" ? (
              <Tooltip content="Cancelled Invoice Value">
                <span className="rounded-xs">CIV</span>
              </Tooltip>
            ) : (
              card.label
            )
          }
          value={<Skeleton className="mt-1 h-7 w-24 bg-white/25" />}
          gradient={card.gradient}
          footer={
            <div className="flex items-center justify-between gap-2">
              <span />
              <span className="inline-flex items-center gap-0.5 font-medium opacity-75">
                View details
                <ChevronRight className="h-3 w-3" />
              </span>
            </div>
          }
        />
      </div>
    );

    return (
      <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {skeletonCards.slice(0, 5).map(renderSkeletonCard)}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {skeletonCards.slice(5).map(renderSkeletonCard)}
        </div>
      </>
    );
  }

  const paxCoveragePct =
    data.netOrders > 0 ? Math.round((data.paxRecordedOrders / data.netOrders) * 100) : 0;

  const kpis: KpiDefinition[] = [
    {
      id: "total-sales",
      historyIconBackground: "#ff6852",
      historyIconColor: "#7F1D1D",
      label: "Total Sales",
      value: inr(data.totalSales, { decimals: 0 }),
      gradient: "flame-red",
      status: "Complete",
      statusNote: "GST-inclusive · Successful orders",
      description: "Total value of successful orders, including GST and order charges.",
      howCalculated: "Total Sales = Net Sales + Tax Collected − Discounts Applied + Charges & Round-off",
      references: [
        "Successful order totals, taxes, discounts, and charges recorded in the Orders and Sales Analytics pages.",
      ],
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
      id: "net-orders",
      historyIconBackground: "#ffc171",
      historyIconColor: "#78350F",
      label: "Net Orders",
      value: num(data.netOrders),
      gradient: "saffron-amber",
      status: "Complete",
      statusNote: "Successful orders only",
      description: "Total number of completed, successful orders in the selected period.",
      howCalculated: "Net Orders = Count of successful orders (excluding cancelled and complimentary orders)",
      references: [
        "Order statuses and counts recorded in the Orders and Sales Analytics pages.",
      ],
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
      historyIconBackground: "#ff65a5",
      historyIconColor: "#831843",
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
      description: "Total number of guests recorded across successful orders.",
      howCalculated: "Total Pax = Sum of recorded guest counts across successful orders",
      references: [
        "Guest counts recorded on orders in the Orders page.",
      ],
      breakdown: [
        { label: "Total Recorded Pax", value: data.totalPax !== null ? num(data.totalPax) : "—" },
        { label: "Orders with Pax Recorded", value: num(data.paxRecordedOrders) },
        { label: "Total Successful Orders", value: num(data.netOrders) },
      ],
      missingInputs:
        data.paxRecordedOrders < data.netOrders
          ? [`${num(data.netOrders - data.paxRecordedOrders)} successful orders have no guest count (noOfPersons) recorded.`]
          : [],
      valueType: "orders",
    },
    {
      id: "apc",
      historyIconBackground: "#39cd71",
      historyIconColor: "#14532D",
      label: "APC",
      value: data.apc !== null ? inr(data.apc, { decimals: 0 }) : "—",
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
      description: "Average spending per guest, based on total sales and recorded guest counts.",
      howCalculated: "APC = Total Sales¹ ÷ Total Recorded Pax²",
      references: [
        "¹ Successful order sales recorded in the Sales Analytics page.",
        "² Guest counts recorded against orders in the Orders page.",
      ],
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
      valueType: "currency",
    },
    {
      id: "aov",
      historyIconBackground: "#ac78ff",
      historyIconColor: "#4C1D95",
      label: "Average Order Value",
      value: data.aov !== null ? inr(data.aov, { decimals: 0 }) : "—",
      gradient: "royal-violet",
      status: data.aov !== null ? "Complete" : "Unavailable",
      statusNote: "Total Sales / Net Orders",
      description: "Average invoice value per successful order, including GST.",
      howCalculated: "Average Order Value = Total Sales ÷ Net Orders",
      references: [
        "Successful order sales and counts recorded in the Sales Analytics page.",
      ],
      breakdown: [
        { label: "Total Sales (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Net Orders (Successful)", value: num(data.netOrders) },
        { label: "Average Order Value", value: data.aov !== null ? inr(data.aov) : "—" },
      ],
      missingInputs: data.netOrders === 0 ? ["No successful orders recorded in this period."] : [],
      valueType: "currency",
    },
    {
      id: "average-sales",
      historyIconBackground: "#ff9a71",
      historyIconColor: "#7C2D12",
      label: "Average Sales",
      value: data.averageSales !== null ? inr(data.averageSales, { decimals: 0 }) : "—",
      gradient: "burnt-orange",
      status: data.averageSales !== null ? "Complete" : "Unavailable",
      statusNote: data.calendarDays > 0 ? `${num(data.calendarDays)} calendar days` : "Invalid date range",
      description: "Average daily sales across all calendar days in the selected reporting period.",
      howCalculated: "Average Sales = Total Sales ÷ Calendar Days in Selected Date Range",
      references: [
        "Successful order sales recorded in the Sales Analytics page.",
      ],
      breakdown: [
        { label: "Total Sales (GST-inclusive)", value: inr(data.totalSales) },
        { label: "Calendar Days (Inclusive, incl. closed days)", value: num(data.calendarDays) },
        { label: "Average Sales / Day", value: data.averageSales !== null ? inr(data.averageSales) : "—" },
      ],
      missingInputs: data.calendarDays <= 0 ? ["Selected date range is invalid or empty."] : [],
      sparkline: data.sparklines.totalSales,
      chartType: "area-line",
      valueType: "currency",
    },
    {
      id: "total-purchases",
      historyIconBackground: "#1ba0ef",
      historyIconColor: "#1E3A8A",
      label: "Total Purchases",
      value: data.totalPurchases !== null ? inr(data.totalPurchases, { decimals: 0 }) : "—",
      gradient: "ocean-blue",
      status: data.totalPurchases !== null ? "Complete" : "Unavailable",
      statusNote:
        data.totalPurchases !== null
          ? `${num(data.purchaseEntryCount)} monthly entries`
          : "No purchase entries",
      description: "Total purchase amount recorded for the accounting months in the selected period.",
      howCalculated: "Total Purchases = Sum of monthly purchase entries for overlapping accounting months",
      references: [
        "Monthly purchase entries recorded in the Purchases & Consumption page.",
      ],
      breakdown: [
        { label: "Total Purchases", value: data.totalPurchases !== null ? inr(data.totalPurchases) : "—" },
        { label: "Purchase Entries", value: num(data.purchaseEntryCount) },
      ],
      missingInputs:
        data.totalPurchases === null ? ["No DailyPurchaseEntry records found for the selected period."] : [],
    },
    {
      id: "total-consumption",
      historyIconBackground: "#29c1bc",
      historyIconColor: "#134E4A",
      label: "Total Consumption",
      value: data.totalConsumption !== null ? inr(data.totalConsumption, { decimals: 0 }) : "—",
      gradient: "teal",
      status: data.totalConsumption !== null ? "Complete" : "Unavailable",
      statusNote:
        data.totalConsumption !== null
          ? `${num(data.consumptionEntryCount)} monthly entries`
          : "No consumption entries",
      description: "Total consumption amount recorded for the accounting months in the selected period.",
      howCalculated: "Total Consumption = Sum of monthly consumption entries for overlapping accounting months",
      references: [
        "Monthly consumption entries recorded in the Purchases & Consumption page.",
      ],
      breakdown: [
        { label: "Total Consumption", value: data.totalConsumption !== null ? inr(data.totalConsumption) : "—" },
        { label: "Consumption Entries", value: num(data.consumptionEntryCount) },
      ],
      missingInputs:
        data.totalConsumption === null
          ? ["No DailyConsumptionEntry records found for the selected period."]
          : [],
    },
    {
      id: "estimated-contribution",
      historyIconBackground: "#ff9757",
      historyIconColor: "#431407",
      label: "Est. Contribution",
      value: data.contribution.contribution !== null ? inr(data.contribution.contribution, { decimals: 0 }) : "—",
      gradient: "burnt-orange",
      status: data.contribution.isComplete
        ? "Complete"
        : data.contribution.contribution !== null
          ? "Partial"
          : "Unavailable",
      statusNote: data.contribution.isComplete
        ? "All cost inputs complete"
        : data.contribution.missingCostDishDetails.length > 0
          ? `${data.contribution.missingCostDishDetails.length} dishes missing cost`
          : `Missing: ${data.contribution.incompleteComponents.join(", ")}`,
      description: "Estimated Contribution is Net Sales minus total dish material cost (for Successful, Complimentary, and Cancelled orders). This is not net profit.",
      howCalculated: "Estimated Contribution = Net Sales¹ − Total Material Cost²",
      references: [
        "¹ GST-exclusive sales from Successful orders in the Sales Analytics page.",
        "² Effective-dated dish material costs from the Menu Cost page.",
      ],
      breakdown: [
        { label: "Net Sales (GST-exclusive, Successful orders)", value: inr(data.contribution.netSales) },
        { label: "Material Cost – Successful orders", value: inr(data.contribution.successMaterialCost) },
        { label: "Material Cost – Complimentary orders", value: inr(data.contribution.complimentaryMaterialCost) },
        { label: "Material Cost – Cancelled orders", value: inr(data.contribution.cancelledMaterialCost) },
        { label: "Total Material Cost", value: inr(data.contribution.foodCost) },
        { label: "Parcel Charge (Included in Sales)", value: inr(data.contribution.parcelChargeAmount) },
        { label: "Est. Contribution", value: inr(data.contribution.contribution) },
      ],
      missingInputs: data.contribution.incompleteComponents.flatMap((c) => {
        if (c === "Food Cost" && data.contribution.missingCostDishes.length > 0) {
          const preview = data.contribution.missingCostDishes.slice(0, 10).join(", ");
          const extra =
            data.contribution.missingCostDishes.length > 10
              ? ` (+${data.contribution.missingCostDishes.length - 10} more)`
              : "";
          return [`Missing dish material costs (${data.contribution.missingCostDishes.length}): ${preview}${extra}`];
        }
        return [`${c} data is incomplete or unavailable for this period.`];
      }),
    },
    {
      id: "cancelled-invoice-value",
      historyIconBackground: "#ffc171",
      historyIconColor: "#422006",
      label: "CIV",
      value: inr(data.cancelledInvoiceValue, { decimals: 0 }),
      gradient: "saffron-amber",
      status: "Complete",
      statusNote: `${num(data.cancelledOrderCount)} cancelled · Excluded from sales`,
      description: "Total invoice value of cancelled orders, tracked separately from realized sales.",
      howCalculated: "Cancelled Invoice Value = Sum of invoice totals for cancelled orders",
      references: [
        "Cancelled and complimentary order records in the Orders page.",
      ],
      breakdown: [
        { label: "CIV", value: inr(data.cancelledInvoiceValue) },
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
        {kpis.slice(0, 5).map((kpi, idx) => (
          <div
            key={kpi.id}
            title={kpi.id === "apc" ? "Average Per Cover" : undefined}
            className="flex flex-col gap-1.5"
          >
            <MetricCard
              label={
                kpi.id === "estimated-contribution" ? (
                  <Tooltip content="Estimated Contribution">
                    <span
                      tabIndex={0}
                      className="rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Est. Contribution
                    </span>
                  </Tooltip>
                ) : kpi.id === "cancelled-invoice-value" ? (
                  <Tooltip content="Cancelled Invoice Value">
                    <span
                      tabIndex={0}
                      className="rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      CIV
                    </span>
                  </Tooltip>
                ) : (
                  kpi.label
                )
              }
              value={kpi.value}
              gradient={kpi.gradient}
              rightSlot={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHistoryKpi({
                      key: kpi.id,
                      title: kpi.label,
                      isCurrency: kpi.id !== "netOrders" && kpi.id !== "totalPax",
                    });
                  }}
                  aria-label={`View 5-month history for ${kpi.label}`}
                  title="View 5-month history"
                  style={{
                    backgroundColor: kpi.historyIconBackground,
                    color: kpi.historyIconColor,
                  }}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <History className="h-4 w-4" />
                </button>
              }
              footer={
                <div className="flex items-center justify-between gap-2">
                  {kpi.status !== "Complete" ? (
                    <div className="flex min-w-0 items-center gap-1.5" title={kpi.statusNote}>
                      <Badge
                        variant={STATUS_BADGE_VARIANT[kpi.status]}
                        className={`shrink-0 border px-1.5 py-0 text-[10px] ${kpiGradientTheme[kpi.gradient].badge}`}
                      >
                        {kpi.status}
                      </Badge>
                    </div>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedId(kpi.id)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-sm font-medium outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    View details
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              }
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.slice(5).map((kpi) => (
          <div key={kpi.id} className="flex flex-col gap-1.5">
            <MetricCard
              label={
                kpi.id === "estimated-contribution" ? (
                  <Tooltip content="Estimated Contribution">
                    <span
                      tabIndex={0}
                      className="rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Est. Contribution
                    </span>
                  </Tooltip>
                ) : kpi.id === "cancelled-invoice-value" ? (
                  <Tooltip content="Cancelled Invoice Value">
                    <span
                      tabIndex={0}
                      className="rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      CIV
                    </span>
                  </Tooltip>
                ) : (
                  kpi.label
                )
              }
              value={kpi.value}
              gradient={kpi.gradient}
              rightSlot={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHistoryKpi({
                      key: kpi.id,
                      title: kpi.label,
                      isCurrency: kpi.id !== "netOrders" && kpi.id !== "totalPax",
                    });
                  }}
                  aria-label={`View 5-month history for ${kpi.label}`}
                  title="View 5-month history"
                  style={{
                    backgroundColor: kpi.historyIconBackground,
                    color: kpi.historyIconColor,
                  }}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <History className="h-4 w-4" />
                </button>
              }
              footer={
                <div className="flex items-center justify-between gap-2">
                  {kpi.status !== "Complete" ? (
                    <div className="flex min-w-0 items-center gap-1.5" title={kpi.statusNote}>
                      <Badge
                        variant={STATUS_BADGE_VARIANT[kpi.status]}
                        className={`shrink-0 border px-1.5 py-0 text-[10px] ${kpiGradientTheme[kpi.gradient].badge}`}
                      >
                        {kpi.status}
                      </Badge>
                    </div>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedId(kpi.id)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-sm font-medium outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    View details
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              }
            />
          </div>
        ))}
      </div>

      <DetailDrawer
        open={selectedKpi !== null}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selectedKpi?.label ?? ""}
        description={selectedKpi?.description}
      >
        {selectedKpi ? (
          <div className="space-y-4 text-sm">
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

            <div className="space-y-2 rounded-lg border border-border/80 bg-muted/40 p-3 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-foreground">How this is calculated</p>
                <p className="text-muted-foreground">{selectedKpi.howCalculated}</p>
              </div>
              {selectedKpi.references.length > 0 && (
                <div className="space-y-1 border-t border-border/60 pt-2">
                  <p className="font-semibold text-foreground">References</p>
                  <ul className="space-y-0.5 text-muted-foreground">
                    {selectedKpi.references.map((ref) => (
                      <li key={ref}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedKpi.id === "estimated-contribution" && data.contribution.missingCostDishDetails.length > 0 && (
                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="font-medium text-foreground">
                    Missing dish material costs ({data.contribution.missingCostDishDetails.length})
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    onClick={() => setMissingDishesOpen(true)}
                  >
                    View missing dishes
                  </Button>
                </div>
              )}
              {selectedKpi.id === "total-sales" && (
                <>
                  <div className="space-y-1.5 border-t border-border/60 pt-2">
                    <p className="font-semibold text-foreground">Understanding the calculation</p>
                    <div className="space-y-1 text-muted-foreground">
                      <p>
                        <span className="font-medium text-foreground">Tax Collected (+):</span> GST collected from customers is added to Net Sales to arrive at the GST-inclusive sales value.
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Discounts Applied (−):</span> Discounts reduce the amount payable by customers, so they are deducted from sales.
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Charges &amp; Round-off (+/−):</span> Additional charges increase the bill, while round-off adjustments may increase or decrease the final amount. These adjustments are reflected in the order total.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5 border-t border-border/60 pt-2">
                    <p className="font-semibold text-foreground">Why some values are excluded</p>
                    <div className="space-y-1 text-muted-foreground">
                      <p>
                        <span className="font-medium text-foreground">Cancelled Invoice Value:</span> Cancelled orders are excluded from successful sales and tracked separately. If food prepared for a cancelled order is discarded, its actual wastage cost should be recorded separately in the Wastage page. The cancelled invoice value itself is not the wastage value.
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Complimentary Value:</span> Complimentary orders are excluded from realized sales and order counts, and are tracked separately so they do not overstate revenue.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </DetailDrawer>

      <Dialog open={missingDishesOpen} onOpenChange={setMissingDishesOpen}>
        <DialogContent size="xl" className="max-h-[82vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              Missing Dish Material Costs ({data.contribution.missingCostDishDetails.length})
            </DialogTitle>
            <DialogDescription>
              Dishes sold in this period without an effective-dated material cost in the menu master.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">S.No</TableHead>
                  <TableHead>Dish Name</TableHead>
                  <TableHead>Dish ID / Shortcode</TableHead>
                  <TableHead>Dish Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.contribution.missingCostDishDetails.map((dish, idx) => (
                  <TableRow key={`${dish.dishName}-${dish.productCode ?? ""}-${idx}`}>
                    <TableCell className="tabular-nums">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{dish.dishName}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {dish.shortCode ?? dish.productCode ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">Missing</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <KpiHistoryModal
        open={historyKpi !== null}
        onOpenChange={(open) => {
          if (!open) setHistoryKpi(null);
        }}
        kpiKey={historyKpi?.key ?? null}
        kpiTitle={historyKpi?.title ?? ""}
        isCurrency={historyKpi?.isCurrency ?? true}
      />
    </>
  );
}

