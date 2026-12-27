import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/scope";
import { PageContainer } from "@/components/layout/page-container";
import { MenuCostDashboard } from "@/components/dashboard/menu-cost-dashboard";

export const metadata = {
  title: "Menu & Cost Management | Gulmohar Restaurant",
  description: "Manage restaurant menu items, categories, Petpooja matching, dish costs, and cost history.",
};

export default async function MenuCostPage() {
  const user = await requireUser();
  if (user.role !== "superuser" && user.role !== "admin" && user.role !== "manager") {
    redirect("/dashboard/wastage");
  }

  return (
    <PageContainer
      title="Menu & Cost Management"
      description="Manage dishes, categories, Petpooja item matching, and dish-wise cost history."
    >
      <MenuCostDashboard />
    </PageContainer>
  );
}

