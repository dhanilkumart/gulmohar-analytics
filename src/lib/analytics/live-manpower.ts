import { prisma } from "@/lib/db/client";

export type AttendanceStatus = "present" | "absent" | "leave";

export function calculateAttendanceSummary(records: Array<{ status: string }>) {
  let presentCount = 0;
  let absentCount = 0;
  let leaveCount = 0;
  for (const r of records) {
    if (r.status === "present") presentCount++;
    else if (r.status === "absent") absentCount++;
    else if (r.status === "leave") leaveCount++;
  }
  const total = presentCount + absentCount + leaveCount;
  const attendanceRate = total > 0 ? Number(((presentCount / total) * 100).toFixed(1)) : null;
  return { presentCount, absentCount, leaveCount, total, attendanceRate };
}

export async function getLiveManpowerOverview(outletId: string, dateStr: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error("Date must be in YYYY-MM-DD format.");
  }
  const targetDate = new Date(`${dateStr}T00:00:00.000Z`);

  const [departments, employees, dayAttendance] = await Promise.all([
    prisma.department.findMany({
      where: { outletId, isActive: true },
      select: { id: true, name: true, departmentCode: true },
      orderBy: { name: "asc" },
    }),
    prisma.employee.findMany({
      where: { outletId },
      include: { department: { select: { id: true, name: true } } },
      orderBy: [{ employmentStatus: "asc" }, { name: "asc" }],
    }),
    prisma.attendanceRecord.findMany({
      where: { outletId, attendanceDate: targetDate },
      include: {
        employee: {
          select: { id: true, name: true, employeeCode: true, role: true, department: { select: { name: true } } },
        },
        recordedBy: { select: { displayName: true, username: true } },
      },
      orderBy: { employee: { name: "asc" } },
    }),
  ]);

  const summary = calculateAttendanceSummary(dayAttendance);
  const activeEmployees = employees.filter((e) => e.employmentStatus === "active").length;

  return {
    date: dateStr,
    summary: {
      totalEmployees: employees.length,
      activeEmployees,
      ...summary,
    },
    departments,
    employees: employees.map((e) => ({
      id: e.id,
      employeeCode: e.employeeCode,
      name: e.name,
      role: e.role,
      departmentId: e.departmentId,
      departmentName: e.department.name,
      employmentStatus: e.employmentStatus,
    })),
    attendance: dayAttendance.map((a) => ({
      id: a.id,
      employeeId: a.employeeId,
      employeeName: a.employee.name,
      employeeCode: a.employee.employeeCode,
      role: a.employee.role,
      departmentName: a.employee.department.name,
      status: a.status,
      shift: a.shift,
      notes: a.notes,
      recordedBy: a.recordedBy?.displayName ?? a.recordedBy?.username ?? "System",
    })),
  };
}

