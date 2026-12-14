import { DashboardLoadingSkeleton } from "@/components/layout/dashboard-loading-skeleton";

export default function UsersLoading() {
  return <DashboardLoadingSkeleton title="User Management" description="Loading user accounts..." variant="table" />;
}
