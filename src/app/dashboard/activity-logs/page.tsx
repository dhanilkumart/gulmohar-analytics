import { PageContainer } from "@/components/layout/page-container";
import { ActivityLogsDashboard } from "@/components/dashboard/activity-logs-dashboard";

export default function ActivityLogsPage() {
  return (
    <PageContainer
      title="Activity Log"
      description="Read-only audit trail of operational and master-data changes."
    >
      <ActivityLogsDashboard />
    </PageContainer>
  );
}
