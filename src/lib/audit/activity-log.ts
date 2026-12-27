import { prisma } from "@/lib/db/client";

export type ActivityAction = "CREATE" | "UPDATE" | "DELETE" | "STATUS_CHANGE";
export type ActivityModule =
  | "PURCHASE"
  | "CONSUMPTION"
  | "EXPENSE"
  | "WASTAGE"
  | "BREAKAGE"
  | "MASTER_DATA"
  | "MAPPING";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "sessiontoken",
  "sessiontokenhash",
  "session_token_hash",
  "token",
  "secret",
  "apikey",
  "api_key",
]);

export function sanitizeAuditData(
  data: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!data) return null;
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) continue;
    cleaned[k] = v;
  }
  return cleaned;
}

export interface RecordActivityInput {
  organizationId: string;
  outletId?: string | null;
  actorUserId: string;
  actorRole: string;
  action: ActivityAction;
  module: ActivityModule;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}

type RawExecutor = {
  $executeRawUnsafe: (query: string, ...values: unknown[]) => Promise<unknown>;
};

export async function recordActivity(
  executor: RawExecutor,
  input: RecordActivityInput
): Promise<void> {
  const beforeJson = sanitizeAuditData(input.beforeData);
  const afterJson = sanitizeAuditData(input.afterData);

  await executor.$executeRawUnsafe(
    `INSERT INTO activity_logs
      (organization_id, outlet_id, actor_user_id, actor_role, action, module, entity_id, before_data, after_data)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::jsonb, $9::jsonb)`,
    input.organizationId,
    input.outletId ?? null,
    input.actorUserId,
    input.actorRole.toUpperCase(),
    input.action,
    input.module,
    input.entityId,
    beforeJson ? JSON.stringify(beforeJson) : null,
    afterJson ? JSON.stringify(afterJson) : null
  );
}

export interface ActivityVisibilityResult {
  allowed: boolean;
  organizationId: string;
  outletId: string | null;
  actorUserId: string | null;
  allowedModules: ActivityModule[] | null;
}

const OPERATION_MANAGER_MODULES: ActivityModule[] = [
  "PURCHASE",
  "CONSUMPTION",
  "EXPENSE",
  "WASTAGE",
  "BREAKAGE",
  "MASTER_DATA",
  "MAPPING",
];

export function resolveActivityVisibility(
  user: { id: string; role: string; organizationId: string },
  authorizedOutletId: string | null
): ActivityVisibilityResult {
  const role = user.role.toLowerCase();
  if (role === "superuser" || role === "admin") {
    return {
      allowed: true,
      organizationId: user.organizationId,
      outletId: null,
      actorUserId: null,
      allowedModules: null,
    };
  }
  if (role === "operation_manager") {
    return {
      allowed: true,
      organizationId: user.organizationId,
      outletId: authorizedOutletId,
      actorUserId: null,
      allowedModules: OPERATION_MANAGER_MODULES,
    };
  }
  if (role === "staff") {
    return {
      allowed: true,
      organizationId: user.organizationId,
      outletId: authorizedOutletId,
      actorUserId: user.id,
      allowedModules: null,
    };
  }
  return {
    allowed: false,
    organizationId: user.organizationId,
    outletId: authorizedOutletId,
    actorUserId: user.id,
    allowedModules: [],
  };
}

export async function queryActivityLogs(params: {
  visibility: ActivityVisibilityResult;
  moduleFilter?: string;
  actionFilter?: string;
  actorFilter?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const { visibility } = params;
  if (!visibility.allowed) {
    return { items: [], total: 0, page: 1, pageSize: 25 };
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [`al.organization_id = $1::uuid`];
  const values: unknown[] = [visibility.organizationId];
  let idx = 2;

  if (visibility.outletId) {
    conditions.push(`(al.outlet_id = $${idx}::uuid OR al.outlet_id IS NULL)`);
    values.push(visibility.outletId);
    idx++;
  }
  if (visibility.actorUserId) {
    conditions.push(`al.actor_user_id = $${idx}::uuid`);
    values.push(visibility.actorUserId);
    idx++;
  } else if (params.actorFilter && params.actorFilter !== "all") {
    conditions.push(`al.actor_user_id = $${idx}::uuid`);
    values.push(params.actorFilter);
    idx++;
  }
  if (visibility.allowedModules) {
    conditions.push(`al.module = ANY($${idx}::text[])`);
    values.push(visibility.allowedModules);
    idx++;
  }
  if (params.moduleFilter && params.moduleFilter !== "all") {
    conditions.push(`al.module = $${idx}`);
    values.push(params.moduleFilter);
    idx++;
  }
  if (params.actionFilter && params.actionFilter !== "all") {
    conditions.push(`al.action = $${idx}`);
    values.push(params.actionFilter);
    idx++;
  }
  if (params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)) {
    conditions.push(`al.created_at >= $${idx}::date`);
    values.push(params.from);
    idx++;
  }
  if (params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)) {
    conditions.push(`al.created_at < ($${idx}::date + INTERVAL '1 day')`);
    values.push(params.to);
    idx++;
  }

  const whereSql = conditions.join(" AND ");
  const countRows = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
    `SELECT COUNT(*)::int AS total FROM activity_logs al WHERE ${whereSql}`,
    ...values
  );
  const total = countRows[0]?.total ?? 0;

  const items = await prisma.$queryRawUnsafe<
    Array<{
      id: string;
      organization_id: string;
      outlet_id: string | null;
      actor_user_id: string;
      actor_name: string | null;
      actor_role: string;
      action: string;
      module: string;
      entity_id: string;
      before_data: unknown;
      after_data: unknown;
      created_at: Date;
    }>
  >(
    `SELECT
       al.id::text,
       al.organization_id::text,
       al.outlet_id::text,
       al.actor_user_id::text,
       COALESCE(ua.display_name, ua.username, 'Unknown User') AS actor_name,
       al.actor_role,
       al.action,
       al.module,
       al.entity_id,
       al.before_data,
       al.after_data,
       al.created_at
     FROM activity_logs al
     LEFT JOIN user_accounts ua ON ua.id = al.actor_user_id
     WHERE ${whereSql}
     ORDER BY al.created_at DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    ...values
  );

  return {
    items: items.map((r) => ({
      id: r.id,
      organizationId: r.organization_id,
      outletId: r.outlet_id,
      actorUserId: r.actor_user_id,
      actorName: r.actor_name ?? "Unknown User",
      actorRole: r.actor_role,
      action: r.action,
      module: r.module,
      entityId: r.entity_id,
      beforeData: r.before_data,
      afterData: r.after_data,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    })),
    total,
    page,
    pageSize,
  };
}
