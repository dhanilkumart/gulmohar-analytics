import { getRestaurantContext } from "@/lib/context/restaurant-context";
import { prisma } from "@/lib/db/client";
import { Scale, Hash, Package } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { MetricCard } from "@/components/dashboard/ui-kit";
import { WastageRecordsSection } from "@/components/dashboard/wastage-records-table";
import { num } from "@/lib/format";
import { parseGlobalRangeParams, type RawSearchParams } from "@/lib/date-range-params";
import { getActiveMasterOptions } from "@/lib/data";
import { getWastageAnalytics } from "@/lib/analytics/wastage-register";

export default async function WastagePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolvedRange = parseGlobalRangeParams(await searchParams);
  const { range } = resolvedRange;
  const context = await getRestaurantContext();

  const [wastageAnalytics, departments, masterOptions] = await Promise.all([
    getWastageAnalytics(range, context),
    prisma.department.findMany({
      where: { outletId: context.outletId, isActive: true },
      select: { id: true, name: true },
    }),
    getActiveMasterOptions(context.organizationId),
  ]);

  const departmentOptions = departments.map((d) => ({
    id: d.id,
    name: d.name,
  }));

  return (
    <PageContainer
      title="Wastage Register"
      description="Track quantity-only kitchen wastage by date, session, and master item."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Weight Wastage"
          value={`${num(wastageAnalytics.totalWeightKg)} Kg`}
          sub={`${wastageAnalytics.weightItems.length} weight-based items`}
          icon={Scale}
        />
        <MetricCard
          label="Count Wastage"
          value={`${num(wastageAnalytics.totalCountNos)} Nos`}
          sub={`${wastageAnalytics.countItems.length} count-based items`}
          icon={Hash}
        />
        <MetricCard
          label="Items Recorded"
          value={String(wastageAnalytics.consolidated.length)}
          sub="Distinct item-unit entries in period"
          icon={Package}
        />
      </div>

      <WastageRecordsSection
        preparationItems={[]}
        departments={departmentOptions}
        reasons={masterOptions.wastageReasons}
      />
    </PageContainer>
  );
}
