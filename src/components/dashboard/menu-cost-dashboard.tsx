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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface MenuItemRow {
  id: string;
  name: string;
  productCode: string;
  menuType?: string;
  categoryId: string;
  categoryName: string | null;
  sellingPrice: number;
  unit: string;
  notes: string | null;
  isActive: boolean;
  petpoojaItemId: string | null;
  currentCost: number | null;
}

interface CategoryRow {
  id: string;
  categoryCode: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  dishCount: number;
}

interface UnmatchedPosItem {
  itemName: string;
  orderLineCount: number;
  totalQuantity: number;
}

interface CostHistoryRow {
  id: string;
  productId: string;
  dishName: string;
  productCode: string;
  previousCost: number | null;
  newCost: number;
  effectiveFrom: string;
  recordedAt: string;
  recordedBy: string;
  notes: string | null;
}

interface MenuCostPayload {
  outletName: string;
  summary: {
    totalMenuItems: number;
    activeMenuItems: number;
    inactiveMenuItems: number;
    itemsMatchedWithPetpooja: number;
    itemsNeedingMatching: number;
    dishesWithCostAdded: number;
    dishesMissingCost: number;
    itemsWithoutCategory: number;
  };
  menuItems: MenuItemRow[];
  categories: CategoryRow[];
  unmatchedPosItems: UnmatchedPosItem[];
  costHistory: CostHistoryRow[];
}

export function MenuCostDashboard() {
  const [data, setData] = useState<MenuCostPayload | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [itemSearch, setItemSearch] = useState("");
  const [costingSearch, setCostingSearch] = useState("");
  const [costingSort, setCostingSort] = useState<{
    key: "name" | "category" | "sellingPrice" | "currentCost";
    dir: "asc" | "desc";
  } | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [historySearch, setHistorySearch] = useState("");
  const [posSearch, setPosSearch] = useState("");

  // Dialogs
  const [itemDialog, setItemDialog] = useState<{ open: boolean; editing: MenuItemRow | null }>({ open: false, editing: null });
  const [itemForm, setItemForm] = useState({ name: "", categoryId: "", sellingPrice: "", unit: "portion", petpoojaItemId: "", notes: "", isActive: true });

  const [catDialog, setCatDialog] = useState<{ open: boolean; editing: CategoryRow | null }>({ open: false, editing: null });
  const [catForm, setCatForm] = useState({ name: "", categoryCode: "", isActive: true });

  const [costDialog, setCostDialog] = useState<{ open: boolean; item: MenuItemRow | null }>({ open: false, item: null });
  const [costForm, setCostForm] = useState({ materialCost: "", effectiveFrom: new Date().toISOString().slice(0, 10), notes: "" });

  const [matchDialog, setMatchDialog] = useState<{ open: boolean; posItemName: string | null }>({ open: false, posItemName: null });
  const [matchForm, setMatchForm] = useState({ productId: "", petpoojaItemId: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard/menu-cost");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load data");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load Menu & Cost Management.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function postAction(payload: Record<string, unknown>, successMsg: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/dashboard/menu-cost", {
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

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = itemSearch.trim().toLowerCase();
    return data.menuItems.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !item.productCode.toLowerCase().includes(q)) return false;
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) return false;
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      return true;
    });
  }, [data, itemSearch, categoryFilter, statusFilter]);

  const filteredPosItems = useMemo(() => {
    if (!data) return [];
    const q = posSearch.trim().toLowerCase();
    return data.unmatchedPosItems.filter((p) => !q || p.itemName.toLowerCase().includes(q));
  }, [data, posSearch]);

  const filteredCostingItems = useMemo(() => {
    if (!data) return [];
    const q = costingSearch.trim().toLowerCase();
    const list = q ? data.menuItems.filter((item) => item.name.toLowerCase().includes(q)) : [...data.menuItems];

    if (!costingSort) {
      return list.sort((a, b) => {
        const aMissing = a.currentCost === null ? 0 : 1;
        const bMissing = b.currentCost === null ? 0 : 1;
        if (aMissing !== bMissing) return aMissing - bMissing;
        return a.name.localeCompare(b.name);
      });
    }

    const dir = costingSort.dir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      switch (costingSort.key) {
        case "name":
          return a.name.localeCompare(b.name) * dir;
        case "category":
          return (a.categoryName ?? "").localeCompare(b.categoryName ?? "") * dir;
        case "sellingPrice":
          return (a.sellingPrice - b.sellingPrice) * dir;
        case "currentCost": {
          if (a.currentCost === null && b.currentCost === null) return 0;
          if (a.currentCost === null) return 1 * dir;
          if (b.currentCost === null) return -1 * dir;
          return (a.currentCost - b.currentCost) * dir;
        }
      }
    });
  }, [data, costingSearch, costingSort]);

  const toggleCostingSort = (key: "name" | "category" | "sellingPrice" | "currentCost") => {
    setCostingSort((prev) =>
      prev && prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const filteredHistory = useMemo(() => {
    if (!data) return [];
    const q = historySearch.trim().toLowerCase();
    return data.costHistory.filter((h) => !q || h.dishName.toLowerCase().includes(q));
  }, [data, historySearch]);

  if (loading || !data) {
    return <div className="py-8 text-sm text-muted-foreground">Loading Menu & Cost Management...</div>;
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="menu-items">Menu Items</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="petpooja-mapping">Petpooja Mapping</TabsTrigger>
          <TabsTrigger value="dish-costing">Dish Costing</TabsTrigger>
          <TabsTrigger value="cost-history">Cost History</TabsTrigger>
          <TabsTrigger value="day-special-dish">Day Special Dish</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
            <Card><CardHeader className="pb-2"><CardDescription>Total Menu Items</CardDescription><CardTitle className="text-2xl">{data.summary.totalMenuItems}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-2"><CardDescription>Active Menu Items</CardDescription><CardTitle className="text-2xl text-emerald-700">{data.summary.activeMenuItems}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-2"><CardDescription>Items Matched with Petpooja</CardDescription><CardTitle className="text-2xl">{data.summary.itemsMatchedWithPetpooja}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-2"><CardDescription>Items Needing Matching</CardDescription><CardTitle className="text-2xl text-amber-600">{data.summary.itemsNeedingMatching}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-2"><CardDescription>Dishes with Cost Added</CardDescription><CardTitle className="text-2xl text-emerald-700">{data.summary.dishesWithCostAdded}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-2"><CardDescription>Dishes Missing Cost</CardDescription><CardTitle className="text-2xl text-rose-600">{data.summary.dishesMissingCost}</CardTitle></CardHeader></Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Information Status</CardTitle>
              <CardDescription>Items requiring attention for {data.outletName}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 text-sm">
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground">Menu items without categories</div>
                <div className="text-lg font-semibold mt-1">{data.summary.itemsWithoutCategory}</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground">POS items not yet matched</div>
                <div className="text-lg font-semibold mt-1">{data.summary.itemsNeedingMatching}</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground">Menu items without dish costs</div>
                <div className="text-lg font-semibold mt-1">{data.summary.dishesMissingCost}</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground">Inactive menu items</div>
                <div className="text-lg font-semibold mt-1">{data.summary.inactiveMenuItems}</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="menu-items" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Menu Items</CardTitle>
                <CardDescription>Manage dishes, selling prices, categories, and active status.</CardDescription>
              </div>
              <Button
                onClick={() => {
                  setItemForm({
                    name: "",
                    categoryId: data.categories[0]?.id ?? "",
                    sellingPrice: "",
                    unit: "portion",
                    petpoojaItemId: "",
                    notes: "",
                    isActive: true,
                  });
                  setItemDialog({ open: true, editing: null });
                }}
              >
                Add Menu Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Input placeholder="Search by dish name..." value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} className="max-w-xs" />
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dish Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Selling Price</TableHead>
                    <TableHead>Serving / Unit</TableHead>
                    <TableHead>Petpooja ID</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.categoryName ?? "—"}</TableCell>
                      <TableCell>₹{item.sellingPrice.toFixed(2)}</TableCell>
                      <TableCell>{item.unit}</TableCell>
                      <TableCell>{item.petpoojaItemId ?? <span className="text-muted-foreground">Not matched</span>}</TableCell>
                      <TableCell>
                        <Badge variant={item.isActive ? "default" : "secondary"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setItemForm({
                              name: item.name,
                              categoryId: item.categoryId,
                              sellingPrice: String(item.sellingPrice),
                              unit: item.unit,
                              petpoojaItemId: item.petpoojaItemId ?? "",
                              notes: item.notes ?? "",
                              isActive: item.isActive,
                            });
                            setItemDialog({ open: true, editing: item });
                          }}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredItems.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">No menu items found.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Categories</CardTitle>
                <CardDescription>Organize dishes into menu categories.</CardDescription>
              </div>
              <Button
                onClick={() => {
                  setCatForm({ name: "", categoryCode: "", isActive: true });
                  setCatDialog({ open: true, editing: null });
                }}
              >
                Add Category
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category Name</TableHead>
                    <TableHead>Dishes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.categories.map((cat) => (
                    <TableRow key={cat.id}>
                      <TableCell className="font-medium">{cat.name}</TableCell>
                      <TableCell>{cat.dishCount}</TableCell>
                      <TableCell><Badge variant={cat.isActive ? "default" : "secondary"}>{cat.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCatForm({ name: cat.name, categoryCode: cat.categoryCode, isActive: cat.isActive });
                            setCatDialog({ open: true, editing: cat });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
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

        <TabsContent value="petpooja-mapping" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Items to Match ({data.unmatchedPosItems.length})</CardTitle>
              <CardDescription>POS items from Petpooja sales that are not yet matched to a menu item.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input placeholder="Search POS item name..." value={posSearch} onChange={(e) => setPosSearch(e.target.value)} className="max-w-xs" />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Petpooja Item Name</TableHead>
                    <TableHead>Order Lines</TableHead>
                    <TableHead>Total Quantity Sold</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPosItems.slice(0, 50).map((pos) => (
                    <TableRow key={pos.itemName}>
                      <TableCell className="font-medium">{pos.itemName}</TableCell>
                      <TableCell>{pos.orderLineCount}</TableCell>
                      <TableCell>{pos.totalQuantity}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setMatchForm({ productId: data.menuItems[0]?.id ?? "", petpoojaItemId: "" });
                            setMatchDialog({ open: true, posItemName: pos.itemName });
                          }}
                        >
                          Match to Dish
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredPosItems.length === 0 && (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">All POS items are matched.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dish-costing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dish Costing</CardTitle>
              <CardDescription>Set or update dish cost with a Starting From date. Historical costs are preserved.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                placeholder="Search by dish name..."
                value={costingSearch}
                onChange={(e) => setCostingSearch(e.target.value)}
                className="max-w-xs"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">S.No.</TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleCostingSort("name")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                      >
                        Dish Name {costingSort?.key === "name" ? (costingSort.dir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleCostingSort("category")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                      >
                        Category {costingSort?.key === "category" ? (costingSort.dir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleCostingSort("sellingPrice")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                      >
                        Selling Price {costingSort?.key === "sellingPrice" ? (costingSort.dir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleCostingSort("currentCost")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                      >
                        Current Dish Cost {costingSort?.key === "currentCost" ? (costingSort.dir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCostingItems.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.categoryName ?? "—"}</TableCell>
                      <TableCell>₹{item.sellingPrice.toFixed(2)}</TableCell>
                      <TableCell>
                        {item.currentCost !== null ? (
                          `₹${item.currentCost.toFixed(2)}`
                        ) : (
                          <Badge variant="destructive">Missing Cost</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setCostForm({
                              materialCost: item.currentCost !== null ? String(item.currentCost) : "",
                              effectiveFrom: new Date().toISOString().slice(0, 10),
                              notes: "",
                            });
                            setCostDialog({ open: true, item });
                          }}
                        >
                          {item.currentCost !== null ? "Update Cost" : "Add Cost"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cost-history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Cost History</CardTitle>
              <CardDescription>Audit log of all dish cost updates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input placeholder="Search by dish name..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="max-w-xs" />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dish Name</TableHead>
                    <TableHead>Previous Cost</TableHead>
                    <TableHead>New Cost</TableHead>
                    <TableHead>Starting From</TableHead>
                    <TableHead>Recorded On</TableHead>
                    <TableHead>Updated By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium">{h.dishName}</TableCell>
                      <TableCell>{h.previousCost !== null ? `₹${h.previousCost.toFixed(2)}` : "—"}</TableCell>
                      <TableCell className="font-semibold">₹{h.newCost.toFixed(2)}</TableCell>
                      <TableCell>{h.effectiveFrom}</TableCell>
                      <TableCell>{h.recordedAt.slice(0, 10)}</TableCell>
                      <TableCell>{h.recordedBy}</TableCell>
                    </TableRow>
                  ))}
                  {filteredHistory.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No cost updates recorded yet.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="day-special-dish" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Day Special Dish</CardTitle>
              <CardDescription>
                Dishes classified as Day Special. Add or update dish costs without affecting Normal dish classification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(() => {
                const daySpecialItems = filteredCostingItems.filter(
                  (item) => item.menuType === "DAY_SPECIAL"
                );
                if (daySpecialItems.length === 0) {
                  return (
                    <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                      No Day Special dishes found.
                    </div>
                  );
                }
                return (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">S.No.</TableHead>
                        <TableHead>Dish Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Selling Price</TableHead>
                        <TableHead>Current Dish Cost</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {daySpecialItems.map((item, idx) => (
                        <TableRow key={item.id}>
                          <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.categoryName ?? "—"}</TableCell>
                          <TableCell>₹{item.sellingPrice.toFixed(2)}</TableCell>
                          <TableCell>
                            {item.currentCost !== null ? (
                              `₹${item.currentCost.toFixed(2)}`
                            ) : (
                              <Badge variant="destructive">Missing Cost</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setCostForm({
                                  materialCost: item.currentCost !== null ? String(item.currentCost) : "",
                                  effectiveFrom: new Date().toISOString().slice(0, 10),
                                  notes: "",
                                });
                                setCostDialog({ open: true, item });
                              }}
                            >
                              {item.currentCost !== null ? "Update Cost" : "Add Cost"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Menu Item Dialog */}
      <Dialog open={itemDialog.open} onOpenChange={(open) => setItemDialog((s) => ({ ...s, open }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{itemDialog.editing ? "Edit Menu Item" : "Add Menu Item"}</DialogTitle>
            <DialogDescription>Enter dish details for the menu master.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Dish Name</Label><Input value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} /></div>
            <div>
              <Label>Category</Label>
              <Select value={itemForm.categoryId} onValueChange={(v) => setItemForm({ ...itemForm, categoryId: v })}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>{data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Selling Price (₹)</Label><Input type="number" min="0" step="0.01" value={itemForm.sellingPrice} onChange={(e) => setItemForm({ ...itemForm, sellingPrice: e.target.value })} /></div>
              <div><Label>Serving / Unit</Label><Input value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} /></div>
            </div>
            <div><Label>Petpooja Item ID (optional)</Label><Input value={itemForm.petpoojaItemId} onChange={(e) => setItemForm({ ...itemForm, petpoojaItemId: e.target.value })} /></div>
            <div><Label>Notes (optional)</Label><Input value={itemForm.notes} onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemDialog({ open: false, editing: null })}>Cancel</Button>
            <Button
              disabled={saving}
              onClick={async () => {
                const ok = await postAction(
                  {
                    action: itemDialog.editing ? "update_item" : "create_item",
                    id: itemDialog.editing?.id,
                    ...itemForm,
                  },
                  itemDialog.editing ? "Menu item updated." : "Menu item added."
                );
                if (ok) setItemDialog({ open: false, editing: null });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={catDialog.open} onOpenChange={(open) => setCatDialog((s) => ({ ...s, open }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{catDialog.editing ? "Edit Category" : "Add Category"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Category Name</Label><Input value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatDialog({ open: false, editing: null })}>Cancel</Button>
            <Button
              disabled={saving}
              onClick={async () => {
                const ok = await postAction(
                  {
                    action: catDialog.editing ? "update_category" : "create_category",
                    id: catDialog.editing?.id,
                    ...catForm,
                  },
                  catDialog.editing ? "Category updated." : "Category added."
                );
                if (ok) setCatDialog({ open: false, editing: null });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dish Cost Dialog */}
      <Dialog open={costDialog.open} onOpenChange={(open) => setCostDialog((s) => ({ ...s, open }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Dish Cost — {costDialog.item?.name}</DialogTitle>
            <DialogDescription>Previous cost history is preserved automatically.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Dish Cost (₹)</Label><Input type="number" min="0" step="0.01" value={costForm.materialCost} onChange={(e) => setCostForm({ ...costForm, materialCost: e.target.value })} /></div>
            <div><Label>Starting From</Label><Input type="date" value={costForm.effectiveFrom} onChange={(e) => setCostForm({ ...costForm, effectiveFrom: e.target.value })} /></div>
            <div><Label>Notes (optional)</Label><Input value={costForm.notes} onChange={(e) => setCostForm({ ...costForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCostDialog({ open: false, item: null })}>Cancel</Button>
            <Button
              disabled={saving}
              onClick={async () => {
                const ok = await postAction(
                  { action: "record_cost", productId: costDialog.item?.id, ...costForm },
                  "Dish cost recorded."
                );
                if (ok) setCostDialog({ open: false, item: null });
              }}
            >
              Save Cost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Petpooja Mapping Dialog */}
      <Dialog open={matchDialog.open} onOpenChange={(open) => setMatchDialog((s) => ({ ...s, open }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Match POS Item</DialogTitle>
            <DialogDescription>Match &ldquo;{matchDialog.posItemName}&rdquo; to an internal menu item.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Menu Item</Label>
              <Select value={matchForm.productId} onValueChange={(v) => setMatchForm({ ...matchForm, productId: v })}>
                <SelectTrigger><SelectValue placeholder="Select menu item" /></SelectTrigger>
                <SelectContent>{data.menuItems.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Petpooja Item ID (optional)</Label><Input value={matchForm.petpoojaItemId} onChange={(e) => setMatchForm({ ...matchForm, petpoojaItemId: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMatchDialog({ open: false, posItemName: null })}>Cancel</Button>
            <Button
              disabled={saving}
              onClick={async () => {
                const ok = await postAction(
                  { action: "assign_mapping", posItemName: matchDialog.posItemName, ...matchForm },
                  "POS item matched."
                );
                if (ok) setMatchDialog({ open: false, posItemName: null });
              }}
            >
              Save Match
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

