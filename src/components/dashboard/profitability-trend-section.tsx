"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Latest Month ({latest.monthLabel}) EBITDA: </span>
                <Badge variant="outline" className="text-xs text-amber-700 border-amber-300 bg-amber-50">
                  Unavailable — Incomplete inputs in {latest.monthLabel}
                </Badge>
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
