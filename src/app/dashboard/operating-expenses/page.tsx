import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/scope";
import { PageContainer } from "@/components/layout/page-container";
import { OperatingExpensesDashboard } from "@/components/dashboard/operating-expenses-dashboard";

export const metadata = {
  title: "Operating Expenses | Gulmohar Restaurant",
  description: "Manage monthly operating expenses and expense categories.",
};

export default async function OperatingExpensesPage() {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "manager") {
    redirect("/dashboard/wastage");
  }

  return (
    <PageContainer
      title="Operating Expenses"
      description="Record operating expenses by category and track monthly expense trends."
    >
      <OperatingExpensesDashboard />
    </PageContainer>
  );
}

