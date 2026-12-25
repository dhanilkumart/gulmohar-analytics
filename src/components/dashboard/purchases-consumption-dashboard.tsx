"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FormDialog, FormField } from "@/components/ui/form-kit";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import { inr } from "@/lib/format";

interface CategoryRow {
  id: string;
  name: string;
  isActive: boolean;
}

interface MonthlyEntryRow {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryActive: boolean;
  month: string;
  amount: number;
  notes: string | null;
  updatedBy: string;
  updatedAt: string;
}

interface PetpoojaPurchaseRow {
  id: string;
  purchaseId: string;
  mrnNo: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  supplierName: string | null;
  supplierId: string | null;
  status: string | null;
  paymentStatus: string | null;
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  deliveryCharge: number | null;
  total: number | null;
}

interface ConsumptionInvoiceRow {
  id: string;
  consumptionInvoiceId: string;
  mrnNo: string | null;
  invoiceDate: string | null;
  sender: string | null;
  receiver: string | null;
  department: string | null;
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  invoiceTotal: number | null;
  paidAmount: number | null;
  balance: number | null;
  lineItemCount: number;
}

interface PurchaseSummaryRow {
  supplierName: string;
  purchaseRecords: number;
  totalPurchaseValue: number;
  activeRecords: number;
  cancelledRecords: number;
  manualRecords?: number;
  importedRecords?: number;
}

interface ConsumptionSummaryRow {
  department: string;
  invoices: number;
  active: number;
  cancelled: number;
  itemLines: number;
  invoiceTotal: number;
  averageInvoice: number;
  manualRecords?: number;
  importedRecords?: number;
}

interface OverviewPayload {
  outletName: string;
  month: string;
  summary: {
    totalPurchases: number;
    totalConsumption: number;
    totalSales: number | null;
    consumptionPercentage: number | null;
    hasSalesData: boolean;
    purchaseEntryCount: number;
    consumptionEntryCount: number;
  };
  categories: CategoryRow[];
  supplierOptions?: string[];
  departmentOptions?: string[];
  purchaseSummary?: PurchaseSummaryRow[];
  cancelledPurchaseValue?: number;
  purchaseSummaryPagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  supplierInvoices?: PetpoojaPurchaseRow[];
  consumptionSummary?: ConsumptionSummaryRow[];
  consumptionSummaryPagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  purchasePagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  petpoojaPurchases?: PetpoojaPurchaseRow[];
  consumptionInvoices?: ConsumptionInvoiceRow[];
  purchases: MonthlyEntryRow[];
  consumptions: MonthlyEntryRow[];
  trends: Array<{ month: string; purchases: number; consumption: number }>;
}

export function PurchasesConsumptionDashboard() {
  const [month] = useState(() => new Date().toISOString().slice(0, 7));
  const [fromDate, setFromDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [toDate, setToDate] = useState(() => {
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  });
  const [draftFromDate, setDraftFromDate] = useState(fromDate);
  const [draftToDate, setDraftToDate] = useState(toDate);
  const [dateError, setDateError] = useState<string | null>(null);
  const [purchasePage, setPurchasePage] = useState(1);
  const [consumptionPage, setConsumptionPage] = useState(1);
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchaseSource, setPurchaseSource] = useState<"all" | "imported" | "manual">("all");
  const [consumptionSearch, setConsumptionSearch] = useState("");
  const [consumptionSource, setConsumptionSource] = useState<"all" | "imported" | "manual">("all");
  const [selectedSupplier, setSelectedSupplier] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [departmentInvoices, setDepartmentInvoices] = useState<ConsumptionInvoiceRow[]>([]);
  const [departmentLoading, setDepartmentLoading] = useState(false);
  const [supplierInvoices, setSupplierInvoices] = useState<PetpoojaPurchaseRow[]>([]);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<PetpoojaPurchaseRow | null>(null);
  const [calcInfoOpen, setCalcInfoOpen] = useState<"purchases" | "consumption" | null>(null);
  const [manualDeleteConfirm, setManualDeleteConfirm] = useState<{
    kind: "purchase" | "consumption";
    id: string;
    label: string;
    date: string;
    amount: number;
  } | null>(null);
  const [syncTarget, setSyncTarget] = useState<"purchases" | "consumption" | "both" | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [entryDialog, setEntryDialog] = useState<{
    open: boolean;
    kind: "purchase" | "consumption";
    editing: MonthlyEntryRow | null;
  }>({ open: false, kind: "purchase", editing: null });
  const [entryForm, setEntryForm] = useState<{
    categoryId?: string;
    supplierName?: string;
    customSupplier?: string;
    department?: string;
    customDepartment?: string;
    itemName?: string;
    transactionDate: string;
    amount: string;
    notes: string;
  }>({
    categoryId: "",
    supplierName: "",
    customSupplier: "",
    department: "",
    customDepartment: "",
    itemName: "",
    transactionDate: "",
    amount: "",
    notes: "",
  });

  const [catDialog, setCatDialog] = useState<{ open: boolean; editing: CategoryRow | null }>({ open: false, editing: null });
  const [catName, setCatName] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&purchasePage=${purchasePage}&consumptionPage=${consumptionPage}&purchaseSearch=${encodeURIComponent(purchaseSearch)}&purchaseSource=${purchaseSource}&consumptionSearch=${encodeURIComponent(consumptionSearch)}&consumptionSource=${consumptionSource}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load data");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load Purchases & Consumption.");
    } finally {
      setLoading(false);
    }
  }, [month, fromDate, toDate, purchasePage, consumptionPage, purchaseSearch, purchaseSource, consumptionSearch, consumptionSource]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function postAction(payload: Record<string, unknown>, successMsg: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/dashboard/purchases-consumption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      toast.success(successMsg);
      await loadData();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save changes.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function deleteEntry(kind: "purchase" | "consumption", id: string) {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/dashboard/purchases-consumption?type=${kind}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to delete entry.");
      toast.success("Entry deleted.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to delete entry.");
    } finally {
      setSaving(false);
    }
  }

  const activeCategories = useMemo(() => (data?.categories ?? []).filter((c) => c.isActive), [data]);
  const filteredPurchases = useMemo(
    () => (data?.purchases ?? []).filter((p) => categoryFilter === "all" || p.categoryId === categoryFilter),
    [data, categoryFilter]
  );
  const filteredConsumptions = useMemo(
    () => (data?.consumptions ?? []).filter((c) => categoryFilter === "all" || c.categoryId === categoryFilter),
    [data, categoryFilter]
  );

  if (loading || !data) {
    return <div className="py-8 text-sm text-muted-foreground">Loading Purchases &amp; Consumption...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="pc-from">From Date</Label>
            <Input
              id="pc-from"
              type="date"
              value={draftFromDate}
              onChange={(e) => {
                setDraftFromDate(e.target.value);
                setDateError(null);
              }}
              className="w-[155px]"
            />
            <Label htmlFor="pc-to">To Date</Label>
            <Input
              id="pc-to"
              type="date"
              value={draftToDate}
              onChange={(e) => {
                setDraftToDate(e.target.value);
                setDateError(null);
              }}
              className="w-[155px]"
            />
            <Button
              size="sm"
              disabled={loading || !draftFromDate || !draftToDate}
              onClick={() => {
                if (draftFromDate > draftToDate) {
                  setDateError("From Date cannot be later than To Date.");
                  return;
                }
                if (draftFromDate === fromDate && draftToDate === toDate) {
                  return;
                }
                setDateError(null);
                setPurchasePage(1);
                setConsumptionPage(1);
                setFromDate(draftFromDate);
                setToDate(draftToDate);
              }}
            >
              {loading ? "Applying..." : "Apply"}
            </Button>
            {dateError ? (
              <span className="text-xs text-destructive">{dateError}</span>
            ) : null}
            <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
          <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
        <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <CardDescription>Total Monthly Purchases</CardDescription>
              <button
                type="button"
                onClick={() => setCalcInfoOpen("purchases")}
                aria-label="How Purchase Value Is Calculated"
                title="How Purchase Value Is Calculated"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Info className="h-4 w-4" />
              </button>
              <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            <CardTitle className="text-2xl">₹{data.summary.totalPurchases.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</CardTitle>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Cancelled Purchase Value:{" "}
              <span className="font-medium tabular-nums">
                {inr(data.cancelledPurchaseValue ?? 0)}
              </span>
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <CardDescription>Total Monthly Consumption</CardDescription>
              <button
                type="button"
                onClick={() => setCalcInfoOpen("consumption")}
                aria-label="How Consumption Value Is Calculated"
                title="How Consumption Value Is Calculated"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Info className="h-4 w-4" />
              </button>
              <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            <CardTitle className="text-2xl text-emerald-700">₹{data.summary.totalConsumption.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Consumption Percentage</CardDescription>
            <CardTitle className="text-2xl">
              {data.summary.consumptionPercentage !== null ? (
                `${data.summary.consumptionPercentage}%`
              ) : (
                <Badge variant="secondary">Missing Sales Data</Badge>
              )}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Monthly Sales ({data.month})</CardDescription>
            <CardTitle className="text-2xl">
              {data.summary.totalSales !== null
                ? `₹${data.summary.totalSales.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : "No sales recorded"}
            </CardTitle>
          </CardHeader>
        </Card>
        <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>

      <Tabs defaultValue="purchases" className="space-y-4">
        <TabsList>
          <TabsTrigger value="purchases">Purchases</TabsTrigger>
          <TabsTrigger value="consumption">Consumption</TabsTrigger>
          <TabsTrigger value="trends">Monthly Trends</TabsTrigger>
          <TabsTrigger value="categories">Shared Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="purchases">
          <Card className="mb-4">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Purchase Summary</CardTitle>
                <CardDescription>
                  Supplier-wise purchase summary for the selected date range. Click a supplier to view invoices.
                </CardDescription>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEntryForm({
                      supplierName: data?.supplierOptions?.[0] ?? "",
                      customSupplier: "",
                      department: "",
                      customDepartment: "",
                      itemName: "",
                      transactionDate: new Date().toISOString().slice(0, 10),
                      amount: "",
                      notes: "",
                    });
                    setEntryDialog({ open: true, kind: "purchase", editing: null });
                  }}
                >
                  Add Purchase
                </Button>
                {false && (<>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={syncTarget !== null}
                  onClick={async () => {
                    setSyncTarget("purchases");
                    setSyncNotice(null);
                    try {
                      const res = await fetch("/api/dashboard/petpooja-inventory/sync", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ target: "purchases", fromDate: "01-11-2026" }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || "Purchase sync failed");
                      const r = json.results?.[0];
                      setSyncNotice(
                        `Purchases synced (${json.fromDate} to ${json.toDate}): ${r?.recordsFetched ?? 0} fetched, ${r?.upsertedCount ?? 0} saved.`
                      );
                      toast.success("Purchases synced successfully");
                      await loadData();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Purchase sync failed");
                    } finally {
                      setSyncTarget(null);
                    }
                  }}
                >
                  {syncTarget === "purchases" ? "Syncing Purchases..." : "Sync Purchases"}
                </Button>
                <Button
                  size="sm"
                  disabled={syncTarget !== null}
                  onClick={async () => {
                    setSyncTarget("both");
                    setSyncNotice(null);
                    try {
                      const res = await fetch("/api/dashboard/petpooja-inventory/sync", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ target: "both", fromDate: "01-11-2026" }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || "Sync failed");
                      const summary = (json.results ?? [])
                        .map((r: { set: string; recordsFetched: number; upsertedCount: number }) => `${r.set}: ${r.upsertedCount}/${r.recordsFetched}`)
                        .join(", ");
                      setSyncNotice(`Synced (${json.fromDate} to ${json.toDate}): ${summary}`);
                      if (json.errors?.length) {
                        toast.warning(`Partial sync: ${json.errors.map((e: { message: string }) => e.message).join("; ")}`);
                      } else {
                        toast.success("Purchases & Consumption Invoices synced");
                      }
                      await loadData();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Sync failed");
                    } finally {
                      setSyncTarget(null);
                    }
                  }}
                >
                  {syncTarget === "both" ? "Syncing Both..." : "Sync Both"}
                </Button>
                </>)}
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Search supplier..."
                  value={purchaseSearch}
                  onChange={(e) => {
                    setPurchaseSearch(e.target.value);
                    setPurchasePage(1);
                  }}
                  className="max-w-xs"
                />
                <Select
                  value={purchaseSource}
                  onValueChange={(v) => {
                    setPurchaseSource(v as "all" | "imported" | "manual");
                    setPurchasePage(1);
                  }}
                >
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="imported">Imported</SelectItem>
                    <SelectItem value="manual">Manual Entry</SelectItem>
                  </SelectContent>
                </Select>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              {syncNotice ? (
                <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                  {syncNotice}
                  <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              ) : null}
              {(data?.purchaseSummary?.length ?? 0) === 0 ? (
                <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No purchase records found for this date range.
                  <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              ) : (
                <>
                  <div className="max-h-[420px] overflow-y-auto">
                    <Table>
                      <TableHeader className="sticky top-0 z-10 bg-card">
                        <TableRow>
                        <TableHead>Supplier Name</TableHead>
                        <TableHead className="text-right">Purchase Records</TableHead>
                        <TableHead className="text-right">Total Purchase Value</TableHead>
                        <TableHead className="text-right">Active Records</TableHead>
                        <TableHead className="text-right">Cancelled Records</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(data?.purchaseSummary ?? []).map((row) => (
                        <TableRow
                          key={row.supplierName}
                          role="button"
                          tabIndex={0}
                          onClick={async () => {
                            setSelectedSupplier(row.supplierName);
                            setSupplierLoading(true);
                            try {
                              const res = await fetch(
                                `/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&supplier=${encodeURIComponent(row.supplierName)}`
                              );
                              const json = await res.json();
                              setSupplierInvoices(json.supplierInvoices ?? []);
                            } finally {
                              setSupplierLoading(false);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              (e.currentTarget as HTMLTableRowElement).click();
                            }
                          }}
                          className="cursor-pointer transition-colors hover:bg-[#f6fbff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <TableCell className="font-medium">{row.supplierName}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.purchaseRecords}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">{inr(row.totalPurchaseValue)}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.activeRecords}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.cancelledRecords}</TableCell>
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {(row.manualRecords ?? 0) > 0 ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete manual purchase for ${row.supplierName}`}
                                title="View & delete manual entry"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  const res = await fetch(
                                    `/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&supplier=${encodeURIComponent(row.supplierName)}`
                                  );
                                  const json = await res.json();
                                  const manual = (json.supplierInvoices ?? []).find(
                                    (inv: { source?: string; id: string }) => inv.source === "manual"
                                  );
                                  if (manual) {
                                    setManualDeleteConfirm({
                                      kind: "purchase",
                                      id: manual.id,
                                      label: row.supplierName,
                                      date: manual.invoiceDate ?? "",
                                      amount: manual.total ?? 0,
                                    });
                                  } else {
                                    toast.error("No deletable manual purchase entry found.");
                                  }
                                }}
                                className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                    <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                  <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-card pt-3 text-xs text-muted-foreground">
                    <span>
                      Total suppliers: {data?.purchaseSummaryPagination?.totalCount ?? data?.purchaseSummary?.length ?? 0}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={purchasePage <= 1}
                        onClick={() => setPurchasePage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {data?.purchaseSummaryPagination?.page ?? purchasePage} of {data?.purchaseSummaryPagination?.totalPages ?? 1}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={purchasePage >= (data?.purchaseSummaryPagination?.totalPages ?? 1)}
                        onClick={() => setPurchasePage((p) => p + 1)}
                      >
                        Next
                      </Button>
                      <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                    <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consumption">
          <Card className="mb-4">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Consumption Summary</CardTitle>
                <CardDescription>
                  Department-wise consumption summary for the selected date range. Click a department to view invoices.
                </CardDescription>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEntryForm({
                      supplierName: "",
                      customSupplier: "",
                      department: data?.departmentOptions?.[0] ?? "",
                      customDepartment: "",
                      itemName: "",
                      transactionDate: new Date().toISOString().slice(0, 10),
                      amount: "",
                      notes: "",
                    });
                    setEntryDialog({ open: true, kind: "consumption", editing: null });
                  }}
                >
                  Add Consumption
                </Button>
                {false && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={syncTarget !== null}
                onClick={async () => {
                  setSyncTarget("consumption");
                  setSyncNotice(null);
                  try {
                    const res = await fetch("/api/dashboard/petpooja-inventory/sync", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ target: "consumption", fromDate: "01-11-2026" }),
                    });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json.error || "Consumption sync failed");
                    const r = json.results?.[0];
                    setSyncNotice(
                      `Consumption Invoices synced (${json.fromDate} to ${json.toDate}): ${r?.recordsFetched ?? 0} fetched, ${r?.upsertedCount ?? 0} saved.`
                    );
                    toast.success("Consumption Invoices synced successfully");
                    await loadData();
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Consumption sync failed");
                  } finally {
                    setSyncTarget(null);
                  }
                }}
              >
                {syncTarget === "consumption" ? "Syncing Consumption..." : "Sync Consumption Invoices"}
              </Button>
                )}
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Search department..."
                  value={consumptionSearch}
                  onChange={(e) => {
                    setConsumptionSearch(e.target.value);
                    setConsumptionPage(1);
                  }}
                  className="max-w-xs"
                />
                <Select
                  value={consumptionSource}
                  onValueChange={(v) => {
                    setConsumptionSource(v as "all" | "imported" | "manual");
                    setConsumptionPage(1);
                  }}
                >
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="imported">Imported</SelectItem>
                    <SelectItem value="manual">Manual Entry</SelectItem>
                  </SelectContent>
                </Select>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              {(data?.consumptionSummary?.length ?? 0) === 0 ? (
                <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No consumption records found for this date range.
                  <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              ) : (
                <>
                  <div className="max-h-[420px] overflow-y-auto">
                    <Table>
                      <TableHeader className="sticky top-0 z-10 bg-card">
                        <TableRow>
                        <TableHead>Department</TableHead>
                        <TableHead className="text-right">Invoices</TableHead>
                        <TableHead className="text-right">Active</TableHead>
                        <TableHead className="text-right">Cancelled</TableHead>
                        <TableHead className="text-right">Item Lines</TableHead>
                        <TableHead className="text-right">Invoice Total (₹)</TableHead>
                        <TableHead className="text-right">Average Invoice (₹)</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(data?.consumptionSummary ?? []).map((row) => (
                        <TableRow
                          key={row.department}
                          role="button"
                          tabIndex={0}
                          onClick={async () => {
                            setSelectedDepartment(row.department);
                            setDepartmentLoading(true);
                            try {
                              const res = await fetch(
                                `/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&department=${encodeURIComponent(row.department)}`
                              );
                              const json = await res.json();
                              setDepartmentInvoices(json.departmentInvoices ?? []);
                            } finally {
                              setDepartmentLoading(false);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              (e.currentTarget as HTMLTableRowElement).click();
                            }
                          }}
                          className="cursor-pointer transition-colors hover:bg-[#f6fbff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <TableCell className="font-medium">{row.department}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.invoices}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.active}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.cancelled}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.itemLines}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">{inr(row.invoiceTotal)}</TableCell>
                          <TableCell className="text-right tabular-nums">{inr(row.averageInvoice)}</TableCell>
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {(row.manualRecords ?? 0) > 0 ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete manual consumption for ${row.department}`}
                                title="View & delete manual entry"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  const res = await fetch(
                                    `/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&department=${encodeURIComponent(row.department)}`
                                  );
                                  const json = await res.json();
                                  const manual = (json.departmentInvoices ?? []).find(
                                    (inv: { source?: string; id: string }) => inv.source === "manual"
                                  );
                                  if (manual) {
                                    setManualDeleteConfirm({
                                      kind: "consumption",
                                      id: manual.id,
                                      label: row.department,
                                      date: manual.invoiceDate ?? "",
                                      amount: manual.invoiceTotal ?? 0,
                                    });
                                  } else {
                                    toast.error("No deletable manual consumption entry found.");
                                  }
                                }}
                                className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span>
                      Total departments: {data?.consumptionSummaryPagination?.totalCount ?? data?.consumptionSummary?.length ?? 0}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={consumptionPage <= 1}
                        onClick={() => setConsumptionPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {data?.consumptionSummaryPagination?.page ?? consumptionPage} of {data?.consumptionSummaryPagination?.totalPages ?? 1}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={consumptionPage >= (data?.consumptionSummaryPagination?.totalPages ?? 1)}
                        onClick={() => setConsumptionPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                      <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                    <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                  <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Monthly Consumption ({data.month})</CardTitle>
                <CardDescription>Recorded directly as monetary amounts per category.</CardDescription>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <Button
                onClick={() => {
                  setEntryForm({ categoryId: activeCategories[0]?.id ?? "", transactionDate: new Date().toISOString().slice(0, 10), amount: "", notes: "" });
                  setEntryDialog({ open: true, kind: "consumption", editing: null });
                }}
              >
                Add Consumption
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>Updated By</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredConsumptions.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{c.month.slice(0, 10)}</TableCell>
                      <TableCell className="font-medium">{c.categoryName}</TableCell>
                      <TableCell>₹{c.amount.toFixed(2)}</TableCell>
                      <TableCell>{c.notes ?? "—"}</TableCell>
                      <TableCell>{c.updatedBy}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEntryForm({ categoryId: c.categoryId, transactionDate: c.month.slice(0, 10), amount: String(c.amount), notes: c.notes ?? "" });
                            setEntryDialog({ open: true, kind: "consumption", editing: c });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={saving}
                          onClick={() => void deleteEntry("consumption", c.id)}
                        >
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredConsumptions.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No consumption entries for {data.month}.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Purchases vs. Consumption</CardTitle>
              <CardDescription>Historical monthly comparison</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Month</TableHead>
                    <TableHead>Total Purchases</TableHead>
                    <TableHead>Total Consumption</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.trends.map((t) => (
                    <TableRow key={t.month}>
                      <TableCell className="font-medium">{t.month}</TableCell>
                      <TableCell>₹{t.purchases.toFixed(2)}</TableCell>
                      <TableCell>₹{t.consumption.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  {data.trends.length === 0 && (
                    <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-6">No historical entries yet.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Shared Purchase &amp; Consumption Categories</CardTitle>
                <CardDescription>Deactivating a category preserves historical entries.</CardDescription>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <Button onClick={() => { setCatName(""); setCatDialog({ open: true, editing: null }); }}>Add Category</Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.categories.map((cat) => (
                    <TableRow key={cat.id}>
                      <TableCell className="font-medium">{cat.name}</TableCell>
                      <TableCell><Badge variant={cat.isActive ? "default" : "secondary"}>{cat.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => { setCatName(cat.name); setCatDialog({ open: true, editing: cat }); }}>Edit</Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={saving}
                          onClick={() => void postAction({ action: "update_category", id: cat.id, isActive: !cat.isActive }, cat.isActive ? "Category deactivated." : "Category activated.")}
                        >
                          {cat.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={entryDialog.open}
        onOpenChange={(open) => setEntryDialog((s) => ({ ...s, open }))}
        title={`${entryDialog.editing ? "Edit" : "Add"} ${entryDialog.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description="Daily category-wise transaction entry."
        saving={saving}
        onCancel={() => setEntryDialog((s) => ({ ...s, open: false }))}
        onSubmit={async () => {
          const action = entryDialog.editing
            ? entryDialog.kind === "purchase" ? "update_purchase" : "update_consumption"
            : entryDialog.kind === "purchase" ? "create_purchase" : "create_consumption";
          const ok = await postAction(
            { action, id: entryDialog.editing?.id, ...entryForm },
            "Entry saved."
          );
          if (ok) setEntryDialog((s) => ({ ...s, open: false }));
        }}
      >
        {!entryDialog.editing && (
          <>
            <FormField label="Category" required>
              <Select value={entryForm.categoryId} onValueChange={(v) => setEntryForm({ ...entryForm, categoryId: v })}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>{activeCategories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Transaction Date" required>
              <Input type="date" value={entryForm.transactionDate} onChange={(e) => setEntryForm({ ...entryForm, transactionDate: e.target.value })} />
            </FormField>
          </>
        )}
        <FormField label="Amount (₹)" required>
          <Input type="number" min="0" step="0.01" value={entryForm.amount} onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })} />
        </FormField>
        <FormField label="Notes (optional)">
          <Input value={entryForm.notes} onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })} />
        </FormField>
      </FormDialog>

      <FormDialog
        open={catDialog.open}
        onOpenChange={(open) => setCatDialog((s) => ({ ...s, open }))}
        title={catDialog.editing ? "Edit Category" : "Add Category"}
        saving={saving}
        onCancel={() => setCatDialog({ open: false, editing: null })}
        onSubmit={async () => {
          const ok = await postAction(
            catDialog.editing
              ? { action: "update_category", id: catDialog.editing.id, name: catName }
              : { action: "create_category", name: catName },
            "Category saved."
          );
          if (ok) setCatDialog({ open: false, editing: null });
        }}
      >
        <FormField label="Category Name" required>
          <Input value={catName} onChange={(e) => setCatName(e.target.value)} />
        </FormField>
      </FormDialog>

      <DetailDrawer
        open={calcInfoOpen !== null}
        onOpenChange={(open) => {
          if (!open) setCalcInfoOpen(null);
        }}
        title={calcInfoOpen === "purchases" ? "How Purchase Value Is Calculated" : "How Consumption Value Is Calculated"}
        description={`Calculation rules for ${month}`}
      >
        {calcInfoOpen === "purchases" ? (
          <div className="space-y-4 text-sm text-muted-foreground">
            <ul className="list-disc space-y-2 pl-5">
              <li>The main purchase total includes only active/non-cancelled purchase invoices.</li>
              <li>Cancelled purchase invoices are excluded from the main total.</li>
              <li>Cancelled invoices remain available in supplier records and invoice details.</li>
              <li>Their total value is displayed separately as Cancelled Purchase Value.</li>
              <li>Purchase Records counts both active and cancelled invoices.</li>
              <li>Active Records and Cancelled Records are shown separately.</li>
            </ul>
            <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs text-foreground">
              <div><strong>Purchase Total</strong> = Sum of non-cancelled purchase invoice totals.</div>
              <div><strong>Cancelled Purchase Value</strong> = Sum of cancelled purchase invoice totals.</div>
              <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
        ) : (
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Source: Consumption Invoices, separate from customer POS Sales.</li>
            <li>Aggregates persisted invoice totals for the selected date range by invoice date.</li>
            <li>All synced Consumption Invoices in the selected month are included in the total and department-wise average.</li>
          </ul>
        )}
      </DetailDrawer>

      <DetailDrawer
        open={selectedDepartment !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedDepartment(null);
        }}
        title={selectedDepartment ?? "Department Consumption Invoices"}
        description={`Consumption invoices for ${month}`}
      >
        {departmentLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading invoices...</div>
        ) : departmentInvoices.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">No invoices found.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice ID</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Lines</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departmentInvoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.consumptionInvoiceId}</TableCell>
                  <TableCell>{inv.invoiceDate ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{inv.lineItemCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{inv.invoiceTotal !== null ? inr(inv.invoiceTotal) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DetailDrawer>

      <DetailDrawer
        open={selectedSupplier !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSupplier(null);
        }}
        title={selectedSupplier ?? "Supplier Invoices"}
        description={`Purchase invoices for ${month}`}
      >
        {supplierLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading invoices...</div>
        ) : supplierInvoices.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">No invoices found.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No.</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {supplierInvoices.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => setSelectedPurchase(inv)}
                >
                  <TableCell className="font-medium">{inv.invoiceNumber || inv.purchaseId}</TableCell>
                  <TableCell>{inv.invoiceDate ?? "—"}</TableCell>
                  <TableCell>{inv.status ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{inv.total !== null ? inr(inv.total) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DetailDrawer>

      <DetailDrawer
        open={selectedPurchase !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPurchase(null);
        }}
        title={selectedPurchase ? `Invoice ${selectedPurchase.invoiceNumber || selectedPurchase.purchaseId}` : ""}
        description={selectedPurchase?.supplierName ?? "Purchase Invoice"}
      >
        {selectedPurchase ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">Purchase ID</div>
                <div className="mt-1 font-medium">{selectedPurchase.purchaseId}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">MRN No.</div>
                <div className="mt-1 font-medium">{selectedPurchase.mrnNo ?? "—"}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">Invoice Date</div>
                <div className="mt-1 font-medium">{selectedPurchase.invoiceDate ?? "—"}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">Supplier ID</div>
                <div className="mt-1 font-medium">{selectedPurchase.supplierId ?? "—"}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">Status</div>
                <div className="mt-1 font-medium">{selectedPurchase.status ?? "—"}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">Payment Status</div>
                <div className="mt-1 font-medium">{selectedPurchase.paymentStatus ?? "—"}</div>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{selectedPurchase.subtotal !== null ? inr(selectedPurchase.subtotal) : "—"}</span>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span className="tabular-nums">{selectedPurchase.tax !== null ? inr(selectedPurchase.tax) : "—"}</span>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span className="tabular-nums">{selectedPurchase.discount !== null ? inr(selectedPurchase.discount) : "—"}</span>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Charge</span>
                <span className="tabular-nums">{selectedPurchase.deliveryCharge !== null ? inr(selectedPurchase.deliveryCharge) : "—"}</span>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <div className="flex justify-between border-t border-border/60 pt-2 font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{selectedPurchase.total !== null ? inr(selectedPurchase.total) : "—"}</span>
                <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
              <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
            <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
        ) : null}
      </DetailDrawer>
      <FormDialog
        open={manualDeleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setManualDeleteConfirm(null);
        }}
        title={`Delete Manual ${manualDeleteConfirm?.kind === "purchase" ? "Purchase" : "Consumption"} Entry`}
        description={
          manualDeleteConfirm
            ? `Permanently delete ${manualDeleteConfirm.label} (${manualDeleteConfirm.date}, ${inr(manualDeleteConfirm.amount)})? This action cannot be undone.`
            : ""
        }
        submitLabel="Delete Permanently"
        saving={saving}
        onCancel={() => setManualDeleteConfirm(null)}
        onSubmit={async () => {
          if (!manualDeleteConfirm) return;
          await deleteEntry(manualDeleteConfirm.kind, manualDeleteConfirm.id);
          setManualDeleteConfirm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          This will permanently remove the manual entry from the database while preserving the deletion record in Activity Log.
        </p>
      </FormDialog>
    </div>
  );
}

