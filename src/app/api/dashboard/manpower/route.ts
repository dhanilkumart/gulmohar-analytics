import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { restaurantConfig } from "@/config/restaurant";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";
import { getLiveManpowerOverview } from "@/lib/analytics/live-manpower";

async function requireAuthorizedUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }) };
  }
  if (user.role !== "admin" && user.role !== "manager") {
    return {
      errorResponse: NextResponse.json(
        { error: "Only administrators or managers can manage staff and attendance." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true, name: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? new Date().toISOString().slice(0, 10);

    const data = await getLiveManpowerOverview(outlet.id, date);
    return NextResponse.json({ success: true, outletName: outlet.name, ...data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load manpower data.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireAuthorizedUser();
    if (errorResponse) return errorResponse;

    const outlet = await prisma.outlet.findFirst({
      where: { organizationId: user!.organizationId, code: restaurantConfig.outletCode, isActive: true },
      select: { id: true },
    });
    if (!outlet) return NextResponse.json({ error: "Active outlet not configured." }, { status: 400 });

    const body = await request.json();
    const action = String(body?.action ?? "");

    if (action === "create_employee" || action === "update_employee") {
      const name = String(body.name ?? "").trim();
      const role = String(body.role ?? "").trim();
      const departmentId = String(body.departmentId ?? "");
      const employeeCode = String(body.employeeCode ?? "").trim() || `EMP-${Date.now().toString().slice(-5)}`;
      const employmentStatus = body.employmentStatus === "inactive" ? "inactive" : "active";

      if (!name) return NextResponse.json({ error: "Staff name is required." }, { status: 400 });
      if (!role) return NextResponse.json({ error: "Role is required." }, { status: 400 });
      if (!departmentId) return NextResponse.json({ error: "Department is required." }, { status: 400 });

      const dept = await prisma.department.findFirst({ where: { id: departmentId, outletId: outlet.id } });
      if (!dept) return NextResponse.json({ error: "Department not found for this outlet." }, { status: 404 });

      if (action === "create_employee") {
        const created = await prisma.employee.create({
          data: {
            outletId: outlet.id,
            departmentId,
            employeeCode,
            name,
            role,
            monthlySalary: new Prisma.Decimal("0.00"),
            employmentStatus,
          },
        });
        return NextResponse.json({ success: true, employee: created }, { status: 201 });
      } else {
        const id = String(body.id ?? "");
        const existing = await prisma.employee.findFirst({ where: { id, outletId: outlet.id } });
        if (!existing) return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
        const updated = await prisma.employee.update({
          where: { id },
          data: { departmentId, name, role, employmentStatus },
        });
        return NextResponse.json({ success: true, employee: updated });
      }
    }

    if (action === "record_attendance") {
      const employeeId = String(body.employeeId ?? "");
      const dateStr = String(body.attendanceDate ?? "");
      const status = String(body.status ?? "");
      const shift = body.shift ? String(body.shift).trim() : null;
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!employeeId) return NextResponse.json({ error: "Staff member is required." }, { status: 400 });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return NextResponse.json({ error: "Attendance date must be YYYY-MM-DD." }, { status: 400 });
      }
      if (!["present", "absent", "leave"].includes(status)) {
        return NextResponse.json({ error: "Status must be present, absent, or leave." }, { status: 400 });
      }

      const emp = await prisma.employee.findFirst({ where: { id: employeeId, outletId: outlet.id } });
      if (!emp) return NextResponse.json({ error: "Staff member not found." }, { status: 404 });

      const attendanceDate = new Date(`${dateStr}T00:00:00.000Z`);
      const saved = await prisma.attendanceRecord.upsert({
        where: { outletId_employeeId_attendanceDate: { outletId: outlet.id, employeeId, attendanceDate } },
        create: { outletId: outlet.id, employeeId, attendanceDate, status, shift, notes, recordedById: user!.id },
        update: { status, shift, notes, recordedById: user!.id },
      });
      return NextResponse.json({ success: true, attendance: saved });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Duplicate employee code." }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : "Unable to save changes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

