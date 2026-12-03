import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/scope";
import { PageContainer } from "@/components/layout/page-container";
import { PlDashboard } from "@/components/dashboard/pl-dashboard";

export const metadata = {
  title: "P&L Overview | Gulmohar Restaurant",
  description: "Monthly Profit & Loss overview using Net Sales, Actual Consumption, and Operating Expenses.",
};

export default async function PlPage() {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "manager") {
    redirect("/dashboard/wastage");
  }

  return (
    <PageContainer
      title="P&L / Financial Overview"
      description="Monthly Net Sales (excluding GST), Actual Consumption, Gross Profit, Operating Expenses, and Estimated Operating Result."
    >
      <PlDashboard />
    </PageContainer>
  );
}

