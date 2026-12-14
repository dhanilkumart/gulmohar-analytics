"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MetricCard } from "@/components/dashboard/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inr, num } from "@/lib/format";
import { formatDisplayDate } from "@/lib/utils/date";
import {
  MappingDialog,
  type MappingCategoryOption,
  type MappingProductOption,
  type MappingRowItem,
} from "@/components/dashboard/mapping-dialog";
import { AlertTriangle, CheckCircle2, Link2, PackageSearch, RefreshCw } from "lucide-react";

interface MappingResponse {
  outlet: { id: string; code: string; name: string };
  summary: {
    total: number;
    unmapped: number;
    costMissing: number;
    complete: number;
  };
  items: MappingRowItem[];
  products: MappingProductOption[];
  categories: MappingCategoryOption[];
}

export function MappingDashboard() {
  const [data, setData] = useState<MappingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [menuTypeFilter, setMenuTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [editingItem, setEditingItem] = useState<MappingRowItem | null>(null);
  const [reprocessingKey, setReprocessingKey] = useState<string | null>(null);

  const fetchMapping = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (menuTypeFilter !== "all") params.set("menuType", menuTypeFilter);
      if (search.trim()) params.set("search", search.trim());
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const res = await fetch(`/api/dashboard/mapping?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load mapping data");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load mapping data");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, menuTypeFilter, search, fromDate, toDate]);

  useEffect(() => {
    void fetchMapping();
  }, [fetchMapping]);

  const handleRetryReprocess = async (row: MappingRowItem) => {
    if (!row.productId) return;
    setReprocessingKey(row.key);
    try {
      const res = await fetch("/api/dashboard/mapping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reprocess",
          productId: row.productId,
          sourceItemCode: row.petpoojaItemCode,
          sourceItemName: row.itemName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Reprocessing failed");
      toast.success(`Reprocessed ${json.reprocessResult?.updatedCount ?? 0} historical rows`);
      void fetchMapping();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reprocessing failed");
    } finally {
      setReprocessingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Sales Items"
          value={data ? num(data.summary.total) : "—"}
          icon={PackageSearch}
        />
        <MetricCard
          label="Unmapped"
          value={data ? num(data.summary.unmapped) : "—"}
          icon={AlertTriangle}
        />
        <MetricCard
          label="Cost Missing"
          value={data ? num(data.summary.costMissing) : "—"}
          icon={Link2}
        />
        <MetricCard
          label="Complete"
          value={data ? num(data.summary.complete) : "—"}
          icon={CheckCircle2}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <Input
          placeholder="Search product name or Petpooja code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-64"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="issues">All Issues</SelectItem>
            <SelectItem value="unmapped">Unmapped</SelectItem>
            <SelectItem value="cost_missing">Cost Missing</SelectItem>
            <SelectItem value="complete">Complete</SelectItem>
          </SelectContent>
        </Select>
        <Select value={menuTypeFilter} onValueChange={setMenuTypeFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Variant" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Variants</SelectItem>
            <SelectItem value="NORMAL">Normal</SelectItem>
            <SelectItem value="DELIVERY">Delivery</SelectItem>
            <SelectItem value="TAKEAWAY">Takeaway</SelectItem>
            <SelectItem value="UNMAPPED">Unmapped</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="w-36"
          aria-label="From date"
        />
        <Input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="w-36"
          aria-label="To date"
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product / Item Name</TableHead>
              <TableHead>Petpooja Code</TableHead>
              <TableHead>Internal Code</TableHead>
              <TableHead className="text-right">Sales Qty</TableHead>
              <TableHead className="text-right">Transactions</TableHead>
              <TableHead>Mapping Status</TableHead>
              <TableHead>Issue / Reason</TableHead>
              <TableHead>Material Cost</TableHead>
              <TableHead>Last Sold</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                  Loading mapping records...
                </TableCell>
              </TableRow>
            ) : !data || data.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                  No sales items found matching the current filters.
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((row) => (
                <TableRow key={row.key}>
                  <TableCell className="font-medium">{row.itemName}</TableCell>
                  <TableCell>{row.petpoojaItemCode || "—"}</TableCell>
                  <TableCell>{row.productCode || "—"}</TableCell>
                  <TableCell className="text-right">{num(row.salesQuantity)}</TableCell>
                  <TableCell className="text-right">{num(row.transactionCount)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.mappingStatus === "COMPLETE"
                          ? "default"
                          : row.mappingStatus === "COST_MISSING"
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {row.mappingStatus === "COMPLETE"
                        ? "Complete"
                        : row.mappingStatus === "COST_MISSING"
                        ? "Cost Missing"
                        : "Unmapped"}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground" title={row.issueReason}>
                    {row.issueReason}
                  </TableCell>
                  <TableCell>
                    {row.materialCostPerServing !== null ? inr(row.materialCostPerServing) : "Missing"}
                  </TableCell>
                  <TableCell>{formatDisplayDate(row.lastSoldDate)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {row.unmappedRowsCount > 0 && row.productId && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reprocessingKey === row.key}
                          onClick={() => handleRetryReprocess(row)}
                        >
                          <RefreshCw className="mr-1 h-3.5 w-3.5" />
                          Retry
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setEditingItem(row)}>
                        {row.productId ? "Edit" : "Map"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <MappingDialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
        item={editingItem}
        products={data?.products ?? []}
        categories={data?.categories ?? []}
        onSuccess={fetchMapping}
      />
    </div>
  );
}
