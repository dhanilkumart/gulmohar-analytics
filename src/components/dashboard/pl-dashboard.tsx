"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface PlPayload {
  outletName: string;
  month: string;
  metrics: {
    netSales: number | null;
    actualConsumption: number | null;
    grossProfit: number | null;
    operatingExpenses: number | null;
    estimatedOperatingResult: number | null;
  };
  salesSummary: {
    orderCount: number;
    netSales: number | null;
    taxTotal: number;
    discountTotal: number;
    grossBillTotal: number;
  };
  consumptionBreakdown: Array<{ categoryName: string; amount: number }>;
  expenseBreakdown: Array<{ categoryName: string; amount: number; count: number }>;
  reference: {
    purchasesTotal: number | null;
    breakageRecordsCount: number;
    breakageRecordsCost: number | null;
  };
  missingInputs: {
    salesMissing: boolean;
    consumptionMissing: boolean;
    expensesMissing: boolean;
  };
}

function fmtInr(value: number | null) {
  if (value === null) return null;
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PlDashboard() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<PlPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/pl?month=${encodeURIComponent(month)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load P&L overview");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load P&L overview.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading || !data) {
    return <div className="py-8 text-sm text-muted-foreground">Loading P&amp;L Overview...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="pl-month">Month</Label>
          <Input id="pl-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[170px]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {data.missingInputs.salesMissing && <Badge variant="destructive">Missing Sales Data</Badge>}
          {data.missingInputs.consumptionMissing && <Badge variant="secondary">Missing Consumption</Badge>}
          {data.missingInputs.expensesMissing && <Badge variant="secondary">Missing Operating Expenses</Badge>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Net Sales (Excl. GST)</CardDescription>
            <CardTitle className="text-2xl">{fmtInr(data.metrics.netSales) ?? <Badge variant="secondary">No Record</Badge>}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Actual Consumption</CardDescription>
            <CardTitle className="text-2xl">{fmtInr(data.metrics.actualConsumption) ?? <Badge variant="secondary">Missing</Badge>}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Gross Profit</CardDescription>
            <CardTitle className="text-2xl text-emerald-700">{fmtInr(data.metrics.grossProfit) ?? <Badge variant="secondary">Incomplete</Badge>}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Operating Expenses</CardDescription>
            <CardTitle className="text-2xl">{fmtInr(data.metrics.operatingExpenses) ?? <Badge variant="secondary">Missing</Badge>}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Estimated Operating Result</CardDescription>
            <CardTitle className="text-2xl">{fmtInr(data.metrics.estimatedOperatingResult) ?? <Badge variant="secondary">Incomplete</Badge>}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Actual Consumption Breakdown</CardTitle>
            <CardDescription>Inventory Consumption (imported + manual; used once in EBITDA). Supplier Purchases shown separately for reference: {fmtInr(data.reference.purchasesTotal) ?? "No purchases"}.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.consumptionBreakdown.map((c) => (
                  <TableRow key={c.categoryName}>
                    <TableCell className="font-medium">{c.categoryName}</TableCell>
                    <TableCell className="text-right">₹{c.amount.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                {data.consumptionBreakdown.length === 0 && (
                  <TableRow><TableCell colSpan={2} className="text-center text-muted-foreground py-6">No consumption entries for {data.month}.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operating Expense Breakdown</CardTitle>
            <CardDescription>Authoritative operating expenses for {data.month}.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Entries</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.expenseBreakdown.map((e) => (
                  <TableRow key={e.categoryName}>
                    <TableCell className="font-medium">{e.categoryName}</TableCell>
                    <TableCell>{e.count}</TableCell>
                    <TableCell className="text-right">₹{e.amount.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                {data.expenseBreakdown.length === 0 && (
                  <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-6">No operating expenses for {data.month}.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

