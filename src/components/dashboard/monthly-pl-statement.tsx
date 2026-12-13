import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inr } from "@/lib/format";
import type { MonthlyPlReport } from "@/lib/analytics/pl";

function fmtPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(2)}%`;
}

export function MonthlyPlStatement({ data }: { data: MonthlyPlReport }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Monthly P&amp;L Statement</CardTitle>
        <CardDescription>
          Stores &amp; Consumables reflects recorded consumption entries; Staff Welfare and Admin Expenses reflect manual entries.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Particulars</TableHead>
              <TableHead className="text-right">Month ({data.periodLabel})</TableHead>
              <TableHead className="text-right">% of Net Sales</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="bg-muted/30 font-semibold">
              <TableCell>Restaurant Sales – Net of GST</TableCell>
              <TableCell className="text-right">{inr(data.netSales)}</TableCell>
              <TableCell className="text-right">{data.netSales > 0 ? "100.00%" : "—"}</TableCell>
            </TableRow>

            <TableRow>
              <TableCell className="font-medium">Stores &amp; Consumables (Consumption)</TableCell>
              <TableCell className="text-right">{inr(data.storesAndConsumables)}</TableCell>
              <TableCell className="text-right">{fmtPct(data.storesAndConsumablesPercent)}</TableCell>
            </TableRow>

            <TableRow className="bg-muted/20 font-semibold">
              <TableCell>Staff Welfare</TableCell>
              <TableCell className="text-right">{inr(data.staffWelfareTotal)}</TableCell>
              <TableCell className="text-right">{fmtPct(data.staffWelfarePercent)}</TableCell>
            </TableRow>
            {data.staffWelfareItems.map((item) => (
              <TableRow key={`sw-${item.particular}`}>
                <TableCell className="pl-8 text-muted-foreground">{item.particular}</TableCell>
                <TableCell className="text-right">{inr(item.amount)}</TableCell>
                <TableCell className="text-right">{fmtPct(item.percentOfNetSales)}</TableCell>
              </TableRow>
            ))}

            <TableRow className="bg-muted/20 font-semibold">
              <TableCell>Admin Expenses</TableCell>
              <TableCell className="text-right">{inr(data.adminExpensesTotal)}</TableCell>
              <TableCell className="text-right">{fmtPct(data.adminExpensesPercent)}</TableCell>
            </TableRow>
            {data.adminExpenseItems.map((item) => (
              <TableRow key={`ae-${item.particular}`}>
                <TableCell className="pl-8 text-muted-foreground">{item.particular}</TableCell>
                <TableCell className="text-right">{inr(item.amount)}</TableCell>
                <TableCell className="text-right">{fmtPct(item.percentOfNetSales)}</TableCell>
              </TableRow>
            ))}

            <TableRow className="border-t-2 font-semibold">
              <TableCell>Total Expenses</TableCell>
              <TableCell className="text-right">{inr(data.totalExpenses)}</TableCell>
              <TableCell className="text-right">{fmtPct(data.totalExpensesPercent)}</TableCell>
            </TableRow>

            <TableRow className="bg-muted/40 font-bold">
              <TableCell>EBITDA</TableCell>
              <TableCell className="text-right">{inr(data.ebitda)}</TableCell>
              <TableCell className="text-right">{fmtPct(data.ebitdaPercent)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
