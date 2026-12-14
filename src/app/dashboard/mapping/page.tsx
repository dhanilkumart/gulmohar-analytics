import { PageContainer } from "@/components/layout/page-container";
import { MappingDashboard } from "@/components/dashboard/mapping-dashboard";

export const dynamic = "force-dynamic";

export default function MappingPage() {
  return (
    <PageContainer>
      <MappingDashboard />
    </PageContainer>
  );
}
