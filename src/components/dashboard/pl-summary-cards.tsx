"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DetailDrawer,
  DetailDrawerSection,
  DetailDrawerSummary,
} from "@/components/ui/detail-drawer";
import { inr } from "@/lib/format";
import type { MonthlyPlReport } from "@/lib/analytics/pl";

type DrawerKey = "netSales" | "totalExpenses" | "ebitda" | null;

export function PlSummaryCards({ data }: { data: MonthlyPlReport }) {
  const [openDrawer, setOpenDrawer] = useState<DrawerKey>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="relative">
          <button
            type="button"
            onClick={() => setOpenDrawer("netSales")}
            aria-label="Net Sales information"
            className="absolute right-3 top-3 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Info className="h-4 w-4" />
          </button>
          <CardHeader className="pb-2 pr-10">
            <CardDescription>Net Sales</CardDescription>
            <CardTitle className="text-xl">{inr(data.netSales)}</CardTitle>
            <p className="text-xs text-muted-foreground">
              Total successful restaurant sales after discounts, excluding GST.
            </p>
          </CardHeader>
        </Card>

        <Card className="relative">
          <button
            type="button"
            onClick={() => setOpenDrawer("totalExpenses")}
            aria-label="Total Expenses information"
            className="absolute right-3 top-3 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Info className="h-4 w-4" />
          </button>
          <CardHeader className="pb-2 pr-10">
            <CardDescription>Total Expenses</CardDescription>
            <CardTitle className="text-xl">{inr(data.totalExpenses)}</CardTitle>
            <p className="text-xs text-muted-foreground">
              Total recorded operating expenses included in the current P&amp;L.
            </p>
          </CardHeader>
        </Card>

        <Card className="relative">
          <button
            type="button"
            onClick={() => setOpenDrawer("ebitda")}
            aria-label="EBITDA information"
            className="absolute right-3 top-3 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Info className="h-4 w-4" />
          </button>
          <CardHeader className="pb-2 pr-10">
            <div className="flex items-center gap-2">
              <CardDescription>EBITDA</CardDescription>
              {!data.isComplete && (
                <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-300 bg-amber-50">
                  Provisional
                </Badge>
              )}
            </div>
            <CardTitle className={`text-xl ${data.ebitda < 0 ? "text-destructive" : "text-emerald-600"}`}>
              {inr(data.ebitda)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Operating surplus based on currently recorded sales and expense categories.
            </p>
          </CardHeader>
        </Card>
      </div>

      <DetailDrawer
        open={openDrawer !== null}
        onOpenChange={(open) => !open && setOpenDrawer(null)}
        title={
          openDrawer === "netSales"
            ? "Net Sales"
            : openDrawer === "totalExpenses"
              ? "Total Expenses"
              : "EBITDA"
        }
        description={`Reporting period: ${data.periodLabel}`}
      >
        {openDrawer === "netSales" && (
          <>
            <DetailDrawerSummary>
              <div className="text-xs text-muted-foreground">Net Sales</div>
              <div className="mt-1 text-2xl font-semibold text-foreground">{inr(data.netSales)}</div>
            </DetailDrawerSummary>
            <DetailDrawerSection heading="What this means">
              <p className="text-muted-foreground">
                Net Sales represents restaurant sales after applicable discounts and excluding GST.
              </p>
            </DetailDrawerSection>
            <DetailDrawerSection heading="What is included">
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Successful sales orders.</li>
                <li>Sales amounts after applicable discounts.</li>
              </ul>
            </DetailDrawerSection>
            <DetailDrawerSection heading="How it is calculated">
              <p className="rounded-md bg-muted/40 p-2.5 font-medium text-foreground">
                Net Sales = Sales Amount − GST
              </p>
              <div className="mt-2.5 space-y-1.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Gross Sales (Incl. GST)</span>
                  <span className="font-medium tabular-nums">
                    {data.grossSales !== undefined ? inr(data.grossSales) : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">GST Excluded from Net Sales</span>
                  <span className="font-medium tabular-nums text-destructive">
                    {data.excludedGst !== undefined ? `− ${inr(data.excludedGst)}` : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
                  <span className="font-semibold text-foreground">Net Sales (Excl. GST)</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {inr(data.netSales)}
                  </span>
                </div>
              </div>
            </DetailDrawerSection>
            <DetailDrawerSection heading="Cancelled Orders (Excluded)">
              <p className="mb-2 text-xs text-muted-foreground">
                Cancelled orders and their GST are excluded from Net Sales and active sales GST.
              </p>
              <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Cancelled Order Count</span>
                  <span className="font-medium tabular-nums">
                    {data.cancelledOrderCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Cancelled Order Amount</span>
                  <span className="font-medium tabular-nums">
                    {data.cancelledOrderAmount !== undefined ? inr(data.cancelledOrderAmount) : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Cancelled Order GST</span>
                  <span className="font-medium tabular-nums">
                    {data.cancelledOrderGst !== undefined ? inr(data.cancelledOrderGst) : "—"}
                  </span>
                </div>
              </div>
            </DetailDrawerSection>
            <DetailDrawerSection heading="Data source">
              <p className="text-muted-foreground">Petpooja sales records.</p>
            </DetailDrawerSection>
            <div className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              GST collected on behalf of the government.
            </div>
          </>
        )}

        {openDrawer === "totalExpenses" && (
          <>
            <DetailDrawerSummary>
              <div className="text-xs text-muted-foreground">Total Expenses</div>
              <div className="mt-1 text-2xl font-semibold text-foreground">{inr(data.totalExpenses)}</div>
            </DetailDrawerSummary>
            <DetailDrawerSection heading="What this means">
              <p className="text-muted-foreground">
                Total Expenses represents the operating costs currently recorded in the system for the selected reporting period.
              </p>
            </DetailDrawerSection>
            <DetailDrawerSection heading="What is included">
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Stores &amp; Consumables — actual consumption.</li>
                <li>Staff Welfare — recorded staff-related expenses.</li>
                <li>Admin Expenses — recorded administrative expenses.</li>
              </ul>
            </DetailDrawerSection>
            <DetailDrawerSection heading="How it is calculated">
              <p className="rounded-md bg-muted/40 p-2.5 font-medium text-foreground">
                Total Expenses = Stores &amp; Consumables + Staff Welfare + Admin Expenses
              </p>
            </DetailDrawerSection>
            <DetailDrawerSection heading="Data sources">
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Daily consumption entries.</li>
                <li>Operating Expenses entries.</li>
              </ul>
            </DetailDrawerSection>
            <DetailDrawerSection heading="Completeness status">
              <div className="space-y-1 text-muted-foreground">
                <p>
                  Consumption entries:{" "}
                  <strong className="text-foreground">
                    {data.hasConsumptionData ? "Recorded" : "Not recorded for this period"}
                  </strong>
                </p>
                <p>
                  Operating expense entries:{" "}
                  <strong className="text-foreground">
                    {data.hasExpenseData ? "Recorded" : "No entries recorded for this period"}
                  </strong>
                </p>
              </div>
            </DetailDrawerSection>
            <DetailDrawerSection heading="What is not included">
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Purchases as a separate expense (purchases add to stock, not consumption).</li>
                <li>Wastage and Breakage (quantity-only modules).</li>
                <li>Platform commissions.</li>
                <li>Expenses that have not been recorded in the system.</li>
              </ul>
            </DetailDrawerSection>
          </>
        )}

        {openDrawer === "ebitda" && (
          <>
            <DetailDrawerSummary>
              <div className="text-xs text-muted-foreground">EBITDA</div>
              <div className={`mt-1 text-2xl font-semibold ${data.ebitda < 0 ? "text-destructive" : "text-emerald-600"}`}>
                {inr(data.ebitda)}
              </div>
            </DetailDrawerSummary>
            <DetailDrawerSection heading="What this means">
              <p className="text-muted-foreground">
                EBITDA represents the operating surplus calculated from the sales and expense categories currently captured in the system. It is distinct from net profit and accounting profit.
              </p>
            </DetailDrawerSection>
            <DetailDrawerSection heading="How it is calculated">
              <p className="rounded-md bg-muted/40 p-2.5 font-medium text-foreground">
                EBITDA = Net Sales − Total Expenses
              </p>
            </DetailDrawerSection>
            <DetailDrawerSection heading="Data completeness">
              {data.isComplete ? (
                <p className="text-muted-foreground">
                  Consumption and operating expense entries are present for {data.periodLabel}. Other uncaptured operating costs may still apply.
                </p>
              ) : (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  <p className="font-medium">Provisional — Incomplete inputs</p>
                  <p className="mt-1 text-xs">
                    Missing: {data.missingInputs.join(", ")}. Missing data is not a verified zero expense.
                  </p>
                </div>
              )}
            </DetailDrawerSection>
          </>
        )}
      </DetailDrawer>
    </>
  );
}
