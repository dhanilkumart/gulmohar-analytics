import { DashboardLoadingSkeleton } from "@/components/layout/dashboard-loading-skeleton";

export default function DashboardLoading() {
  return (
    <DashboardLoadingSkeleton
      title="Dashboard"
      description="Loading core KPIs, sales, and P&L..."
      variant="analytics"
    />
  );
}
