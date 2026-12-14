import { PageContainer } from "@/components/layout/page-container";

export default function SalesLoading() {
  return (
    <PageContainer
      title="Sales Analytics"
      description="Loading revenue, order health, and product performance..."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border bg-card" />
        ))}
      </div>
      <div className="mt-6 h-80 animate-pulse rounded-xl border bg-card" />
    </PageContainer>
  );
}
