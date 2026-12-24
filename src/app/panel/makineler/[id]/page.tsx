import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  Archive,
  ArrowLeft,
  Calendar,
  Camera,
  CircleDollarSign,
  ClipboardList,
  Clock,
  MapPin,
  OctagonAlert,
  Pencil,
  Printer,
  ShieldAlert,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { MachineArchiveAction } from "@/components/machines/machine-archive-action";
import { MachineQrCard } from "@/components/machines/machine-qr-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FaultPriorityBadge,
  FaultStatusBadge,
  MachineArchivedBadge,
  MachineCriticalityBadge,
  MachineStatusBadge,
} from "@/components/ui/status-badges";
import { MACHINE_CRITICALITY_DESCRIPTIONS } from "@/lib/domain-labels";
import { formatCurrencyTry, formatDateTimeTr, formatDateTr } from "@/lib/format";
import { isAdminRole } from "@/lib/roles";
import { getRecentFaultsForMachine } from "@/server/faults";
import { getMachineDetailById } from "@/server/machines";
import { generateCachedQrSvg } from "@/server/qr-code";
import { buildMachineQrPath, buildMachineQrUrl } from "@/server/qr-tokens";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Makine Kartı",
  description: "Makine kimlik bilgileri, kritiklik seviyesi, saatlik duruş maliyeti ve bakım özeti.",
};

type MachineDetailPageProps = {
  params: Promise<{ id: string }>;
};

function MachineDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-72 w-full rounded-xl lg:col-span-7" />
        <Skeleton className="h-72 w-full rounded-xl lg:col-span-5" />
      </div>
    </div>
  );
}

async function MachineDetailContent({ params }: MachineDetailPageProps) {
  const { id } = await params;
  const { session, tenantDb } = await requireTenantSession(`/panel/makineler/${id}`);
  const isAdmin = isAdminRole(session.user.role);

  const machine = await getMachineDetailById(tenantDb, id);
  if (!machine) {
    notFound();
  }

  const [requestHeaders, recentFaults] = await Promise.all([
    headers(),
    getRecentFaultsForMachine(tenantDb, machine.id, 5),
  ]);
  const qrPath = buildMachineQrPath(machine.qrToken);
  const qrUrl = buildMachineQrUrl(machine.qrToken, requestHeaders);
  const qrSvg = await generateCachedQrSvg(qrUrl, 512);

  const isArchived = machine.archivedAt !== null;
  const brandModel = [machine.brand, machine.model].filter(Boolean).join(" • ");
  const effectiveHourlyCost =
    machine.hourlyDowntimeCost ?? machine.organizationHourlyDowntimeCost;
  const usingOrgDefaultCost =
    machine.hourlyDowntimeCost === null && machine.organizationHourlyDowntimeCost !== null;

  return (
    <div className="space-y-6">
      {isArchived ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-xl border border-status-warning/40 bg-status-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Archive aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-warning" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Bu makine arşivlenmiş durumda
              </p>
              <p className="text-xs leading-5 text-foreground-muted">
                Arşivlenme zamanı: {formatDateTimeTr(machine.archivedAt)}. Geçmiş verileri
                korunmaktadır; aktif envantere yeniden almak için arşivden geri alabilirsiniz.
              </p>
            </div>
          </div>

          {isAdmin ? (
            <div className="shrink-0">
              <MachineArchiveAction
                machineId={machine.id}
                machineName={machine.name}
                machineCode={machine.code}
                isArchived
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Makine Başlık Kartı */}
      <header className="rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <Link
          href="/panel/makineler"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Makine Envanterine Dön</span>
        </Link>

        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                {machine.code}
              </span>
              <MachineStatusBadge status={machine.status} />
              <MachineCriticalityBadge criticality={machine.criticality} />
              {isArchived ? <MachineArchivedBadge /> : null}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {machine.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground-muted">
              {brandModel ? <span>{brandModel}</span> : null}
              {machine.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin aria-hidden="true" className="size-4 shrink-0" />
                  <span>{machine.location}</span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isArchived ? (
              <Button asChild variant="destructive">
                <Link href={`/panel/arizalar/yeni?makine=${encodeURIComponent(machine.id)}`}>
                  <TriangleAlert aria-hidden="true" className="size-4" />
                  <span>Arıza Bildir</span>
                </Link>
              </Button>
            ) : null}

            <Button asChild variant="secondary">
              <Link href={`/panel/makineler/qr-etiketler?makine=${encodeURIComponent(machine.id)}`}>
                <Printer aria-hidden="true" className="size-4" />
                <span>QR Etiketi</span>
              </Link>
            </Button>

            {isAdmin ? (
              <>
                <Button asChild variant="outline">
                  <Link href={`/panel/makineler/${machine.id}/duzenle`}>
                    <Pencil aria-hidden="true" className="size-4" />
                    <span>Düzenle</span>
                  </Link>
                </Button>
                <MachineArchiveAction
                  machineId={machine.id}
                  machineName={machine.name}
                  machineCode={machine.code}
                  isArchived={isArchived}
                />
              </>
            ) : null}
          </div>
        </div>
      </header>

      {/* Özet Göstergeler */}
      <section aria-label="Makine özet göstergeleri">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <CircleDollarSign aria-hidden="true" className="size-4 text-primary" />
              <span>Saatlik Duruş Maliyeti</span>
            </dt>
            <dd className="mt-2 font-mono text-xl font-semibold text-foreground">
              {formatCurrencyTry(effectiveHourlyCost)}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              {usingOrgDefaultCost
                ? "İşletme varsayılan değeri"
                : machine.hourlyDowntimeCost !== null
                  ? "Makineye özel saatlik kayıp"
                  : "Henüz tanımlanmadı"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <Calendar aria-hidden="true" className="size-4 text-primary" />
              <span>Kurulum Tarihi</span>
            </dt>
            <dd className="mt-2 font-mono text-xl font-semibold text-foreground">
              {formatDateTr(machine.installedAt)}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Envanter kaydı: {formatDateTr(machine.createdAt)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <TriangleAlert aria-hidden="true" className="size-4 text-status-danger" />
              <span>Açık Arızalar</span>
            </dt>
            <dd className="mt-2 font-mono text-xl font-semibold text-foreground">
              {machine.openFaultCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Toplam kayıtlı arıza: {machine.totalFaultCount}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <Wrench aria-hidden="true" className="size-4 text-status-info" />
              <span>Bakım Kayıtları</span>
            </dt>
            <dd className="mt-2 font-mono text-xl font-semibold text-foreground">
              {machine.maintenanceLogCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Aktif periyodik plan: {machine.activePlanCount}
            </p>
          </div>
        </dl>
      </section>

      {/* Detaylı Bilgiler ve Geçmiş Alanı */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-border">
            <div className="flex items-center gap-2 text-primary">
              <ClipboardList aria-hidden="true" className="size-5" />
              <CardTitle>Envanter ve Teknik Bilgiler</CardTitle>
            </div>
            <CardDescription>
              Makinenin kimlik, konum, kritiklik ve maliyet bilgileri.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-border text-sm">
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Makine Kodu</dt>
                <dd className="font-mono font-semibold text-foreground sm:col-span-2">
                  {machine.code}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Seri Numarası</dt>
                <dd className="font-mono text-foreground sm:col-span-2">
                  {machine.serialNumber ?? "Belirtilmedi"}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Marka / Model</dt>
                <dd className="text-foreground sm:col-span-2">{brandModel || "Belirtilmedi"}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Atölye Konumu</dt>
                <dd className="text-foreground sm:col-span-2">
                  {machine.location ?? "Belirtilmedi"}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Kurulum Tarihi</dt>
                <dd className="text-foreground sm:col-span-2">
                  {formatDateTr(machine.installedAt)}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Kritiklik Seviyesi</dt>
                <dd className="space-y-1.5 sm:col-span-2">
                  <MachineCriticalityBadge criticality={machine.criticality} />
                  <p className="text-xs leading-5 text-foreground-muted">
                    {MACHINE_CRITICALITY_DESCRIPTIONS[machine.criticality]}
                  </p>
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Makine Durumu</dt>
                <dd className="sm:col-span-2">
                  <MachineStatusBadge status={machine.status} />
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Saatlik Duruş Maliyeti</dt>
                <dd className="font-mono font-semibold text-foreground sm:col-span-2">
                  {formatCurrencyTry(machine.hourlyDowntimeCost)}
                  {usingOrgDefaultCost ? (
                    <span className="ml-2 font-sans text-xs font-normal text-foreground-muted">
                      (İşletme varsayılanı: {formatCurrencyTry(machine.organizationHourlyDowntimeCost)})
                    </span>
                  ) : null}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt className="font-medium text-foreground-muted">Son Güncelleme</dt>
                <dd className="text-foreground-muted sm:col-span-2">
                  {formatDateTimeTr(machine.updatedAt)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <MachineQrCard
            machineId={machine.id}
            machineName={machine.name}
            machineCode={machine.code}
            qrPath={qrPath}
            qrUrl={qrUrl}
            qrSvgDataUrl={qrSvg.dataUrl}
            qrVersionTag={machine.qrVersionTag}
            isAdmin={isAdmin}
          />

          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex items-center gap-2 text-primary">
                <Clock aria-hidden="true" className="size-5" />
                <CardTitle>Arıza ve Bakım Geçmişi</CardTitle>
              </div>
              <CardDescription>
                Bu makineye ait arıza, onarım ve periyodik bakım zaman çizelgesi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs font-medium text-foreground-muted">Toplam Arıza</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-foreground">
                    {machine.totalFaultCount}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-muted p-3">
                  <p className="text-xs font-medium text-foreground-muted">Bakım İşlemi</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-foreground">
                    {machine.maintenanceLogCount}
                  </p>
                </div>
              </div>

              {recentFaults.length > 0 ? (
                <div className="space-y-3">
                  <ul className="space-y-2.5" aria-label="Makinenin son arıza bildirimleri">
                    {recentFaults.map((fault) => (
                      <li key={fault.id}>
                        <Link
                          href={`/panel/arizalar/${fault.id}`}
                          className="block rounded-lg border border-border bg-surface-muted/50 p-3 transition-colors hover:border-primary/40 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <FaultStatusBadge status={fault.status} />
                            <FaultPriorityBadge priority={fault.priority} />
                            {fault.machineStopped ? (
                              <Badge variant="danger">
                                <OctagonAlert aria-hidden="true" />
                                <span>Durdu</span>
                              </Badge>
                            ) : null}
                            {fault.photoCount > 0 ? (
                              <Badge variant="neutral">
                                <Camera aria-hidden="true" />
                                <span>{fault.photoCount}</span>
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-2 truncate text-sm font-semibold text-foreground">
                            {fault.title}
                          </p>
                          <p className="mt-0.5 text-xs text-foreground-muted">
                            {formatDateTimeTr(fault.startedAt)}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant="outline" className="w-full">
                    <Link href={`/panel/arizalar?makine=${encodeURIComponent(machine.id)}`}>
                      Bu Makinenin Tüm Arızalarını Gör
                    </Link>
                  </Button>
                </div>
              ) : (
                <EmptyState
                  icon={ShieldAlert}
                  title="Henüz arıza kaydı yok"
                  description="Bu makine için bildirilen arızalar burada listelenecektir."
                  action={
                    !isArchived ? (
                      <Button asChild variant="destructive">
                        <Link
                          href={`/panel/arizalar/yeni?makine=${encodeURIComponent(machine.id)}`}
                        >
                          <TriangleAlert aria-hidden="true" className="size-4" />
                          <span>Arıza Bildir</span>
                        </Link>
                      </Button>
                    ) : undefined
                  }
                  className="py-8"
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function MachineDetailPage(props: MachineDetailPageProps) {
  return (
    <Suspense fallback={<MachineDetailSkeleton />}>
      <MachineDetailContent {...props} />
    </Suspense>
  );
}
