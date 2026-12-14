import { PageContainer } from "@/components/layout/page-container";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardLoadingSkeletonProps {
  title: string;
  description?: string;
  variant?: "analytics" | "table" | "cards";
}

export function DashboardLoadingSkeleton({
  title,
  description = "Loading...",
  variant = "table",
}: DashboardLoadingSkeletonProps) {
  return (
    <PageContainer title={title} description={description}>
      {variant === "analytics" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : variant === "cards" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-9 w-64 rounded-xl" />
            <Skeleton className="h-9 w-40 rounded-xl" />
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      )}
    </PageContainer>
  );
}
