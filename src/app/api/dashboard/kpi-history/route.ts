import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/scope";
import { canAccessDashboardRoute } from "@/lib/auth/permissions";
import { getDashboardSalesScope } from "@/lib/auth/dashboard-sales-scope";
import { getAnalyticsKpiDashboardData } from "@/lib/analytics/analytics-kpis";
import { todayIstDateString } from "@/lib/analytics/menu-cost";
import { buildAnalyticsCacheKey, getOrSetAnalyticsCache } from "@/lib/cache/analytics-cache";
import { scheduleHeavyAnalytics } from "@/lib/analytics/query-scheduler";

export const KPI_KEY_MAP = {
  "total-sales": "totalSales",
  "net-orders": "netOrders",
  "total-pax": "totalPax",
  apc: "apc",
  aov: "aov",
  "average-sales": "averageSales",
  "total-purchases": "totalPurchases",
  "total-consumption": "totalConsumption",
  "estimated-contribution": "contribution",
  "cancelled-invoice-value": "cancelledInvoiceValue",
} as const;

export const VALID_KPI_KEYS = Object.keys(KPI_KEY_MAP) as Array<keyof typeof KPI_KEY_MAP>;

export type KpiHistoryKey = keyof typeof KPI_KEY_MAP;

export function isValidKpiKey(value: string | null): value is KpiHistoryKey {
  return value !== null && Object.prototype.hasOwnProperty.call(KPI_KEY_MAP, value);
}

export function getLastFiveCalendarMonths(istToday: string): Array<{
  month: string;
  label: string;
  from: string;
  to: string;
}> {
  const [yearStr, monthStr] = istToday.split("-");
  const baseYear = Number(yearStr);
  const baseMonth = Number(monthStr); // 1-12
  const months: Array<{ month: string; label: string; from: string; to: string }> = [];

  for (let offset = 4; offset >= 0; offset--) {
    const d = new Date(Date.UTC(baseYear, baseMonth - 1 - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
    months.push({
      month: ym,
      label,
      from: `${ym}-01`,
      to: `${ym}-${String(lastDay).padStart(2, "0")}`,
    });
  }
  return months;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    if (!canAccessDashboardRoute(user.role, "/dashboard")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const kpi = searchParams.get("kpi");
    if (!isValidKpiKey(kpi)) {
      return NextResponse.json({ error: "Invalid KPI key" }, { status: 400 });
    }

    const scope = await getDashboardSalesScope();
    const months = getLastFiveCalendarMonths(todayIstDateString());

    const points = await Promise.all(
      months.map(async (m) => {
        const key = `${buildAnalyticsCacheKey({
          domain: "analytics",
          organizationId: scope.organizationId ?? "default",
          outletId: scope.outletId,
          from: m.from,
          to: m.to,
        })}:kpi-month`;

        const data = await getOrSetAnalyticsCache(key, () =>
          scheduleHeavyAnalytics(() => getAnalyticsKpiDashboardData({ from: m.from, to: m.to }, scope))
        );

        const rawValue =
          kpi === "estimated-contribution"
            ? data.contribution.contribution
            : data[KPI_KEY_MAP[kpi]];
        const value = typeof rawValue === "number" ? rawValue : null;
        return {
          month: m.month,
          label: m.label,
          value,
          status: value === null ? ("unavailable" as const) : ("ok" as const),
        };
      })
    );

    return NextResponse.json({ kpi, points });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load KPI history";
    if (message.startsWith("UNAUTHORIZED")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (message.startsWith("FORBIDDEN")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to load KPI history" }, { status: 500 });
  }
}
