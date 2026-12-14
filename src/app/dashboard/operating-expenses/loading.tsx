import { DashboardLoadingSkeleton } from "@/components/layout/dashboard-loading-skeleton";

export default function OperatingExpensesLoading() {
  return <DashboardLoadingSkeleton title="Operating Expenses" description="Loading expense entries..." variant="table" />;
}
