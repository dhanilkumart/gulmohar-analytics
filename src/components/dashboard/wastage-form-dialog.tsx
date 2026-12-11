"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormActions, FormDialog, FormField } from "@/components/ui/form-kit";

export interface PreparationItemOption {
  id: string;
  code: string;
  name: string;
  unit: string;
  standardCost: number | null;
}

export interface DepartmentOption {
  id: string;
  name: string;
}

export interface ReasonOption {
  id: string;
  code?: string;
  label?: string;
  name?: string;
}

interface WastageMasterOption {
  id: string;
  name: string;
  unit: string;
}

export interface WastageFormValues {
  id?: string;
  date: string;
  session?: string | null;
  itemId: string;
  wastedQuantity: number;
  notes?: string;
}

export function WastageFormDialog({
  open,
  onOpenChange,
  initial,
  initialValues,
  onSave,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preparationItems?: PreparationItemOption[];
  departments?: DepartmentOption[];
  reasons?: ReasonOption[];
  initial?: WastageFormValues | null;
  initialValues?: WastageFormValues | null;
  onSave?: () => void;
  onSuccess?: () => void;
}) {
  const activeInitial = initial ?? initialValues;
  const handleDone = onSave ?? onSuccess ?? (() => {});
  const [items, setItems] = useState<WastageMasterOption[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [date, setDate] = useState(
    activeInitial?.date || new Date().toISOString().slice(0, 10)
  );
  const [session, setSession] = useState<string>(
    activeInitial?.session || "Breakfast"
  );
  const [wastageItemId, setWastageItemId] = useState(activeInitial?.itemId || "");
  const [quantity, setQuantity] = useState(
    activeInitial?.wastedQuantity ? String(activeInitial.wastedQuantity) : ""
  );
  const [remark, setRemark] = useState(activeInitial?.notes || "");
  const [entryUnit, setEntryUnit] = useState<"grams" | "No.s">("grams");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(activeInitial?.date || new Date().toISOString().slice(0, 10));
    setWastageItemId(activeInitial?.itemId || "");
    setQuantity(activeInitial?.wastedQuantity ? String(activeInitial.wastedQuantity) : "");
    setRemark(activeInitial?.notes || "");
    setError(null);

    setLoadingItems(true);
    fetch("/api/admin/wastage-items")
      .then((r) => r.json())
      .then((json) => {
        setItems(json.items ?? []);
      })
      .catch(() => {
        setError("Failed to load Wastage Master Data items.");
      })
      .finally(() => setLoadingItems(false));
  }, [open, activeInitial]);

  const selectedItem = items.find((i) => i.id === wastageItemId);
  const unit = selectedItem?.unit ?? "";

  const handleSubmit = async () => {
    if (!date) {
      setError("Please select a date.");
      return;
    }
    if (!wastageItemId) {
      setError("Please select a wastage item.");
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Please enter a valid quantity greater than 0.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/wastage", {
        method: activeInitial?.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeInitial?.id,
          date,
          session,
          wastageItemId,
          ...(unit === "grams/No.s" ? { entryUnit } : {}),
          wastedQuantity: qty,
          notes: remark.trim() || undefined,
        }),
      });
      const text = await res.text();
      let json: { error?: string } = {};
      try {
        json = text ? (JSON.parse(text) as { error?: string }) : {};
      } catch {
        json = {};
      }
      if (!res.ok) throw new Error(json.error || `Failed to save wastage record (HTTP ${res.status}).`);
      toast.success(activeInitial?.id ? "Wastage record updated." : "Wastage record added.");
      onOpenChange(false);
      handleDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save wastage record.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={activeInitial?.id ? "Edit Wastage Record" : "Add Wastage"}
      description="Record quantity-based wastage from Wastage Master Data."
      onCancel={() => onOpenChange(false)}
      onSubmit={handleSubmit}
      submitLabel={activeInitial?.id ? "Save Changes" : "Add Wastage"}
      saving={submitting}
    >
      <div className="space-y-4">
        <FormField label="Date" required>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>

        <FormField label="Session" required>
          <Select value={session} onValueChange={setSession}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select session" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Breakfast">Breakfast</SelectItem>
              <SelectItem value="Lunch">Lunch</SelectItem>
              <SelectItem value="Dinner">Dinner</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField label="Item" required>
          <Select
            value={wastageItemId}
            onValueChange={setWastageItemId}
            disabled={loadingItems}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={loadingItems ? "Loading items..." : "Select wastage item"}
              />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField label="Unit">
          {unit === "grams/No.s" ? (
            <Select value={entryUnit} onValueChange={(v) => setEntryUnit(v as "grams" | "No.s")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="grams">grams (Kg)</SelectItem>
                <SelectItem value="No.s">Nos</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={unit}
            readOnly
            disabled
            placeholder="Auto-populated from selected item"
          />
          )}
        </FormField>

        <FormField label="Quantity" required>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity"
          />
        </FormField>

        <FormField label="Remark">
          <Input
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="Optional remark for this wastage entry"
          />
        </FormField>

        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </FormDialog>
  );
}
