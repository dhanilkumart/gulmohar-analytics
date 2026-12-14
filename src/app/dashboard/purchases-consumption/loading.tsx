import { DashboardLoadingSkeleton } from "@/components/layout/dashboard-loading-skeleton";

export default function PurchasesConsumptionLoading() {
  return <DashboardLoadingSkeleton title="Purchases & Consumption" description="Loading transaction entries..." variant="table" />;
}
