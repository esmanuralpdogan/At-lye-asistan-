import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { MachineForm } from "@/components/machines/machine-form";
import { Skeleton } from "@/components/ui/skeleton";
import { isoToDateInputValue, numberToDecimalInputValue } from "@/lib/format";
import { getMachineDetailById } from "@/server/machines";
import { requireRoleWithTenantDb } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Makineyi Düzenle",
  description: "Kayıtlı makinenin envanter, kritiklik ve duruş maliyeti bilgilerini güncelleyin.",
};

type EditMachinePageProps = {
  params: Promise<{ id: string }>;
};

function EditMachinePageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

async function EditMachineContent({ params }: EditMachinePageProps) {
  const { id } = await params;
  const { tenantDb } = await requireRoleWithTenantDb(UserRole.ADMIN, {
    nextPath: `/panel/makineler/${id}/duzenle`,
  });

  const machine = await getMachineDetailById(tenantDb, id);
  if (!machine) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <header className="mx-auto w-full max-w-2xl">
        <Link
          href={`/panel/makineler/${machine.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Makine Kartına Dön</span>
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          Makineyi Düzenle
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          <strong className="font-semibold text-foreground">{machine.name}</strong> (
          <span className="font-mono">{machine.code}</span>) bilgilerini güncelleyin.
        </p>
      </header>

      <MachineForm
        mode="edit"
        machineId={machine.id}
        initialValues={{
          name: machine.name,
          code: machine.code,
          serialNumber: machine.serialNumber ?? "",
          brand: machine.brand ?? "",
          model: machine.model ?? "",
          location: machine.location ?? "",
          installedAt: isoToDateInputValue(machine.installedAt),
          criticality: machine.criticality,
          status: machine.status,
          hourlyDowntimeCost: numberToDecimalInputValue(machine.hourlyDowntimeCost),
        }}
        organizationHourlyDowntimeCost={machine.organizationHourlyDowntimeCost}
        cancelHref={`/panel/makineler/${machine.id}`}
      />
    </div>
  );
}

export default function EditMachinePage(props: EditMachinePageProps) {
  return (
    <Suspense fallback={<EditMachinePageSkeleton />}>
      <EditMachineContent {...props} />
    </Suspense>
  );
}
