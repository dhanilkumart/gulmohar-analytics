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
import type { ComparativePlMonth } from "@/lib/analytics/pl";

function collectParticulars(
  months: ComparativePlMonth[],
  getter: (m: ComparativePlMonth) => Array<{ particular: string; amount: number }>
): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const m of months) {
    for (const item of getter(m)) {
      if (!seen.has(item.particular)) {
        seen.add(item.particular);
        list.push(item.particular);
      }
    }
  }
  return list;
}

export function ComparativePlStatement({ months }: { months: ComparativePlMonth[] }) {
  const staffWelfareParticulars = collectParticulars(months, (m) => m.report.staffWelfareItems);
  const adminExpenseParticulars = collectParticulars(months, (m) => m.report.adminExpenseItems);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Comparative P&amp;L Statement</CardTitle>
        <CardDescription>
          Rolling comparative monthly statement for up to the latest 4 available months.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {months.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-muted-foreground">
            No monthly P&amp;L data available yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Particulars</TableHead>
                {months.map((m) => (
                  <TableHead key={m.monthKey} className="text-right whitespace-nowrap">
                    {m.monthLabel}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-muted/30 font-semibold">
                <TableCell>Restaurant Sales – Net of GST</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {inr(m.report.netSales)}
                  </TableCell>
                ))}
              </TableRow>

              <TableRow>
                <TableCell className="font-medium">Stores &amp; Consumables (Consumption)</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {m.report.hasConsumptionData ? inr(m.report.storesAndConsumables) : "—"}
                  </TableCell>
                ))}
              </TableRow>

              <TableRow className="bg-muted/20 font-semibold">
                <TableCell>Staff Welfare</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {m.report.hasExpenseData ? inr(m.report.staffWelfareTotal) : "—"}
                  </TableCell>
                ))}
              </TableRow>
              {staffWelfareParticulars.map((particular) => (
                <TableRow key={`comp-sw-${particular}`}>
                  <TableCell className="pl-8 text-muted-foreground">{particular}</TableCell>
                  {months.map((m) => {
                    const found = m.report.staffWelfareItems.find((i) => i.particular === particular);
                    return (
                      <TableCell key={m.monthKey} className="text-right tabular-nums">
                        {found ? inr(found.amount) : "—"}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}

              <TableRow className="bg-muted/20 font-semibold">
                <TableCell>Admin Expenses</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {m.report.hasExpenseData ? inr(m.report.adminExpensesTotal) : "—"}
                  </TableCell>
                ))}
              </TableRow>
              {adminExpenseParticulars.map((particular) => (
                <TableRow key={`comp-ae-${particular}`}>
                  <TableCell className="pl-8 text-muted-foreground">{particular}</TableCell>
                  {months.map((m) => {
                    const found = m.report.adminExpenseItems.find((i) => i.particular === particular);
                    return (
                      <TableCell key={m.monthKey} className="text-right tabular-nums">
                        {found ? inr(found.amount) : "—"}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}

              <TableRow className="bg-muted/30 font-semibold">
                <TableCell>Total Expenses</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {m.report.hasConsumptionData || m.report.hasExpenseData
                      ? inr(m.report.totalExpenses)
                      : "—"}
                  </TableCell>
                ))}
              </TableRow>

              <TableRow className="bg-primary/5 font-bold">
                <TableCell>EBITDA</TableCell>
                {months.map((m) => (
                  <TableCell key={m.monthKey} className="text-right tabular-nums">
                    {m.report.isComplete ? inr(m.report.ebitda) : "—"}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
