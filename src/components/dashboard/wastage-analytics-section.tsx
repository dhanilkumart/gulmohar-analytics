"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { WastageAnalyticsData, WastageChartItem } from "@/lib/analytics/wastage-register";

function SemiDoughnutChart({
  items,
  totalLabel,
  startAngle,
  endAngle,
  centerY,
  emptyText,
}: {
  items: WastageChartItem[];
  totalLabel: string;
  startAngle: number;
  endAngle: number;
  centerY: string;
  emptyText: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || items.length === 0) return;

    const chart = echarts.init(el);
    chart.setOption({
      tooltip: {
        trigger: "item",
        formatter: (params: { name: string; value: number; data?: { unit?: string } }) => {
          const unit = params.data?.unit ?? "";
          return `${params.name}<br/><strong>${params.value} ${unit}</strong>`;
        },
      },
      legend: { show: false },
      series: [
        {
          type: "pie",
          radius: ["55%", "82%"],
          center: ["50%", centerY],
          startAngle,
          endAngle,
          avoidLabelOverlap: false,
          data: items.map((item) => ({
            name: item.name,
            value: item.value,
            unit: item.unit,
          })),
        },
      ],
      graphic: [
        {
          type: "text",
          left: "center",
          top: centerY === "70%" ? "56%" : "22%",
          style: {
            text: totalLabel,
            textAlign: "center",
            fill: "#111827",
            fontSize: 15,
            fontWeight: 600,
          },
        },
      ],
    });

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [items, totalLabel, startAngle, endAngle, centerY]);

  if (items.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-border/70 text-sm text-muted-foreground">
        {emptyText}
      </div>
    );
  }

  return <div ref={containerRef} className="h-52 w-full" />;
}

function formatCompactGrams(grams: number): string {
  if (grams >= 1000) {
    return `${Number((grams / 1000).toFixed(1))}k`;
  }
  return String(Math.round(grams));
}

export function WastageAnalyticsSection({ data }: { data: WastageAnalyticsData }) {
  const { weightGrams, countNos } = data.sessionSummary;

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Wastage Analytics</CardTitle>
        <CardDescription>Quantity-only wastage breakdown by weight (Kg) and count (Nos)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-4">
          <div className="min-w-0">
            <div className="mb-1 text-xs font-medium text-muted-foreground">Weight Wastage (Kg)</div>
            <SemiDoughnutChart
              items={data.weightItems}
              totalLabel={`${data.totalWeightKg} Kg`}
              startAngle={180}
              endAngle={360}
              centerY="70%"
              emptyText="No weight-based wastage recorded."
            />
          </div>
          <div className="min-w-0">
            <div className="mb-1 text-xs font-medium text-muted-foreground">Count Wastage (Nos)</div>
            <SemiDoughnutChart
              items={data.countItems}
              totalLabel={`${data.totalCountNos} Nos`}
              startAngle={360}
              endAngle={180}
              centerY="30%"
              emptyText="No count-based wastage recorded."
            />
          </div>
        </div>

        <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/20 p-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Session-wise Wastage
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(["Breakfast", "Lunch", "Dinner"] as const).map((session) => (
              <div key={session} className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground">{session}</div>
                <div className="text-xs font-semibold text-foreground tabular-nums">
                  {formatCompactGrams(weightGrams[session])} g · {countNos[session]} Nos
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

