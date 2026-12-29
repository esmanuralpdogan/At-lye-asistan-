import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Archive,
  ArrowRight,
  Building2,
  ClipboardList,
  Cog,
  LayoutDashboard,
  MapPin,
  QrCode,
  ShieldAlert,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RoleBadge } from "@/components/ui/role-badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  MachineArchivedBadge,
  MachineCriticalityBadge,
  MachineStatusBadge,
  RecurringFaultBadge,
} from "@/components/ui/status-badges";
import {
  FAULT_CATEGORY_LABELS,
  MACHINE_CRITICALITY_DESCRIPTIONS,
} from "@/lib/domain-labels";
import { formatDateTimeTr } from "@/lib/format";
import { getMachineByQrToken } from "@/server/machines";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Makine Hızlı Erişim (QR)",
  description: "QR kodu okutulan makinenin özeti ve hızlı arıza bildirimi ekranı.",
  robots: { index: false, follow: false },
};

type MachineQrScanPageProps = {
  params: Promise<{ token: string }>;
};

function MachineQrScanSkeleton() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface-muted">
      <div className="border-b border-border bg-surface px-4 py-3">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <main className="mx-auto w-full max-w-lg flex-1 space-y-4 px-4 py-6">
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </main>
    </div>
  );
}

function safeDecodeToken(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return "";
  }
}

async function MachineQrScanContent({ params }: MachineQrScanPageProps) {
  const { token } = await params;
  const decodedToken = safeDecodeToken(token);
  const nextPath = `/m/${encodeURIComponent(decodedToken || token)}`;

  const { session, tenantDb } = await requireTenantSession(nextPath);
  const machine = await getMachineByQrToken(tenantDb, decodedToken);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface-muted">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 px-4 py-2.5 backdrop-blur-xs">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <Link href="/panel" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                Atölye Asistanı
              </span>
              <span className="block truncate text-xs text-foreground-muted">
                {session.organization.name}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle variant="compact" />
            <Button asChild variant="outline" size="sm">
              <Link href="/panel">
                <LayoutDashboard aria-hidden="true" className="size-4" />
                <span>Panel</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-start gap-4 px-4 py-6 pb-10">
        {!machine ? (
          <Card className="border-status-danger/30">
            <CardHeader>
              <div className="flex size-12 items-center justify-center rounded-xl bg-status-danger/10 text-status-danger">
                <ShieldAlert aria-hidden="true" className="size-6" />
              </div>
              <CardTitle className="mt-3 text-xl">Makine bulunamadı</CardTitle>
              <CardDescription className="text-sm leading-6">
                Bu QR kodu <strong>{session.organization.name}</strong> işletmesine ait aktif bir
                makineyle eşleşmedi. Etiket eski olabilir, yenilenmiş olabilir ya da başka bir
                işletmeye ait olabilir.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button asChild size="lg" className="w-full">
                <Link href="/panel/makineler">
                  <Cog aria-hidden="true" className="size-4" />
                  <span>Makine Envanterine Git</span>
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link href="/panel">
                  <LayoutDashboard aria-hidden="true" className="size-4" />
                  <span>Özet Panele Dön</span>
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* İşletme ve Oturum Doğrulama Şeridi */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-foreground-muted">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                <QrCode aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span className="truncate">{session.user.fullName}</span>
              </span>
              <RoleBadge role={session.user.role} />
            </div>

            {machine.archivedAt ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-3 rounded-xl border border-status-warning/40 bg-status-warning/10 p-4"
              >
                <Archive
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-status-warning"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Bu makine arşivlenmiş durumda
                  </p>
                  <p className="text-xs leading-5 text-foreground-muted">
                    Arşivlenme zamanı: {formatDateTimeTr(machine.archivedAt)}. Arşivlenmiş makineler
                    için yeni arıza bildirimi oluşturulamaz. Yöneticinizle iletişime geçebilirsiniz.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Makine Özet Kartı */}
            <Card>
              <CardHeader className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-sm font-semibold text-foreground">
                    {machine.code}
                  </span>
                  <MachineStatusBadge status={machine.status} />
                  <MachineCriticalityBadge criticality={machine.criticality} />
                  {machine.hasRecurringFault ? (
                    <RecurringFaultBadge count={machine.recurringFaultHighestCount} />
                  ) : null}
                  {machine.archivedAt ? <MachineArchivedBadge /> : null}
                </div>

                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    {machine.name}
                  </h1>
                  {machine.brand || machine.model ? (
                    <p className="mt-1 text-sm text-foreground-muted">
                      {[machine.brand, machine.model].filter(Boolean).join(" • ")}
                    </p>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {/* Birincil Aksiyon: 1 Dokunuşla Arıza Bildir */}
                {!machine.archivedAt ? (
                  <Button
                    asChild
                    size="lg"
                    variant="destructive"
                    className="min-h-14 w-full text-base font-semibold shadow-sm"
                  >
                    <Link href={`/panel/arizalar/yeni?makine=${encodeURIComponent(machine.id)}`}>
                      <TriangleAlert aria-hidden="true" className="size-5" />
                      <span>Arıza Bildir</span>
                      <ArrowRight aria-hidden="true" className="ml-auto size-5" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="outline"
                    disabled
                    className="min-h-14 w-full text-base font-semibold"
                  >
                    <TriangleAlert aria-hidden="true" className="size-5" />
                    <span>Arşivli Makine — Arıza Bildirilemez</span>
                  </Button>
                )}

                {machine.hasRecurringFault && machine.recurringFaultTopCategory ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-status-danger/35 bg-status-danger/10 px-3.5 py-2.5 text-xs leading-5 text-foreground"
                  >
                    <strong className="font-semibold">Tekrar Eden Arıza:</strong> Son 30
                    günde{" "}
                    <strong>
                      {FAULT_CATEGORY_LABELS[machine.recurringFaultTopCategory]}
                    </strong>{" "}
                    kategorisinde {machine.recurringFaultHighestCount} arıza kaydedildi.
                  </div>
                ) : null}

                {machine.openFaultCount > 0 ? (
                  <div
                    role="status"
                    className="flex items-center justify-between gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-2.5"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <TriangleAlert
                        aria-hidden="true"
                        className="size-4 shrink-0 text-status-danger"
                      />
                      <span>Bu makinede açık arıza kaydı var</span>
                    </span>
                    <Badge variant="danger">{machine.openFaultCount} açık</Badge>
                  </div>
                ) : null}

                {/* Makine Kimlik Özeti */}
                <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-muted/70 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
                      <MapPin aria-hidden="true" className="size-3.5" />
                      <span>Konum</span>
                    </dt>
                    <dd className="mt-1 font-semibold text-foreground">
                      {machine.location ?? "Belirtilmedi"}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
                      <Building2 aria-hidden="true" className="size-3.5" />
                      <span>Seri Numarası</span>
                    </dt>
                    <dd className="mt-1 break-all font-mono font-medium text-foreground">
                      {machine.serialNumber ?? "—"}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-foreground-muted">Kritiklik Notu</dt>
                    <dd className="mt-1 text-xs leading-5 text-foreground-muted">
                      {MACHINE_CRITICALITY_DESCRIPTIONS[machine.criticality]}
                    </dd>
                  </div>
                </dl>

                {/* İkincil Gezinme */}
                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  <Button asChild variant="secondary" size="lg" className="w-full">
                    <Link href={`/panel/makineler/${machine.id}`}>
                      <ClipboardList aria-hidden="true" className="size-4" />
                      <span>Makine Kartı</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg" className="w-full">
                    <Link href="/panel/makineler">
                      <Cog aria-hidden="true" className="size-4" />
                      <span>Tüm Makineler</span>
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}

export default function MachineQrScanPage(props: MachineQrScanPageProps) {
  return (
    <Suspense fallback={<MachineQrScanSkeleton />}>
      <MachineQrScanContent {...props} />
    </Suspense>
  );
}
