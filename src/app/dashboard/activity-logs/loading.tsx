import { DashboardLoadingSkeleton } from "@/components/layout/dashboard-loading-skeleton";

export default function ActivityLogsLoading() {
  return <DashboardLoadingSkeleton title="Activity Log" description="Loading audit trail..." variant="table" />;
}
