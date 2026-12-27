"use client";

import { StandardDataTable, type StandardColumnDef } from "@/components/data-table";
import { TableCell, TableRow } from "@/components/ui/table";
import { inr, pct } from "@/lib/format";
import type { DailySalesPurchaseConsumptionData } from "@/lib/analytics/daily-sales-purchase-consumption";

function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

type DailyRow = DailySalesPurchaseConsumptionData["rows"][number];

const COLUMNS: StandardColumnDef<DailyRow>[] = [
  {
    id: "date",
    header: "Date",
    sortable: false,
    className: "font-normal whitespace-nowrap",
    cell: (row) => formatShortDate(row.date),
  },
  {
    id: "totalSales",
    header: "Total Sales",
    align: "right",
    sortable: false,
    className: "font-normal whitespace-nowrap",
    cell: (row) => (row.totalSales !== null ? inr(row.totalSales) : "—"),
  },
  {
    id: "totalPurchases",
    header: "Total Purchases",
    align: "right",
    sortable: false,
    className: "font-normal whitespace-nowrap",
    cell: (row) => (row.totalPurchases !== null ? inr(row.totalPurchases) : "—"),
  },
  {
    id: "totalConsumption",
    header: "Total Consumption",
    align: "right",
    sortable: false,
    className: "font-normal whitespace-nowrap",
    cell: (row) => (row.totalConsumption !== null ? inr(row.totalConsumption) : "—"),
  },
  {
    id: "consumptionPct",
    header: "Cons. %",
    align: "right",
    sortable: false,
    className: "font-normal whitespace-nowrap",
    cell: (row) => (row.consumptionPct !== null ? pct(row.consumptionPct) : "—"),
  },
];

export function DailySalesPurchaseConsumptionSection({
  data,
}: {
  data: DailySalesPurchaseConsumptionData;
}) {
  const footer =
    data.rows.length > 0 ? (
      <TableRow>
        <TableCell className="font-semibold">TOTAL</TableCell>
        <TableCell className="text-right font-semibold tabular-nums">
          {inr(data.totals.totalSales)}
        </TableCell>
        <TableCell className="text-right font-semibold tabular-nums">
          {data.totals.totalPurchases !== null ? inr(data.totals.totalPurchases) : "—"}
        </TableCell>
        <TableCell className="text-right font-semibold tabular-nums">
          {data.totals.totalConsumption !== null ? inr(data.totals.totalConsumption) : "—"}
        </TableCell>
        <TableCell className="text-right font-semibold tabular-nums">
          {data.totals.consumptionPct !== null ? pct(data.totals.consumptionPct) : "—"}
        </TableCell>
      </TableRow>
    ) : null;

  return (
    <div className="w-full h-full">
      <StandardDataTable
        title={`Daily Summary (${data.rows.length} days)`}
        description="Daily sales with recorded purchases and consumption entries; missing entries are shown as —."
        data={data.rows}
        columns={COLUMNS}
        getRowId={(row) => row.date}
        features={{
          search: false,
          dateRange: false,
          filters: false,
          sorting: false,
          pagination: false,
          stickyHeader: true,
          stickyFooter: true,
        }}
        footer={footer}
        emptyTitle="No dates in selected range."
        emptyDescription=""
        maxHeight="420px"
        className="h-full gap-0"
      />
    </div>
  );
}
