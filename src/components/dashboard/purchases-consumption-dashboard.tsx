"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  purchases: MonthlyEntryRow[];
  consumptions: MonthlyEntryRow[];
  trends: Array<{ month: string; purchases: number; consumption: number }>;
}

export function PurchasesConsumptionDashboard() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [entryDialog, setEntryDialog] = useState<{
    open: boolean;
    kind: "purchase" | "consumption";
    editing: MonthlyEntryRow | null;
  }>({ open: false, kind: "purchase", editing: null });
  const [entryForm, setEntryForm] = useState({ categoryId: "", transactionDate: "", amount: "", notes: "" });

  const [catDialog, setCatDialog] = useState<{ open: boolean; editing: CategoryRow | null }>({ open: false, editing: null });
  const [catName, setCatName] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/purchases-consumption?month=${encodeURIComponent(month)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load data");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load Purchases & Consumption.");
    } finally {
      setLoading(false);
    }
  }, [month]);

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
          <div className="flex items-center gap-2">
            <Label htmlFor="pc-month">Month</Label>
            <Input id="pc-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[170px]" />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="All Categories" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Monthly Purchases</CardDescription>
            <CardTitle className="text-2xl">₹{data.summary.totalPurchases.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Monthly Consumption</CardDescription>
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
      </div>

      <Tabs defaultValue="purchases" className="space-y-4">
        <TabsList>
          <TabsTrigger value="purchases">Purchases</TabsTrigger>
          <TabsTrigger value="consumption">Consumption</TabsTrigger>
          <TabsTrigger value="trends">Monthly Trends</TabsTrigger>
          <TabsTrigger value="categories">Shared Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="purchases">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Purchases ({data.month})</CardTitle>
                <CardDescription>Individual daily purchase entries.</CardDescription>
              </div>
              <Button
                onClick={() => {
                  setEntryForm({ categoryId: activeCategories[0]?.id ?? "", transactionDate: new Date().toISOString().slice(0, 10), amount: "", notes: "" });
                  setEntryDialog({ open: true, kind: "purchase", editing: null });
                }}
              >
                Add Purchase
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
                  {filteredPurchases.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.month.slice(0, 10)}</TableCell>
                      <TableCell className="font-medium">{p.categoryName}</TableCell>
                      <TableCell>₹{p.amount.toFixed(2)}</TableCell>
                      <TableCell>{p.notes ?? "—"}</TableCell>
                      <TableCell>{p.updatedBy}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEntryForm({ categoryId: p.categoryId, transactionDate: p.month.slice(0, 10), amount: String(p.amount), notes: p.notes ?? "" });
                            setEntryDialog({ open: true, kind: "purchase", editing: p });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={saving}
                          onClick={() => void deleteEntry("purchase", p.id)}
                        >
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredPurchases.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No purchase entries for {data.month}.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consumption">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Monthly Consumption ({data.month})</CardTitle>
                <CardDescription>Recorded directly as monetary amounts per category.</CardDescription>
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
    </div>
  );
}

