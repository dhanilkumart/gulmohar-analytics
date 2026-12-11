"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormDialog, FormField } from "@/components/ui/form-kit";

interface WastageMasterItem {
  id: string;
  name: string;
  unit: string;
  is_active: boolean;
}

export function WastageMasterDataTab() {
  const [items, setItems] = useState<WastageMasterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<WastageMasterItem | null>(null);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/wastage-items");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load wastage items.");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wastage items.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setUnit("");
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (item: WastageMasterItem) => {
    setEditing(item);
    setName(item.name);
    setUnit(item.unit);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    const trimmedUnit = unit.trim();
    if (!trimmedName || !trimmedUnit) {
      setFormError("Item name and unit are required.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/admin/wastage-items", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing ? { id: editing.id, name: trimmedName, unit: trimmedUnit } : { name: trimmedName, unit: trimmedUnit }
        ),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save wastage item.");
      setDialogOpen(false);
      await loadItems();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save wastage item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: WastageMasterItem) => {
    try {
      const res = await fetch(`/api/admin/wastage-items?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove wastage item.");
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove wastage item.");
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="text-base">Wastage Master Data ({items.length})</CardTitle>
          <CardDescription>
            Standardized wastage items and their measurement units.
          </CardDescription>
        </div>
        <Button type="button" size="sm" className="cursor-pointer" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Item
        </Button>
      </CardHeader>
      <CardContent>
        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading wastage items...</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No wastage items configured.</p>
        ) : (
          <div className="max-h-[480px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
                  <TableHead className="w-14">S.No</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, idx) => (
                  <TableRow key={item.id} className="transition-colors hover:bg-[#f6fbff]">
                    <TableCell className="tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>{item.unit}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 cursor-pointer"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 cursor-pointer text-destructive hover:text-destructive"
                          onClick={() => handleDelete(item)}
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit Wastage Item" : "Add Wastage Item"}
        description="Enter the wastage item name and its unit (e.g. grams, No.s, grams/No.s)."
        onCancel={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        submitLabel={editing ? "Save Changes" : "Add Item"}
        saving={saving}
      >
        <div className="space-y-4">
          <FormField label="Item" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Avial"
            />
          </FormField>
          <FormField label="Unit" required>
            <Input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="e.g. grams, No.s, grams/No.s"
            />
          </FormField>
          {formError && <p className="text-sm text-destructive">{formError}</p>}
        </div>
      </FormDialog>
    </Card>
  );
}

