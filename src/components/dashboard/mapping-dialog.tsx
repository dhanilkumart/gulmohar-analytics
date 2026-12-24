"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { isDaySpecialItemName } from "@/lib/mapping/day-special";
import { FormDialog, FormField, FormSection } from "@/components/ui/form-kit";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface MappingProductOption {
  id: string;
  productCode: string;
  name: string;
  menuType: string;
  petpoojaShortCode: string | null;
}

export interface MappingCategoryOption {
  id: string;
  name: string;
}

export interface MappingRowItem {
  key: string;
  petpoojaItemCode: string;
  itemName: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  menuType: string | null;
  petpoojaItemId: string | null;
  salesQuantity: number;
  transactionCount: number;
  lastSoldDate: string;
  unmappedRowsCount: number;
  mappingStatus: "UNMAPPED" | "COST_MISSING" | "COMPLETE";
  materialCostStatus: "AVAILABLE" | "MISSING";
  materialCostPerServing: number | null;
  materialCostEffectiveFrom: string | null;
  issueType: string;
  issueReason: string;
  recommendedAction: string;
}

interface MappingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MappingRowItem | null;
  products: MappingProductOption[];
  categories: MappingCategoryOption[];
  onSuccess: () => void;
}

export function MappingDialog({
  open,
  onOpenChange,
  item,
  products,
  categories,
  onSuccess,
}: MappingDialogProps) {
  if (!open || !item) return null;

  return (
    <MappingDialogInner
      open={open}
      onOpenChange={onOpenChange}
      item={item}
      products={products}
      categories={categories}
      onSuccess={onSuccess}
    />
  );
}

function MappingDialogInner({
  open,
  onOpenChange,
  item,
  products,
  categories,
  onSuccess,
}: MappingDialogProps & { item: MappingRowItem }) {
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"link_existing" | "create_new">("link_existing");
  const [productSearch, setProductSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(item.productId || "");
  const [petpoojaItemId, setPetpoojaItemId] = useState(
    item.petpoojaItemId || item.petpoojaItemCode || ""
  );

  // New product fields
  const [newName, setNewName] = useState(item.itemName);
  const [newCode, setNewCode] = useState(
    item.petpoojaItemCode ? `PP-${item.petpoojaItemCode}` : ""
  );
  const [newCategoryId, setNewCategoryId] = useState(categories[0]?.id || "");

  // Optional material cost
  const [materialCost, setMaterialCost] = useState(
    item.materialCostPerServing !== null ? String(item.materialCostPerServing) : ""
  );
  const [effectiveFrom, setEffectiveFrom] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isDaySpecial, setIsDaySpecial] = useState(
    () => item.menuType === "DAY_SPECIAL" || isDaySpecialItemName(item.itemName)
  );

  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.productCode.toLowerCase().includes(q) ||
      (p.petpoojaShortCode ?? "").toLowerCase().includes(q)
    );
  });

  const handleSubmit = () => {
    startTransition(async () => {
      try {
        const res = await fetch("/api/dashboard/mapping", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: mode,
            sourceItemCode: item.petpoojaItemCode,
            sourceItemName: item.itemName,
            productId: mode === "link_existing" ? selectedProductId : undefined,
            petpoojaItemId,
            materialCostPerServing: materialCost,
            effectiveFrom,
            isDaySpecial,
            newProduct:
              mode === "create_new"
                ? {
                    name: newName,
                    productCode: newCode,
                    categoryId: newCategoryId,
                  }
                : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to save mapping");
        }
        if (data.reprocessError) {
          toast.warning(`Mapping saved, but reprocessing failed: ${data.reprocessError}`);
        } else if (data.classificationStatus === "SKIPPED_SHARED") {
          toast.warning(
            data.classificationMessage ||
              "Mapping saved, but Day Special classification was skipped because this product is shared."
          );
        } else if (data.classificationStatus === "PRESERVED_DAY_SPECIAL") {
          toast.info(
            data.classificationMessage ||
              "Mapping saved. Existing Day Special classification on this product was preserved."
          );
        } else {
          toast.success(
            `Mapping saved (${data.reprocessResult?.updatedCount ?? 0} historical rows updated)`
          );
        }
        onOpenChange(false);
        onSuccess();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save mapping");
      }
    });
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Map Sales Item: ${item.itemName}`}
      description={`Incoming Petpooja Code: ${item.petpoojaItemCode || "N/A"} · ${item.transactionCount} transactions`}
      onCancel={() => onOpenChange(false)}
      onSubmit={handleSubmit}
      submitLabel="Save Mapping & Reprocess"
      saving={isPending}
    >
      <div className="space-y-4">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "link_existing" ? "default" : "outline"}
            size="sm"
            onClick={() => setMode("link_existing")}
          >
            Link Existing Product
          </Button>
          <Button
            type="button"
            variant={mode === "create_new" ? "default" : "outline"}
            size="sm"
            onClick={() => setMode("create_new")}
          >
            Create New Product
          </Button>
        </div>

        {mode === "link_existing" ? (
          <FormSection title="Select Existing Product">
            <FormField label="Search Product">
              <Input
                placeholder="Search by name, code, or shortcode..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </FormField>
            <FormField label="Internal Product" required>
              <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a product" />
                </SelectTrigger>
                <SelectContent>
                  {filteredProducts.slice(0, 50).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.productCode}) · {p.menuType}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </FormSection>
        ) : (
          <FormSection title="New Product Details">
            <FormField label="Product Name" required>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} required />
            </FormField>
            <FormField label="Product Code" required>
              <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} required />
            </FormField>
            <FormField label="Category" required>
              <Select value={newCategoryId} onValueChange={setNewCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </FormSection>
        )}

        <FormSection title="Classification">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={isDaySpecial}
              onChange={(e) => setIsDaySpecial(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="space-y-0.5">
              <span className="block font-medium text-foreground">Mark as Day Special</span>
              <span className="block text-xs text-muted-foreground">
                Day Specials are excluded from Lowest Selling and Non-moving items.
              </span>
            </span>
          </label>
        </FormSection>

        <FormSection title="Petpooja Identifier & Optional Costing">
          <FormField label="Petpooja Item ID (Outlet Mapping)">
            <Input
              value={petpoojaItemId}
              onChange={(e) => setPetpoojaItemId(e.target.value)}
              placeholder="e.g. 344"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Material Cost / Serving (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={materialCost}
                onChange={(e) => setMaterialCost(e.target.value)}
              />
            </FormField>
            <FormField label="Effective From">
              <Input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
            </FormField>
          </div>
        </FormSection>

        </div>
    </FormDialog>
  );
}
