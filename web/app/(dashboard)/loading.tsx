import { Skeleton, Card } from "@/components/ui";

export default function DashboardLoading() {
  return (
    <div className="space-y-4">
      {/* Banner skeleton */}
      <Skeleton className="h-20 w-full rounded-2xl" />

      {/* 4 KPI skeletons */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-9 rounded-xl" />
            </div>
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </div>

      {/* Main content skeleton */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7 space-y-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </Card>
        <Card className="p-5 lg:col-span-5 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </Card>
      </div>
    </div>
  );
}
