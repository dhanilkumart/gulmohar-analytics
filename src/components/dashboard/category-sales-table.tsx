"use client";

import { SectionHeader } from "@/components/dashboard/ui-kit";
import { DataTable, type Column } from "@/components/dashboard/data-table";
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
          scrollAreaClassName="max-h-[320px] overflow-y-auto overflow-x-hidden"
          rowKey={(r) => r.categoryId}
          emptyMessage="No category sales in the selected period."
        />
      </div>
    </section>
  );
}
