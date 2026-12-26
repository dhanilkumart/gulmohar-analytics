import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/scope";
import { prisma } from "@/lib/db/client";
import { recordActivity } from "@/lib/audit/activity-log";

async function requireAuth(roles?: Array<"superuser" | "admin" | "manager" | "operator">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const effectiveRoles = roles?.includes("admin") && !roles.includes("superuser")
    ? (["superuser", ...roles] as Array<"superuser" | "admin" | "manager" | "operator">)
    : roles;
  if (effectiveRoles && !effectiveRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return user;
}

export async function GET() {
  const scope = await requireAuth();
  if (scope instanceof NextResponse) return scope;

  const items = await prisma.$queryRawUnsafe<
    Array<{ id: string; name: string; unit: string; is_active: boolean }>
  >(
    `SELECT id::text, name, unit, is_active FROM wastage_items WHERE organization_id = $1::uuid AND is_active = true ORDER BY name ASC`,
    scope.organizationId
  );

  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const scope = await requireAuth(["admin", "manager"]);
  if (scope instanceof NextResponse) return scope;

  const body = (await req.json()) as { name?: string; unit?: string };
  const name = (body.name ?? "").trim();
  const unit = (body.unit ?? "").trim();

  if (!name || !unit) {
    return NextResponse.json({ error: "Item name and unit are required." }, { status: 400 });
  }

  const existing = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT id::text FROM wastage_items WHERE organization_id = $1::uuid AND LOWER(BTRIM(name)) = LOWER($2) LIMIT 1`,
    scope.organizationId,
    name
  );
  if (existing.length > 0) {
    return NextResponse.json({ error: "A wastage item with this name already exists." }, { status: 409 });
  }

  const created = await prisma.$queryRawUnsafe<
    Array<{ id: string; name: string; unit: string; is_active: boolean }>
  >(
    `INSERT INTO wastage_items (organization_id, name, unit) VALUES ($1::uuid, $2, $3) RETURNING id::text, name, unit, is_active`,
    scope.organizationId,
    name,
    unit
  );

  await recordActivity(prisma, {
    organizationId: scope.organizationId,
    actorUserId: scope.id,
    actorRole: scope.role,
    action: "CREATE",
    module: "MASTER_DATA",
    entityId: created[0].id,
    afterData: { name: created[0].name, unit: created[0].unit, isActive: created[0].is_active },
  });

  return NextResponse.json({ item: created[0] }, { status: 201 });
}

export async function PATCH(req: Request) {
  const scope = await requireAuth(["admin", "manager"]);
  if (scope instanceof NextResponse) return scope;

  const body = (await req.json()) as { id?: string; name?: string; unit?: string };
  const id = (body.id ?? "").trim();
  const name = (body.name ?? "").trim();
  const unit = (body.unit ?? "").trim();

  if (!id || !name || !unit) {
    return NextResponse.json({ error: "ID, item name, and unit are required." }, { status: 400 });
  }

  const updated = await prisma.$queryRawUnsafe<
    Array<{ id: string; name: string; unit: string; is_active: boolean }>
  >(
    `UPDATE wastage_items SET name = $1, unit = $2, updated_at = NOW() WHERE id = $3::uuid AND organization_id = $4::uuid RETURNING id::text, name, unit, is_active`,
    name,
    unit,
    id,
    scope.organizationId
  );

  if (updated.length === 0) {
    return NextResponse.json({ error: "Wastage item not found." }, { status: 404 });
  }

  await recordActivity(prisma, {
    organizationId: scope.organizationId,
    actorUserId: scope.id,
    actorRole: scope.role,
    action: "UPDATE",
    module: "MASTER_DATA",
    entityId: updated[0].id,
    afterData: { name: updated[0].name, unit: updated[0].unit, isActive: updated[0].is_active },
  });

  return NextResponse.json({ item: updated[0] });
}

export async function DELETE(req: Request) {
  const scope = await requireAuth(["admin", "manager"]);
  if (scope instanceof NextResponse) return scope;

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Item ID is required." }, { status: 400 });
  }

  await prisma.$executeRawUnsafe(
    `UPDATE wastage_items SET is_active = false, updated_at = NOW() WHERE id = $1::uuid AND organization_id = $2::uuid`,
    id,
    scope.organizationId
  );
  await recordActivity(prisma, {
    organizationId: scope.organizationId,
    actorUserId: scope.id,
    actorRole: scope.role,
    action: "STATUS_CHANGE",
    module: "MASTER_DATA",
    entityId: id,
    afterData: { isActive: false },
  });

  return NextResponse.json({ ok: true });
}

