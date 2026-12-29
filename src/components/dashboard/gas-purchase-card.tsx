"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Info } from "lucide-react";
import { toast } from "sonner";
import {
  StandardDataTable,
  type StandardActionConfig,
  type StandardColumnDef,
  type StandardFilterConfig,
} from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toISODateLocal } from "@/components/ui/date-range-picker";
import { inr, num } from "@/lib/format";

interface GasConsumptionRow {
  id: string;
  consumptionInvoiceId: string;
  mrnNo: string | null;
  date: string;
  cylinder: string;
  itemId: string;
  itemName: string;
  department: string;
  qty: number;
  unit: string;
  unitPrice: number;
  amount: number;
  actionStatus: string;
}

interface GasPurchaseResponse {
  items: GasConsumptionRow[];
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
  cancelled: {
    count: number;
    totalQty: number;
    totalAmount: number;
    items: GasConsumptionRow[];
  };
}

function getDefaultLast30DaysRange(): { from: string; to: string } {
  const today = new Date();
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
  return {
    from: toISODateLocal(from),
    to: toISODateLocal(today),
  };
}

export function GasPurchaseCard() {
  const [cylinder, setCylinder] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>(() => getDefaultLast30DaysRange().from);
  const [toDate, setToDate] = useState<string>(() => getDefaultLast30DaysRange().to);
  const [page, setPage] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<GasPurchaseResponse | null>(null);

  const [selectedRow, setSelectedRow] = useState<GasConsumptionRow | null>(null);
  const [cancelledDrawerOpen, setCancelledDrawerOpen] = useState<boolean>(false);

  const handleCopy = async (label: string, value: string | null | undefined) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  const loadGasPurchases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        cylinder,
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
  }, [cylinder, fromDate, toDate, page]);

  useEffect(() => {
    void loadGasPurchases();
  }, [loadGasPurchases]);

  const columns = useMemo<StandardColumnDef<GasConsumptionRow>[]>(
    () => [
      {
        id: "date",
        header: "Date",
        sortable: false,
        className: "whitespace-nowrap font-normal",
        cell: (item) => (
          <button
            type="button"
            onClick={() => setSelectedRow(item)}
            className="cursor-pointer font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            {item.date}
          </button>
        ),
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
        className: "whitespace-nowrap font-normal",
        cell: (item) => num(item.qty),
      },
      {
        id: "unitPrice",
        header: "Unit Price",
        align: "right",
        sortable: false,
        className: "whitespace-nowrap font-normal",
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

  const filters = useMemo<StandardFilterConfig<GasConsumptionRow>[]>(
    () => [
      {
        id: "cylinder",
        label: "Cylinder",
        placeholder: "All",
        value: cylinder,
        options: [
          { label: "All", value: "all" },
          { label: "Gas Cylinder 35 Kg", value: "35kg" },
          { label: "Gas Cylinder 19 Kg", value: "19kg" },
          { label: "Fuel", value: "fuel" },
        ],
        onChange: (v) => {
          setCylinder(v);
          setPage(1);
        },
      },
    ],
    [cylinder]
  );

  const cancelledCount = data?.cancelled?.count ?? 0;

  const actions = useMemo<StandardActionConfig[]>(
    () => [
      {
        id: "cancelled-info",
        label: `Cancelled: ${cancelledCount}`,
        icon: <Info className="h-3.5 w-3.5 text-muted-foreground" />,
        variant: "outline",
        onClick: () => setCancelledDrawerOpen(true),
      },
    ],
    [cancelledCount]
  );

  const footer =
    data && data.items.length > 0 ? (
      <TableRow>
        <TableCell colSpan={2}>Total</TableCell>
        <TableCell className="text-right tabular-nums">
          {num(data.totals.totalQty)}
        </TableCell>
        <TableCell />
        <TableCell className="text-right font-semibold tabular-nums">
          {inr(data.totals.totalAmount)}
        </TableCell>
      </TableRow>
    ) : null;

  return (
    <>
      <StandardDataTable
        title="Gas Purchase"
        description="Cylinder & fuel consumption history for the selected filters."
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
        actions={actions}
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
        emptyTitle="No gas consumption records found."
        emptyDescription="Try adjusting your cylinder or date range filters."
        maxHeight="420px"
        className="h-full gap-0"
      />

      <DetailDrawer
        open={selectedRow !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedRow(null);
        }}
        title={selectedRow ? `${selectedRow.itemName} (${selectedRow.date})` : "Consumption Details"}
        description={selectedRow ? `MRN: ${selectedRow.mrnNo ?? "—"} · Department: ${selectedRow.department}` : undefined}
      >
        {selectedRow && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-muted/20 p-4">
              <div>
                <div className="text-xs text-muted-foreground">Consumption Date</div>
                <div className="font-medium">{selectedRow.date}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Action Status</div>
                <div>
                  <Badge variant="secondary">{selectedRow.actionStatus}</Badge>
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Consumption Invoice ID</div>
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-mono text-xs" title={selectedRow.consumptionInvoiceId}>
                    {selectedRow.consumptionInvoiceId}
                  </span>
                  {selectedRow.consumptionInvoiceId && (
                    <button
                      type="button"
                      onClick={() => void handleCopy("Consumption Invoice ID", selectedRow.consumptionInvoiceId)}
                      aria-label="Copy Consumption Invoice ID"
                      title="Copy"
                      className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">MRN / Invoice No</div>
                <div className="flex items-center gap-1.5">
                  <span className="font-medium">{selectedRow.mrnNo ?? "—"}</span>
                  {selectedRow.mrnNo && (
                    <button
                      type="button"
                      onClick={() => void handleCopy("MRN / Invoice No", selectedRow.mrnNo)}
                      aria-label="Copy MRN / Invoice No"
                      title="Copy"
                      className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Department</div>
                <div className="font-medium">{selectedRow.department}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Item ID</div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs">{selectedRow.itemId}</span>
                  {selectedRow.itemId && (
                    <button
                      type="button"
                      onClick={() => void handleCopy("Item ID", selectedRow.itemId)}
                      aria-label="Copy Item ID"
                      title="Copy"
                      className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Item Name</div>
                <div className="font-medium">{selectedRow.itemName}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Quantity &amp; Unit</div>
                <div className="font-medium tabular-nums">
                  {num(selectedRow.qty)} {selectedRow.unit}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Unit Price</div>
                <div className="font-medium tabular-nums">{inr(selectedRow.unitPrice)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Amount</div>
                <div className="font-semibold tabular-nums">{inr(selectedRow.amount)}</div>
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>

      <DetailDrawer
        open={cancelledDrawerOpen}
        onOpenChange={setCancelledDrawerOpen}
        title="Cancelled Gas Consumption"
        description={`Cancelled records: ${cancelledCount} · Cancelled amount: ${inr(data?.cancelled?.totalAmount ?? 0)}`}
        className="sm:w-[760px] sm:max-w-[760px]"
      >
        {(data?.cancelled?.items.length ?? 0) === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No cancelled gas consumption records for the selected filters.
          </div>
        ) : (
          <div className="overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Date</TableHead>
                  <TableHead className="whitespace-nowrap">Department</TableHead>
                  <TableHead className="whitespace-nowrap">Item Name</TableHead>
                  <TableHead className="whitespace-nowrap">Item ID</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Qty</TableHead>
                  <TableHead className="whitespace-nowrap">Unit</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Unit Price</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Amount</TableHead>
                  <TableHead className="whitespace-nowrap">Action Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data!.cancelled.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">{item.date}</TableCell>
                    <TableCell className="whitespace-nowrap">{item.department}</TableCell>
                    <TableCell className="whitespace-nowrap">{item.itemName}</TableCell>
                    <TableCell className="font-mono text-xs">{item.itemId}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(item.qty)}</TableCell>
                    <TableCell className="whitespace-nowrap">{item.unit}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(item.unitPrice)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{inr(item.amount)}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">Cancelled</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DetailDrawer>
    </>
  );
}
