import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { MachineForm } from "@/components/machines/machine-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRoleWithTenantDb } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Yeni Makine Ekle",
  description: "İşletmenizin makine envanterine yeni bir makine ekleyin.",
};

function NewMachinePageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

async function NewMachineContent() {
  const { session, tenantDb } = await requireRoleWithTenantDb(UserRole.ADMIN, {
    nextPath: "/panel/makineler/yeni",
  });

  const organization = await tenantDb.organization.findUnique({
    where: { id: session.user.organizationId },
    select: { hourlyDowntimeCost: true },
  });

  const orgHourlyCost = organization?.hourlyDowntimeCost
    ? organization.hourlyDowntimeCost.toNumber()
    : null;

  return (
    <div className="space-y-6">
      <header className="mx-auto w-full max-w-2xl">
        <Link
          href="/panel/makineler"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Makine Envanterine Dön</span>
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          Yeni Makine Ekle
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          {session.organization.name} envanterine yeni bir makine kaydedin. Zorunlu alanlar{" "}
          <span className="font-semibold text-status-danger">*</span> ile işaretlidir.
        </p>
      </header>

      <MachineForm
        mode="create"
        organizationHourlyDowntimeCost={orgHourlyCost}
        cancelHref="/panel/makineler"
      />
    </div>
  );
}

export default function NewMachinePage() {
  return (
    <Suspense fallback={<NewMachinePageSkeleton />}>
      <NewMachineContent />
    </Suspense>
  );
}
