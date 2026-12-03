import "server-only";

import { prisma } from "@/lib/db/client";
import type { OperatingCost } from "@/types";
import type { DateRange } from "./date-range";

export async function getOperatingCostsInRange(
  range: DateRange,
  outletId?: string
): Promise<OperatingCost[]> {
  const start = new Date(`${range.from}T00:00:00.000Z`);
  const end = new Date(`${range.to}T00:00:00.000Z`);

  const rows = await prisma.operatingExpenseEntry.findMany({
    where: {
      ...(outletId ? { outletId } : {}),
      expenseDate: { gte: start, lte: end },
    },
    include: {
      category: { select: { name: true } },
    },
    orderBy: { expenseDate: "asc" },
  });

  return rows.map((r) => ({
    date: r.expenseDate.toISOString().slice(0, 10),
    cost_type: r.category.name,
    category: r.category.name,
    amount: Number(r.amount),
  }));
}

export function getTotalOperatingCosts(operatingCosts: OperatingCost[]): number {
  return operatingCosts.reduce((sum, row) => sum + row.amount, 0);
}
