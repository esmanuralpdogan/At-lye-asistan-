"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminChartsGridProps } from "@/components/dashboard/admin-charts-grid";

function AdminChartsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Grafikler yükleniyor">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-92 w-full rounded-xl lg:col-span-7" />
        <Skeleton className="h-92 w-full rounded-xl lg:col-span-5" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

const LazyAdminChartsGrid = dynamic(
  () =>
    import("@/components/dashboard/admin-charts-grid").then(
      (mod) => mod.AdminChartsGrid
    ),
  {
    ssr: false,
    loading: () => <AdminChartsSkeleton />,
  }
);

export function AdminChartsLoader(props: AdminChartsGridProps) {
  return <LazyAdminChartsGrid {...props} />;
}
