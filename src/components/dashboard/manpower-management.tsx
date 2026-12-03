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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormDialog, FormField } from "@/components/ui/form-kit";

interface DepartmentRow {
  id: string;
  name: string;
  departmentCode: string;
}

interface EmployeeRow {
  id: string;
  employeeCode: string;
  name: string;
  role: string;
  departmentId: string;
  departmentName: string;
  employmentStatus: string;
}

interface AttendanceRow {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  role: string;
  departmentName: string;
  status: string;
  shift: string | null;
  notes: string | null;
  recordedBy: string;
}

interface ManpowerPayload {
  date: string;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    presentCount: number;
    absentCount: number;
    leaveCount: number;
    attendanceRate: number | null;
  };
  departments: DepartmentRow[];
  employees: EmployeeRow[];
  attendance: AttendanceRow[];
}

export function ManpowerManagement() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<ManpowerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [empDialog, setEmpDialog] = useState<{ open: boolean; editing: EmployeeRow | null }>({ open: false, editing: null });
  const [empForm, setEmpForm] = useState({ name: "", role: "", departmentId: "", employeeCode: "", employmentStatus: "active" });

  const [attDialog, setAttDialog] = useState(false);
  const [attForm, setAttForm] = useState({ employeeId: "", attendanceDate: date, status: "present", shift: "Full Day", notes: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/manpower?date=${encodeURIComponent(date)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load manpower data");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load Staff & Attendance.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function postAction(payload: Record<string, unknown>, successMsg: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/dashboard/manpower", {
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

  const activeEmployees = useMemo(() => (data?.employees ?? []).filter((e) => e.employmentStatus === "active"), [data]);

  if (loading || !data) {
    return <div className="py-6 text-sm text-muted-foreground">Loading Staff &amp; Attendance...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="att-date">Attendance Date</Label>
          <Input id="att-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[170px]" />
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEmpForm({ name: "", role: "", departmentId: data.departments[0]?.id ?? "", employeeCode: "", employmentStatus: "active" });
              setEmpDialog({ open: true, editing: null });
            }}
          >
            Add Staff
          </Button>
          <Button
            onClick={() => {
              setAttForm({ employeeId: activeEmployees[0]?.id ?? "", attendanceDate: date, status: "present", shift: "Full Day", notes: "" });
              setAttDialog(true);
            }}
          >
            Record Attendance
          </Button>
        </div>
      </div>

      <Tabs defaultValue="attendance" className="space-y-4">
        <TabsList>
          <TabsTrigger value="attendance">Daily Attendance ({data.date})</TabsTrigger>
          <TabsTrigger value="staff">Staff Directory ({data.employees.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Attendance Records — {data.date}</CardTitle>
              <CardDescription>
                Present: {data.summary.presentCount} | Absent: {data.summary.absentCount} | Leave: {data.summary.leaveCount}
                {data.summary.attendanceRate !== null ? ` (${data.summary.attendanceRate}%)` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.attendance.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.employeeName}</TableCell>
                      <TableCell>{a.departmentName}</TableCell>
                      <TableCell>{a.role}</TableCell>
                      <TableCell>
                        <Badge variant={a.status === "present" ? "default" : a.status === "leave" ? "secondary" : "destructive"}>
                          {a.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{a.shift ?? "—"}</TableCell>
                      <TableCell>{a.notes ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                  {data.attendance.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No attendance recorded for {data.date}.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle>Staff Directory</CardTitle>
              <CardDescription>Active and inactive staff members.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.employees.map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell className="font-medium">{emp.name}</TableCell>
                      <TableCell>{emp.employeeCode}</TableCell>
                      <TableCell>{emp.departmentName}</TableCell>
                      <TableCell>{emp.role}</TableCell>
                      <TableCell><Badge variant={emp.employmentStatus === "active" ? "default" : "secondary"}>{emp.employmentStatus}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEmpForm({
                              name: emp.name,
                              role: emp.role,
                              departmentId: emp.departmentId,
                              employeeCode: emp.employeeCode,
                              employmentStatus: emp.employmentStatus,
                            });
                            setEmpDialog({ open: true, editing: emp });
                          }}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {data.employees.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No staff members added yet.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={empDialog.open}
        onOpenChange={(open) => setEmpDialog((s) => ({ ...s, open }))}
        title={empDialog.editing ? "Edit Staff Member" : "Add Staff Member"}
        saving={saving}
        onCancel={() => setEmpDialog({ open: false, editing: null })}
        onSubmit={async () => {
          const ok = await postAction(
            { action: empDialog.editing ? "update_employee" : "create_employee", id: empDialog.editing?.id, ...empForm },
            "Staff member saved."
          );
          if (ok) setEmpDialog({ open: false, editing: null });
        }}
      >
        <FormField label="Staff Name" required><Input value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} /></FormField>
        <FormField label="Role" required><Input value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })} /></FormField>
        <FormField label="Department" required>
          <Select value={empForm.departmentId} onValueChange={(v) => setEmpForm({ ...empForm, departmentId: v })}>
            <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
            <SelectContent>{data.departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      </FormDialog>

      <FormDialog
        open={attDialog}
        onOpenChange={setAttDialog}
        title="Record Attendance"
        saving={saving}
        onCancel={() => setAttDialog(false)}
        onSubmit={async () => {
          const ok = await postAction({ action: "record_attendance", ...attForm }, "Attendance recorded.");
          if (ok) setAttDialog(false);
        }}
      >
        <FormField label="Staff Member" required>
          <Select value={attForm.employeeId} onValueChange={(v) => setAttForm({ ...attForm, employeeId: v })}>
            <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
            <SelectContent>{activeEmployees.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Date" required><Input type="date" value={attForm.attendanceDate} onChange={(e) => setAttForm({ ...attForm, attendanceDate: e.target.value })} /></FormField>
          <FormField label="Status" required>
            <Select value={attForm.status} onValueChange={(v) => setAttForm({ ...attForm, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
                <SelectItem value="leave">Leave</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
        <FormField label="Shift (optional)"><Input value={attForm.shift} onChange={(e) => setAttForm({ ...attForm, shift: e.target.value })} /></FormField>
        <FormField label="Notes (optional)"><Input value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} /></FormField>
      </FormDialog>
    </div>
  );
}

