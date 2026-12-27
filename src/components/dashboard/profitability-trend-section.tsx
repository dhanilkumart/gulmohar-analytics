"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { inr } from "@/lib/format";
import type { ProfitabilityTrendPoint } from "@/lib/analytics/pl";

export function ProfitabilityTrendSection({
  points,
}: {
  points: ProfitabilityTrendPoint[];
}) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const latest = points[points.length - 1] ?? null;
  const subtitle =
    points.length > 0
      ? `${points[0].monthLabel} – ${points[points.length - 1].monthLabel}`
      : "Last 6 calendar months";

  useEffect(() => {
    const el = chartRef.current;
    if (!el || points.length === 0) return;

    const chart = echarts.init(el);
    chart.setOption({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: Array<{ seriesName: string; value: number | null; axisValue: string }>) => {
          if (!Array.isArray(params) || params.length === 0) return "";
          const pt = points.find((p) => p.monthLabel === params[0].axisValue);
          const lines = params.map((p) => {
            if (p.seriesName === "EBITDA" && pt && !pt.isComplete) {
              return `${p.seriesName}: <span style="color:#b45309">Incomplete</span>`;
            }
            return `${p.seriesName}: <strong>${inr(Number(p.value ?? 0))}</strong>`;
          });
          if (pt && !pt.isComplete) {
            lines.push(`<span style="color:#b45309">Missing consumption or expense entries</span>`);
          }
          return `${params[0].axisValue}<br/>${lines.join("<br/>")}`;
        },
      },
      legend: {
        top: 0,
        data: ["Net Sales", "Total Expenses", "EBITDA"],
      },
      grid: {
        left: 16,
        right: 16,
        top: 40,
        bottom: 12,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: points.map((p) => p.monthLabel),
      },
      yAxis: {
        type: "value",
        axisLabel: {
          formatter: (val: number) =>
            `₹${Math.abs(val) >= 100000 ? `${(val / 100000).toFixed(1)}L` : Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`,
        },
      },
      series: [
        {
          name: "Net Sales",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#0f766e", borderRadius: [4, 4, 0, 0] },
          data: points.map((p) => p.netSales),
        },
        {
          name: "Total Expenses",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#e11d48", borderRadius: [4, 4, 0, 0] },
          data: points.map((p) => p.totalExpenses),
        },
        {
          name: "EBITDA",
          type: "line",
          smooth: true,
          symbolSize: 7,
          itemStyle: { color: "#2563eb" },
          lineStyle: { width: 2.5, color: "#2563eb" },
          data: points.map((p) => (p.isComplete ? p.ebitda : null)),
        },
      ],
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [points]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Profitability Trend</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {latest && (
          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border/70 bg-muted/20 px-4 py-2.5 text-sm">
            {latest.isComplete && latest.netSales > 0 ? (
              <>
                <div>
                  <span className="text-muted-foreground">Latest Month ({latest.monthLabel}) EBITDA: </span>
                  <strong className="text-foreground">{inr(latest.ebitda)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">EBITDA Margin: </span>
                  <strong className="text-foreground">
                    {latest.ebitdaMargin !== null ? `${latest.ebitdaMargin.toFixed(2)}%` : "—"}
                  </strong>
                </div>
              </>
            ) : (
              <div className="flex w-full flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">
                      {latest.monthLabel} — Incomplete Financial Data
                    </span>
                    <Badge variant="outline" className="text-xs text-amber-700 border-amber-300 bg-amber-50">
                      EBITDA Unavailable
                    </Badge>
                  </div>
                  <span
                    className="group relative inline-flex cursor-help items-center gap-1 text-xs text-muted-foreground"
                    tabIndex={0}
                    aria-label="6-month data completeness details"
                  >
                    <Info className="h-3.5 w-3.5" />
                    <span>6-month status</span>
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute right-0 top-full z-30 mt-1 hidden w-72 rounded-md border border-slate-700 bg-slate-900 p-2.5 text-xs font-normal text-white shadow-md group-hover:block group-focus-visible:block"
                    >
                      <span className="mb-1 block font-semibold">Monthly Data Completeness</span>
                      {points.map((pt) => (
                        <span key={pt.monthKey} className="block text-[11px] leading-relaxed">
                          {pt.monthLabel}: Sales {pt.netSales > 0 ? "Available" : "Unavailable"} · Consumption{" "}
                          {pt.hasConsumptionData ? "Available" : "Historical data unavailable"} · OpEx{" "}
                          {pt.hasExpenseData ? "Available" : "Not entered"}
                        </span>
                      ))}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Net Sales —{" "}
                    <strong className={latest.netSales > 0 ? "text-emerald-700" : "text-amber-700"}>
                      {latest.netSales > 0 ? "Available" : "Not available"}
                    </strong>
                  </span>
                  <span>
                    Consumption —{" "}
                    <strong className={latest.hasConsumptionData ? "text-emerald-700" : "text-amber-700"}>
                      {latest.hasConsumptionData ? "Available" : "Historical data unavailable"}
                    </strong>
                  </span>
                  <span>
                    Operating Expenses —{" "}
                    <strong className={latest.hasExpenseData ? "text-emerald-700" : "text-amber-700"}>
                      {latest.hasExpenseData ? "Available" : "Not entered"}
                    </strong>
                  </span>
                </div>
                <p className="text-xs text-amber-800">
                  {!latest.hasExpenseData && latest.hasConsumptionData
                    ? `Please add ${latest.monthLabel} operating expenses to calculate EBITDA.`
                    : !latest.hasConsumptionData && !latest.hasExpenseData
                      ? "Historical consumption data is unavailable and operating expenses have not been entered."
                      : "Complete missing financial inputs to calculate EBITDA."}
                </p>
              </div>
            )}
          </div>
        )}

        {points.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border/70 text-sm text-muted-foreground">
            No monthly sales or expense data available for this period.
          </div>
        ) : (
          <div ref={chartRef} className="h-72 w-full" />
        )}
      </CardContent>
    </Card>
  );
}
