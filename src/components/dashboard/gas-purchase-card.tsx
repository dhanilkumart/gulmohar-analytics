"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  StandardDataTable,
  type StandardColumnDef,
  type StandardFilterConfig,
} from "@/components/data-table";
import { TableCell, TableRow } from "@/components/ui/table";
import { toISODateLocal } from "@/components/ui/date-range-picker";
import { inr, num } from "@/lib/format";

function getDefaultLast30DaysRange(): { from: string; to: string } {
  const today = new Date();
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
  return {
    from: toISODateLocal(from),
    to: toISODateLocal(today),
  };
}

interface GasPurchaseRow {
  id: string;
  date: string;
  cylinder: string;
  qty: number;
  supplier: string;
  unitPrice: number;
  amount: number;
}

interface GasPurchaseResponse {
  items: GasPurchaseRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  totals: {
    totalQty: number;
    totalAmount: number;
  };
  suppliers: string[];
}

export function GasPurchaseCard() {
  const [cylinder, setCylinder] = useState<string>("all");
  const [supplier, setSupplier] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>(() => getDefaultLast30DaysRange().from);
  const [toDate, setToDate] = useState<string>(() => getDefaultLast30DaysRange().to);
  const [page, setPage] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<GasPurchaseResponse | null>(null);

  const loadGasPurchases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        cylinder,
        supplier,
        page: String(page),
      });
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const res = await fetch(`/api/dashboard/gas-purchases?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load gas purchases.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load gas purchases.");
    } finally {
      setLoading(false);
    }
  }, [cylinder, supplier, fromDate, toDate, page]);

  useEffect(() => {
    void loadGasPurchases();
  }, [loadGasPurchases]);

  const columns = useMemo<StandardColumnDef<GasPurchaseRow>[]>(
    () => [
      {
        id: "date",
        header: "Date",
        sortable: false,
        className: "whitespace-nowrap",
        cell: (item) => item.date,
      },
      {
        id: "cylinder",
        header: "Cylinder",
        sortable: false,
        className: "whitespace-nowrap font-normal",
        cell: (item) => item.cylinder,
      },
      {
        id: "qty",
        header: "Qty",
        align: "right",
        sortable: false,
        className: "whitespace-nowrap",
        cell: (item) => num(item.qty),
      },
      {
        id: "supplier",
        header: "Supplier",
        sortable: false,
        className: "max-w-[140px] truncate",
        cell: (item) => (
          <span title={item.supplier}>{item.supplier}</span>
        ),
      },
      {
        id: "unitPrice",
        header: "Unit Price",
        align: "right",
        sortable: false,
        className: "whitespace-nowrap",
        cell: (item) => inr(item.unitPrice),
      },
      {
        id: "amount",
        header: "Amount",
        align: "right",
        sortable: false,
        className: "whitespace-nowrap font-normal",
        cell: (item) => inr(item.amount),
      },
    ],
    []
  );

  const filters = useMemo<StandardFilterConfig<GasPurchaseRow>[]>(
    () => [
      {
        id: "cylinder",
        label: "Cylinder",
        placeholder: "All Cylinders",
        value: cylinder,
        options: [
          { label: "All Cylinders", value: "all" },
          { label: "19 Kg", value: "19kg" },
          { label: "35 Kg", value: "35kg" },
          { label: "47.5 Kg", value: "47.5kg" },
        ],
        onChange: (v) => {
          setCylinder(v);
          setPage(1);
        },
      },
      {
        id: "supplier",
        label: "Supplier",
        placeholder: "All Suppliers",
        value: supplier,
        options: [
          { label: "All Suppliers", value: "all" },
          ...(data?.suppliers ?? []).map((s) => ({ label: s, value: s })),
        ],
        onChange: (v) => {
          setSupplier(v);
          setPage(1);
        },
      },
    ],
    [cylinder, supplier, data?.suppliers]
  );

  const footer =
    data && data.items.length > 0 ? (
      <TableRow>
        <TableCell colSpan={2}>
          Total
        </TableCell>
        <TableCell className="text-right tabular-nums">
          {num(data.totals.totalQty)}
        </TableCell>
        <TableCell colSpan={2} />
        <TableCell className="text-right font-semibold tabular-nums">
          {inr(data.totals.totalAmount)}
        </TableCell>
      </TableRow>
    ) : null;

  return (
    <StandardDataTable
      title="Gas Purchase"
      description="Cylinder-wise gas purchase history for the selected filters."
      data={data?.items ?? []}
      columns={columns}
      getRowId={(row) => row.id}
      features={{
        search: false,
        dateRange: true,
        filters: true,
        sorting: false,
        pagination: true,
        stickyHeader: true,
        stickyFooter: true,
      }}
      filters={filters}
      dateRange={{
        label: "All Dates",
        value: fromDate && toDate ? { from: fromDate, to: toDate } : null,
        onChange: (range) => {
          setFromDate(range?.from ?? "");
          setToDate(range?.to ?? "");
          setPage(1);
        },
      }}
      pagination={{
        mode: "server",
        pageSize: 20,
        page,
        totalCount: data?.pagination.totalCount ?? 0,
        onPageChange: setPage,
      }}
      footer={footer}
      loading={loading}
      error={error}
      onRetry={() => void loadGasPurchases()}
      emptyTitle="No gas purchase records found."
      emptyDescription="Try adjusting your cylinder, supplier, or date range filters."
      maxHeight="420px"
      className="h-full gap-0"
    />
  );
}
