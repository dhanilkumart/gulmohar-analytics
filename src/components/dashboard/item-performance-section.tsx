"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import * as echarts from "echarts";
import { StandardDataTable, type StandardColumnDef } from "@/components/data-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <Card className="flex flex-col gap-0">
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
  embedded = false,
}: {
  title: string;
  description?: string;
  items: ConsolidatedDishEntry[];
  emptyMessage: string;
  onSelectItem: (item: ConsolidatedDishEntry) => void;
  embedded?: boolean;
}) {
  const columns = useMemo<StandardColumnDef<ConsolidatedDishEntry>[]>(
    () => [
      {
        id: "sno",
        header: "S.No",
        align: "center",
        sortable: false,
        headerClassName: "px-2",
        className: "w-[12%] px-2 font-normal text-muted-foreground",
        cell: (item) => items.indexOf(item) + 1,
      },
      {
        id: "dishName",
        header: "Dish Name",
        sortable: false,
        headerClassName: "px-2",
        className: "w-[46%] px-2 font-normal whitespace-normal break-words",
        cell: (item) => (
          <div className="min-w-0">
            <span className="block whitespace-normal break-words" title={item.dishName}>
              {item.dishName}
            </span>
            {item.isUnmapped ? (
              <Badge
                variant="outline"
                className="mt-1 border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-800"
              >
                Unmapped
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        id: "dineInQty",
        header: "Dine In",
        align: "center",
        sortable: false,
        headerClassName: "px-1.5",
        className: "w-[14%] px-1.5 font-normal",
        cell: (item) => num(item.dineInQty),
      },
      {
        id: "deliveryQty",
        header: "Delivery",
        align: "center",
        sortable: false,
        headerClassName: "px-1.5",
        className: "w-[14%] px-1.5 font-normal",
        cell: (item) => num(item.deliveryQty),
      },
      {
        id: "takeawayQty",
        header: "Takeaway",
        align: "center",
        sortable: false,
        headerClassName: "px-1.5",
        className: "w-[14%] px-1.5 font-normal",
        cell: (item) => num(item.takeawayQty),
      },
    ],
    [items]
  );

  const [embeddedQuery, setEmbeddedQuery] = useState("");
  const filteredEmbeddedItems = useMemo(() => {
    if (!embedded) return items;
    const q = embeddedQuery.trim().toLowerCase();
    return q ? items.filter((item) => item.dishName.toLowerCase().includes(q)) : items;
  }, [embedded, embeddedQuery, items]);

  if (embedded) {
    return (
      <div className="flex h-full flex-col">
        <div className="mb-2 flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={embeddedQuery}
              onChange={(e) => setEmbeddedQuery(e.target.value)}
              placeholder="Search dish name..."
              className="h-9 pl-9"
            />
          </div>
        </div>
        <StandardDataTable
          title=""
          data={filteredEmbeddedItems}
          columns={columns}
          getRowId={(item) => item.dishName}
          features={{
            search: false,
            dateRange: false,
            filters: false,
            sorting: false,
            pagination: false,
            stickyHeader: true,
            stickyFooter: false,
          }}
          onRowClick={onSelectItem}
          emptyTitle={items.length === 0 ? emptyMessage : "No matching dishes found."}
          emptyDescription=""
          maxHeight="420px"
          className="h-full gap-0 border-0 bg-transparent shadow-none ring-0 [&_[data-slot=card-header]]:hidden [&_[data-slot=card-content]]:px-0 [&_[data-slot=card-content]]:pb-0"
        />
      </div>
    );
  }

  return (
    <StandardDataTable
      title={title}
      description={description}
      className="h-full gap-0"
      data={items}
      columns={columns}
      getRowId={(item) => item.dishName}
      features={{
        search: true,
        dateRange: false,
        filters: false,
        sorting: false,
        pagination: false,
        stickyHeader: true,
        stickyFooter: false,
      }}
      search={{
        placeholder: "Search dish name...",
        match: (item, q) => item.dishName.toLowerCase().includes(q),
      }}
      onRowClick={onSelectItem}
      emptyTitle={items.length === 0 ? emptyMessage : "No matching dishes found."}
      emptyDescription=""
      maxHeight="420px"
    />
  );
}

function NonMovingItemsCard({
  items,
  onSelectItem,
}: {
  items: ConsolidatedDishEntry[];
  onSelectItem: (item: ConsolidatedDishEntry) => void;
}) {
  const normalItems = useMemo(() => items.filter((i) => !i.isDaySpecial), [items]);
  const daySpecialItems = useMemo(() => items.filter((i) => Boolean(i.isDaySpecial)), [items]);

  return (
    <Card className="flex h-full flex-col gap-0">
      <Tabs defaultValue="normal" className="flex h-full w-full flex-col gap-0">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base">Non-moving Items</CardTitle>
              <CardDescription>
                Active dishes with zero sales across all order modes
              </CardDescription>
            </div>
            <TabsList className="bg-secondary inline-flex h-auto shrink-0 rounded-xl p-1">
              <TabsTrigger
                value="normal"
                className="h-7 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Normal
              </TabsTrigger>
              <TabsTrigger
                value="day-special"
                className="h-7 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Day Special
              </TabsTrigger>
            </TabsList>
          </div>
        </CardHeader>
        <CardContent className="flex-1">
          <TabsContent value="normal" forceMount className="mt-0 data-[state=inactive]:hidden">
            <SearchableDishTableCard
              title="Normal"
              items={normalItems}
              emptyMessage="All regular active dishes recorded at least one sale in this period."
              onSelectItem={onSelectItem}
              embedded
            />
          </TabsContent>
          <TabsContent value="day-special" forceMount className="mt-0 data-[state=inactive]:hidden">
            <SearchableDishTableCard
              title="Day Special"
              items={daySpecialItems}
              emptyMessage="No non-moving Day Special dishes in this period."
              onSelectItem={onSelectItem}
              embedded
            />
          </TabsContent>
        </CardContent>
      </Tabs>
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
        <NonMovingItemsCard
          items={data.nonMoving}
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
                Dish Overview
              </h4>
              <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Dish Name</span>
                  <span className="font-medium text-right text-foreground">{selectedDish.item.dishName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Category</span>
                  <span className="font-medium text-right text-foreground">
                    {selectedDish.item.categoryNames && selectedDish.item.categoryNames.length > 0
                      ? selectedDish.item.categoryNames.join(", ")
                      : "Uncategorised"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Menu Type</span>
                  <span className="font-medium text-foreground">
                    {selectedDish.item.isDaySpecial ? "Day Special" : "Regular"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Mapping Status</span>
                  <Badge
                    variant="outline"
                    className={
                      selectedDish.item.isUnmapped
                        ? "border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-800"
                        : "border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-800"
                    }
                  >
                    {selectedDish.item.isUnmapped ? "Unmapped" : "Mapped"}
                  </Badge>
                </div>
              </div>
            </div>

            {selectedDish.item.variants && selectedDish.item.variants.length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Product Variants ({selectedDish.item.variants.length})
                </h4>
                <div className="overflow-auto rounded-lg border border-border/70">
                  <table className="w-full text-xs">
                    <thead className="border-b bg-muted/30 text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-1.5 text-left font-medium">Product Name</th>
                        <th className="px-2.5 py-1.5 text-left font-medium">Category</th>
                        <th className="px-2.5 py-1.5 text-right font-medium">Menu Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {selectedDish.item.variants.map((v) => (
                        <tr key={v.productId}>
                          <td className="px-2.5 py-1.5 font-normal text-foreground">{v.productName}</td>
                          <td className="px-2.5 py-1.5 text-muted-foreground">{v.categoryName}</td>
                          <td className="px-2.5 py-1.5 text-right text-muted-foreground">{v.menuType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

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
