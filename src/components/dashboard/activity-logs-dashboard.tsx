"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DetailDrawer, DetailDrawerSection } from "@/components/ui/detail-drawer";
import { StatusBadge } from "@/components/dashboard/ui-kit";
import { formatDisplayDate } from "@/lib/utils/date";

interface ActivityLogRow {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  entityId: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
}

export function ActivityLogsDashboard() {
  const [items, setItems] = useState<ActivityLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<ActivityLogRow | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "25",
        module: moduleFilter,
        action: actionFilter,
      });
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);

      const res = await fetch(`/api/dashboard/activity-logs?${qs.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setItems(json.items ?? []);
        setTotal(json.total ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, moduleFilter, actionFilter, from, to]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={moduleFilter} onValueChange={(v) => { setModuleFilter(v); setPage(1); }}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Modules" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Modules</SelectItem>
            <SelectItem value="PURCHASE">Purchase</SelectItem>
            <SelectItem value="CONSUMPTION">Consumption</SelectItem>
            <SelectItem value="EXPENSE">Operating Expense</SelectItem>
            <SelectItem value="WASTAGE">Wastage</SelectItem>
            <SelectItem value="BREAKAGE">Breakage</SelectItem>
            <SelectItem value="MASTER_DATA">Master Data</SelectItem>
          </SelectContent>
        </Select>

        <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(1); }}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Actions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="CREATE">Create</SelectItem>
            <SelectItem value="UPDATE">Update</SelectItem>
            <SelectItem value="DELETE">Delete</SelectItem>
            <SelectItem value="STATUS_CHANGE">Status Change</SelectItem>
          </SelectContent>
        </Select>

        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-[155px]" aria-label="From date" />
        <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-[155px]" aria-label="To date" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Activity History ({total})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Module</TableHead>
                <TableHead>Record ID</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDisplayDate(row.createdAt)}</TableCell>
                  <TableCell>
                    <span className="font-medium">{row.actorName}</span>
                    <span className="ml-1.5 text-xs text-muted-foreground">({row.actorRole})</span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={row.action === "DELETE" ? "warning" : "neutral"}>
                      {row.action}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>{row.module}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{row.entityId.slice(0, 8)}…</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(row)}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!loading && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No activity logs found for the selected filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Page {page} · {total} total events</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <Button size="sm" variant="outline" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      </div>

      <DetailDrawer
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected ? `${selected.module} — ${selected.action}` : ""}
        description={selected ? `${selected.actorName} (${selected.actorRole}) · ${formatDisplayDate(selected.createdAt)}` : undefined}
      >
        {selected && (
          <>
            <DetailDrawerSection heading="Record ID">
              <p className="font-mono text-xs text-muted-foreground">{selected.entityId}</p>
            </DetailDrawerSection>
            {selected.beforeData && (
              <DetailDrawerSection heading="Before">
                <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 text-xs">
                  {JSON.stringify(selected.beforeData, null, 2)}
                </pre>
              </DetailDrawerSection>
            )}
            {selected.afterData && (
              <DetailDrawerSection heading="After">
                <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 text-xs">
                  {JSON.stringify(selected.afterData, null, 2)}
                </pre>
              </DetailDrawerSection>
            )}
          </>
        )}
      </DetailDrawer>
    </div>
  );
}
