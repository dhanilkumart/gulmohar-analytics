"use client";

import { SectionHeader } from "@/components/dashboard/ui-kit";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { inr, num } from "@/lib/format";
import type { CategorySalesRow } from "@/lib/analytics/analytics-kpis";

export function CategorySalesTable({ rows }: { rows: CategorySalesRow[] }) {
  const totalSalesAmount = rows.reduce((sum, r) => sum + r.amount, 0);

  const columns: Column<CategorySalesRow>[] = [
    {
      key: "categoryName",
      header: "Category",
      sortValue: (r) => r.categoryName,
      cell: (r) => <span className="font-medium leading-snug">{r.categoryName}</span>,
    },
    {
      key: "quantity",
      header: "Qty",
      align: "right",
      className: "whitespace-nowrap",
      sortValue: (r) => r.quantity,
      cell: (r) => num(r.quantity),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      className: "whitespace-nowrap",
      sortValue: (r) => r.amount,
      cell: (r) => <span className="font-semibold">{inr(r.amount)}</span>,
    },
    {
      key: "margin",
      header: "Margin",
      align: "right",
      className: "whitespace-nowrap tabular-nums",
      sortValue: (r) => r.margin ?? -Infinity,
      cell: (r) => {
        const missing = r.missingCostCount ?? 0;
        const marginVal = r.margin !== undefined ? inr(r.margin) : "—";
        if (missing <= 0) {
          return <span className="font-medium">{marginVal}</span>;
        }
        return (
          <span className="inline-flex items-center justify-end gap-1.5">
            <span className="font-medium">{marginVal}</span>
            <Tooltip
              content={`Partial margin: excludes material cost for ${missing} sold product${missing === 1 ? "" : "s"} without an applicable cost record.`}
            >
              <Badge
                variant="outline"
                tabIndex={0}
                className="cursor-help border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-800"
              >
                Partial
              </Badge>
            </Tooltip>
          </span>
        );
      },
    },
    {
      key: "pctOfSales",
      header: "% of Sales",
      align: "right",
      className: "whitespace-nowrap tabular-nums",
      sortValue: (r) => (totalSalesAmount > 0 ? (r.amount / totalSalesAmount) * 100 : 0),
      cell: (r) =>
        `${(totalSalesAmount > 0 ? (r.amount / totalSalesAmount) * 100 : 0).toFixed(2)}%`,
    },
  ];

  return (
    <section className="surface-card flex h-full flex-col p-5">
      <SectionHeader
        title="Category-wise Sales"
        description="Successful order item sales grouped by category, sorted by amount."
      />
      <div className="mt-4 min-h-0 flex-1">
        <DataTable
          rows={rows}
          columns={columns}
          pageSize={Math.max(rows.length, 1)}
          compact
          hidePagination
          stickyHeader
          scrollAreaClassName="max-h-[320px] overflow-y-auto overflow-x-auto"
          rowKey={(r) => r.categoryId}
          emptyMessage="No category sales in the selected period."
        />
      </div>
    </section>
  );
}
