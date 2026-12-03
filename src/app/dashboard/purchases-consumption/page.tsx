import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/scope";
import { PageContainer } from "@/components/layout/page-container";
import { PurchasesConsumptionDashboard } from "@/components/dashboard/purchases-consumption-dashboard";

export const metadata = {
  title: "Purchases & Consumption | Gulmohar Restaurant",
  description: "Manage monthly category-wise purchases, consumption, and consumption percentage.",
};

export default async function PurchasesConsumptionPage() {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "manager") {
    redirect("/dashboard/wastage");
  }

  return (
    <PageContainer
      title="Purchases & Consumption"
      description="Record monthly category-wise purchases and consumption, and track consumption percentage against sales."
    >
      <PurchasesConsumptionDashboard />
    </PageContainer>
  );
}

