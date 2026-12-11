import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UnmappedSalesItemRow } from "@/lib/analytics/unmapped-sales";
import { num } from "@/lib/format";

export function UnmappedMenuItemsSection({
  items,
}: {
  items: UnmappedSalesItemRow[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Card className="border-amber-500/30">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <CardTitle className="text-base">Unmapped Menu Items</CardTitle>
            <Badge variant="outline" className="border-amber-500/40 text-amber-700">
              {items.length} {items.length === 1 ? "item" : "items"}
            </Badge>
          </div>
          <CardDescription>
            Sales items in this period that could not be matched to a product in the menu master.
            These sales are still included in revenue totals; review and register them in the menu master manually.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dish Name (Sales)</TableHead>
                <TableHead>Shortcode (itemcode)</TableHead>
                <TableHead>Petpooja Item ID</TableHead>
                <TableHead>Outlet</TableHead>
                <TableHead className="text-right">Occurrences</TableHead>
                <TableHead className="text-right">Qty Sold</TableHead>
                <TableHead>Last Sale Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={`${item.outletId}:${item.itemName}:${item.petpoojaItemCode ?? ""}:${item.petpoojaItemId ?? ""}`}
                >
                  <TableCell className="font-medium">{item.itemName}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.petpoojaItemCode || "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.petpoojaItemId || "—"}
                  </TableCell>
                  <TableCell>{item.outletName}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {num(item.occurrences)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {num(item.totalQuantity)}
                  </TableCell>
                  <TableCell className="tabular-nums">{item.lastSaleDate}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">Needs Menu Mapping</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

