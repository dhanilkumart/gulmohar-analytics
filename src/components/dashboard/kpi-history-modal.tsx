"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inr, num } from "@/lib/format";

export interface KpiHistoryPoint {
  month: string;
  label: string;
  value: number | null;
  status: "ok" | "unavailable";
}

interface KpiHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kpiKey: string | null;
  kpiTitle: string;
  isCurrency: boolean;
}

export function KpiHistoryModal({
  open,
  onOpenChange,
  kpiKey,
  kpiTitle,
  isCurrency,
}: KpiHistoryModalProps) {
  const [points, setPoints] = useState<KpiHistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !kpiKey) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/dashboard/kpi-history?kpi=${encodeURIComponent(kpiKey)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || "Failed to load 5-month history");
        }
        return res.json() as Promise<{ points: KpiHistoryPoint[] }>;
      })
      .then((data) => {
        if (!cancelled) {
          setPoints(data.points ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load history");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, kpiKey]);

  const formatVal = (v: number | null) => {
    if (v === null) return "Unavailable (incomplete data)";
    return isCurrency ? inr(v, { decimals: 0 }) : num(v, 0);
  };

  useEffect(() => {
    if (!open || loading || error || points.length === 0 || !chartRef.current) return;

    const el = chartRef.current;
    const chart = echarts.init(el);

    chart.setOption({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex ?? 0;
          const pt = points[idx];
          if (!pt) return "";
          return `<div style="font-weight:600;margin-bottom:4px">${pt.label}</div><div>${formatVal(pt.value)}</div>`;
        },
      },
      grid: {
        left: 16,
        right: 16,
        top: 24,
        bottom: 12,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: points.map((p) => p.label),
        axisTick: { alignWithLabel: true },
        axisLabel: { fontSize: 12 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { type: "dashed", opacity: 0.4 } },
        axisLabel: {
          fontSize: 12,
          formatter: (val: number) => (isCurrency ? inr(val, { decimals: 0 }) : num(val, 0)),
        },
      },
      series: [
        {
          name: kpiTitle,
          type: "bar",
          barMaxWidth: 56,
          data: points.map((p) => (p.status === "unavailable" ? null : p.value)),
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: "#2563eb",
          },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => chart.resize()) : null;
    observer?.observe(el);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
      chart.dispose();
    };
  }, [open, loading, error, points, isCurrency, kpiTitle]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="2xl" className="flex flex-col">
        <DialogHeader>
          <DialogTitle>{kpiTitle} — 5-Month History</DialogTitle>
          <DialogDescription>
            Previous four calendar months and current IST calendar month.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Loading 5-month history...
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center text-sm text-destructive">
              {error}
            </div>
          ) : points.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No history available.
            </div>
          ) : (
            <div ref={chartRef} className="h-[360px] min-h-[300px] w-full sm:min-h-[360px]" />
          )}
        </div>

        <p className="border-t pt-3 text-xs text-muted-foreground">
          Covers the previous four calendar months and current IST calendar month. Months with no
          activity are shown as zero; incomplete metrics are marked unavailable.
        </p>
      </DialogContent>
    </Dialog>
  );
}
