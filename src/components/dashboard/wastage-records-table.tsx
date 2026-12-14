"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/dashboard/ui-kit";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { RecordActions } from "@/components/dashboard/record-actions";
import { RecordDetailDialog } from "@/components/dashboard/record-detail-dialog";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { WastageFormDialog, type PreparationItemOption, type DepartmentOption, type ReasonOption } from "@/components/dashboard/wastage-form-dialog";
import { inr, num } from "@/lib/format";
import { formatDisplayDate } from "@/lib/utils/date";
import { aggregateWastageAnalytics, toDisplayWastageQuantity } from "@/lib/analytics/wastage-register";

export interface WastageRecordItem {
  id: string;
  date: string;
  session?: string | null;
  itemId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  wastedQuantity: number;
  unitCost: number | null;
  estimatedCost: number | null;
  reason: string;
  notes: string;
  outletId: string;
  outletCode: string;
  departmentId: string | null;
  departmentName: string | null;
  recordedBy: string;
}

export function WastageRecordsSection({
  preparationItems,
  departments,
  reasons = [],
  onRecordChange,
}: {
  preparationItems: PreparationItemOption[];
  departments: DepartmentOption[];
  reasons?: ReasonOption[];
  onRecordChange?: () => void;
}) {

  const [records, setRecords] = useState<WastageRecordItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WastageRecordItem | null>(null);
  const [viewing, setViewing] = useState<WastageRecordItem | null>(null);
  const [deleting, setDeleting] = useState<WastageRecordItem | null>(null);
  const [viewMode, setViewMode] = useState<"daily" | "consolidated">("daily");
  const [sessionFilter, setSessionFilter] = useState<string>("all");

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/dashboard/wastage`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.records)) {
          setRecords(json.records);
        }
      }
    } catch (err) {
      console.error("Failed to fetch wastage records:", err);
      toast.error("Failed to load records from database");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleSave = () => {
    toast.success(editing ? "Wastage record updated" : "Wastage record saved");
    fetchRecords();
    onRecordChange?.();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/dashboard/wastage?id=${encodeURIComponent(deleting.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete record");
        return;
      }
      toast.success("Wastage record deleted");
      fetchRecords();
      onRecordChange?.();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete record");
    } finally {
      setDeleting(null);
    }
  };

  const columns: Column<WastageRecordItem>[] = [
    {
      key: "sno",
      header: "S.No",
      cell: (r) => <span className="text-muted-foreground">{records.indexOf(r) + 1}</span>,
    },
    {
      key: "date",
      header: "Date",
      cell: (r) => <span className="font-medium text-foreground">{formatDisplayDate(r.date)}</span>,
      sortValue: (r) => r.date,
    },
    {
      key: "session",
      header: "Session",
      cell: (r) => <StatusBadge tone="neutral">{r.session || "—"}</StatusBadge>,
      sortValue: (r) => r.session || "",
    },
    {
      key: "item",
      header: "Item",
      cell: (r) => <span className="font-medium text-foreground">{r.itemName}</span>,
      sortValue: (r) => r.itemName,
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "right",
      cell: (r) => {
        const converted = toDisplayWastageQuantity(r.wastedQuantity, r.unit);
        return <span className="font-semibold text-foreground">{num(converted.quantity)}</span>;
      },
      sortValue: (r) => r.wastedQuantity,
    },
    {
      key: "unit",
      header: "Unit",
      cell: (r) => {
        const converted = toDisplayWastageQuantity(r.wastedQuantity, r.unit);
        return <span className="text-muted-foreground">{converted.unit}</span>;
      },
      sortValue: (r) => r.unit,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (r) => (
        <RecordActions
          label={r.itemName}
          onView={() => setViewing(r)}
          onEdit={() => {
            setEditing(r);
            setFormOpen(true);
          }}
          onDelete={() => setDeleting(r)}
        />
      ),
    },
  ];

  return (
    <>
    <Card className="rounded-2xl border-border/70 bg-card shadow-sm">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Wastage Register</CardTitle>
            <CardDescription>
              Daily register grouped by date & session, or consolidated item-wise totals.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border border-border bg-card p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("daily")}
                className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === "daily" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Daily Register
              </button>
              <button
                type="button"
                onClick={() => setViewMode("consolidated")}
                className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === "consolidated" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Consolidated Report
              </button>
            </div>
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground"
              aria-label="Filter by session"
            >
              <option value="all">All Sessions</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Dinner">Dinner</option>
            </select>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Record Wastage
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>

      {viewMode === "daily" ? (
        <DataTable
          rows={records.filter((r) => sessionFilter === "all" || r.session === sessionFilter)}
          columns={columns}
          searchKeys={(r: WastageRecordItem) =>
            `${r.itemName} ${r.itemCode} ${r.session || ""} ${r.date}`
          }
          loading={loading}
          emptyMessage="No wastage records logged for this outlet and period."
        />
      ) : (
        <DataTable
          rows={aggregateWastageAnalytics(
            records
              .filter((r) => sessionFilter === "all" || r.session === sessionFilter)
              .map((r) => ({
                itemId: r.itemId,
                itemName: r.itemName,
                rawUnit: r.unit,
                wastedQuantity: r.wastedQuantity,
              }))
          ).consolidated}
          columns={[
            {
              key: "sno",
              header: "S.No",
              cell: (row) => <span className="text-muted-foreground">{row.itemName ? "•" : ""}</span>,
            },
            {
              key: "itemName",
              header: "Item",
              cell: (row) => <span className="font-medium text-foreground">{row.itemName}</span>,
              sortValue: (row) => row.itemName,
            },
            {
              key: "totalQuantity",
              header: "Total Quantity",
              align: "right",
              cell: (row) => <span className="font-semibold text-foreground">{num(row.totalQuantity)}</span>,
              sortValue: (row) => row.totalQuantity,
            },
            {
              key: "unit",
              header: "Unit",
              cell: (row) => <span className="text-muted-foreground">{row.unit}</span>,
              sortValue: (row) => row.unit,
            },
          ]}
          searchKeys={(row) => `${row.itemName} ${row.unit}`}
          loading={loading}
          emptyMessage="No consolidated wastage records for this period."
        />
      )}
      </CardContent>
    </Card>

      <WastageFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        preparationItems={preparationItems}
        departments={departments}
        reasons={reasons}
        onSave={handleSave}
      />

      {viewing && (
        <RecordDetailDialog
          open={Boolean(viewing)}
          onOpenChange={(open) => !open && setViewing(null)}
          title="Wastage Record Details"
          description={`Recorded on ${viewing.date}`}
          fields={[
            { label: "Date", value: viewing.date },
            { label: "Preparation Item", value: `${viewing.itemName} (${viewing.itemCode})` },
            { label: "Wasted Quantity", value: `${num(viewing.wastedQuantity)} ${viewing.unit}` },
            { label: "Unit Cost", value: viewing.unitCost !== null ? inr(viewing.unitCost) : "Unconfigured" },
            { label: "Estimated Total Cost", value: viewing.estimatedCost !== null ? inr(viewing.estimatedCost) : "Uncalculated" },
            { label: "Reason", value: viewing.reason },
            { label: "Section / Department", value: viewing.departmentName || "Kitchen" },
            { label: "Recorded By", value: viewing.recordedBy },
            { label: "Notes", value: viewing.notes || "None" },
          ]}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open={Boolean(deleting)}
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete Wastage Record"
          description={`Are you sure you want to delete the record of ${deleting.wastedQuantity} ${deleting.unit} wasted of ${deleting.itemName}?`}
          confirmLabel="Delete Record"
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
