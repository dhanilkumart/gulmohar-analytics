"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import * as echarts from "echarts";
import { Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TopSellingItemsChart } from "@/components/dashboard/top-selling-items-chart";
import type { ItemSalesRanking } from "@/lib/analytics";
import type { ConsolidatedDishEntry, ItemPerformanceData } from "@/lib/analytics/item-performance";
import { inr, num } from "@/lib/format";

function TopSellingNightingaleCard({ items }: { items: ConsolidatedDishEntry[] }) {
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = chartRef.current;
    if (!el || items.length === 0) return;

    const chart = echarts.init(el);
    chart.setOption({
      tooltip: {
        trigger: "item",
        formatter: (params: { data?: ConsolidatedDishEntry & { name: string; value: number } }) => {
          const d = params.data;
          if (!d) return "";
          return [
            `<strong>${d.dishName}</strong>`,
            `Dine In: <strong>${num(d.dineInQty)}</strong>`,
            `Delivery: <strong>${num(d.deliveryQty)}</strong>`,
            `Takeaway: <strong>${num(d.takeawayQty)}</strong>`,
            `Total Qty: <strong>${num(d.totalQty)}</strong>`,
            `Sales Amount: <strong>${inr(d.amount)}</strong>`,
          ].join("<br/>");
        },
      },
      legend: {
        show: false,
        type: "scroll",
        orient: "horizontal",
        bottom: 0,
        left: "center",
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11 },
        data: items.map((item) => item.dishName),
      },
      series: [
        {
          name: "Top Selling Items",
          type: "pie",
          radius: ["20%", "68%"],
          center: ["50%", "40%"],
          roseType: "area",
          itemStyle: { borderRadius: 6 },
          data: items.map((item) => ({
            ...item,
            name: item.dishName,
            value: item.totalQty,
          })),
        },
      ],
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [items]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Top Selling Items</CardTitle>
        <CardDescription>
          Top {items.length} consolidated dishes by total quantity
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <div className="flex h-[360px] items-center justify-center text-sm text-muted-foreground">
            No item sales recorded in this period.
          </div>
        ) : (
          <div ref={chartRef} className="h-[360px] w-full" />
        )}
      </CardContent>
    </Card>
  );
}

function SearchableDishTableCard({
  title,
  description,
  items,
  emptyMessage,
  onSelectItem,
}: {
  title: string;
  description: string;
  items: ConsolidatedDishEntry[];
  emptyMessage: string;
  onSelectItem: (item: ConsolidatedDishEntry) => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.dishName.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-2 pb-2">
        <div>
          <CardTitle className="text-base">
            {title} ({num(items.length)})
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dish name..."
            className="h-9 pl-8 text-sm"
          />
        </div>
      </CardHeader>
      <CardContent className="flex-1">
        {filtered.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center text-center text-sm text-muted-foreground">
            {items.length === 0 ? emptyMessage : "No matching dishes found."}
          </div>
        ) : (
          <div className="max-h-[300px] overflow-y-auto overflow-x-hidden">
            <Table className="w-full table-fixed">
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
                  <TableHead className="w-[12%] px-2 text-center text-xs">S.No</TableHead>
                  <TableHead className="w-[46%] px-2 text-xs">Dish Name</TableHead>
                  <TableHead className="w-[14%] px-1.5 text-center text-xs">Dine In</TableHead>
                  <TableHead className="w-[14%] px-1.5 text-center text-xs">Delivery</TableHead>
                  <TableHead className="w-[14%] px-1.5 text-center text-xs">Takeaway</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item, idx) => (
                  <TableRow
                    key={item.dishName}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectItem(item);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-[#f6fbff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TableCell className="px-2 text-center text-xs tabular-nums text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="px-2 font-medium">
                      <span className="block truncate" title={item.dishName}>
                        {item.dishName}
                      </span>
                    </TableCell>
                    <TableCell className="px-1.5 text-center text-xs tabular-nums">
                      {num(item.dineInQty)}
                    </TableCell>
                    <TableCell className="px-1.5 text-center text-xs tabular-nums">
                      {num(item.deliveryQty)}
                    </TableCell>
                    <TableCell className="px-1.5 text-center text-xs tabular-nums">
                      {num(item.takeawayQty)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ItemPerformanceSection({ data }: { data: ItemPerformanceData }) {
  const [selectedDish, setSelectedDish] = useState<{
    item: ConsolidatedDishEntry;
    source: "Lowest Selling Items" | "Non-moving Items";
  } | null>(null);
  const adaptedTop10 = useMemo<ItemSalesRanking[]>(
    () =>
      data.topSelling.slice(0, 10).map((d) => ({
        itemName: d.dishName,
        productId: d.dishName,
        quantitySold: d.totalQty,
        revenue: d.amount,
        averagePrice: d.totalQty > 0 ? d.amount / d.totalQty : 0,
        revenueShare: 0,
      })),
    [data.topSelling]
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Item Performance
        </h2>
        <p className="text-sm text-muted-foreground">
          Consolidated dish-level performance across Dine In, Delivery, and Takeaway.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TopSellingItemsChart
          data={adaptedTop10}
          title="Top Selling Items"
          description={`Top ${adaptedTop10.length} consolidated dishes by total quantity`}
          className=""
        />
        <SearchableDishTableCard
          title="Lowest Selling Items"
          description="All non-zero dishes ranked by ascending total quantity"
          items={data.lowestSelling}
          emptyMessage="No item sales recorded in this period."
          onSelectItem={(item) => setSelectedDish({ item, source: "Lowest Selling Items" })}
        />
        <SearchableDishTableCard
          title="Non-moving Items"
          description="Active dishes with zero sales across all order modes"
          items={data.nonMoving}
          emptyMessage="All active dishes recorded at least one sale in this period."
          onSelectItem={(item) => setSelectedDish({ item, source: "Non-moving Items" })}
        />
      </div>

      <DetailDrawer
        open={selectedDish !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedDish(null);
        }}
        title={selectedDish?.item.dishName ?? ""}
        description={selectedDish ? `From ${selectedDish.source}` : undefined}
      >
        {selectedDish ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Order-Mode Breakdown
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="text-xs text-muted-foreground">Dine In</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {num(selectedDish.item.dineInQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="text-xs text-muted-foreground">Delivery</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {num(selectedDish.item.deliveryQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="text-xs text-muted-foreground">Takeaway</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {num(selectedDish.item.takeawayQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-primary/5 p-3">
                  <div className="text-xs text-muted-foreground">Combined Quantity</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                    {num(selectedDish.item.totalQty)}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Sales Information
              </h4>
              <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-4 py-3">
                <span className="text-sm text-muted-foreground">Total Sales Amount</span>
                <span className="text-base font-semibold tabular-nums text-foreground">
                  {inr(selectedDish.item.amount)}
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </section>
  );
}
