import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowLeft,
  Clock,
  Cog,
  Info,
  Timer,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { AdminChartsLoader } from "@/components/dashboard/admin-charts-loader";
import { AdminDashboardControls } from "@/components/dashboard/admin-dashboard-controls";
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
import { MachineStatusBadge } from "@/components/ui/status-badges";
import {
  formatCurrencyTry,
  formatDateTimeTr,
  formatDurationMinutesTr,
  formatHoursTr,
} from "@/lib/format";
import {
  buildAdminDashboardQueryString,
  formatDateKeyTr,
  resolveAdminDashboardDateRange,
} from "@/lib/validation/admin-dashboard";
import { getCachedAdminDashboardData } from "@/server/admin-dashboard";
import { requireRoleWithTenantDb } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Yönetici Paneli",
  description:
    "İşletme genelinde açık arızalar, ortalama çözüm süresi, duruş saatleri ve tahmini maliyet analizi.",
};

type AdminDashboardPageProps = {
  searchParams: Promise<{
    aralik?: string;
    baslangic?: string;
    bitis?: string;
  }>;
};

function AdminDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-88 w-full rounded-xl lg:col-span-7" />
        <Skeleton className="h-88 w-full rounded-xl lg:col-span-5" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

async function AdminDashboardContent({ searchParams }: AdminDashboardPageProps) {
  const { session } = await requireRoleWithTenantDb(UserRole.ADMIN, {
    nextPath: "/panel/yonetim",
  });

  const rawSearchParams = await searchParams;
  const range = resolveAdminDashboardDateRange({
    aralik: typeof rawSearchParams.aralik === "string" ? rawSearchParams.aralik : undefined,
    baslangic:
      typeof rawSearchParams.baslangic === "string" ? rawSearchParams.baslangic : undefined,
    bitis: typeof rawSearchParams.bitis === "string" ? rawSearchParams.bitis : undefined,
  });

  const snapshot = await getCachedAdminDashboardData(
    session.user.organizationId,
    range.fromDateKey,
    range.toDateKey
  );

  const exportQueryString = buildAdminDashboardQueryString({
    preset: range.preset,
    fromDateKey: range.fromDateKey,
    toDateKey: range.toDateKey,
  });
  const csvExportUrl = exportQueryString
    ? `/api/admin/dashboard/export?${exportQueryString}`
    : "/api/admin/dashboard/export";

  const { kpis } = snapshot;

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Yalnızca yazdırma / PDF çıktısında görünen kurumsal rapor üst başlığı */}
      <header className="hidden border-b-2 border-paper-ink pb-4 text-paper-ink print:block">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-paper-ink-muted">
              Atölye Asistanı — Yönetici Özet Raporu
            </p>
            <h1 className="mt-1 text-2xl font-bold text-paper-ink">
              {snapshot.organizationName}
            </h1>
            {snapshot.organizationSector ? (
              <p className="text-xs text-paper-ink-muted">{snapshot.organizationSector}</p>
            ) : null}
          </div>
          <div className="text-right text-xs text-paper-ink-muted">
            <p className="font-semibold text-paper-ink">
              Dönem: {formatDateKeyTr(range.fromDateKey)} – {formatDateKeyTr(range.toDateKey)}
            </p>
            <p className="mt-0.5">({range.label} · {range.dayCount} gün)</p>
            <p className="mt-0.5">Oluşturulma: {formatDateTimeTr(snapshot.generatedAt)}</p>
          </div>
        </div>
      </header>

      {/* Ekran Üst Başlığı */}
      <header className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6 print:hidden">
        <div>
          <Link
            href="/panel"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            <span>Özet Panele Dön</span>
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Yönetici Paneli
          </h1>
          <p className="mt-1 text-sm leading-6 text-foreground-muted">
            {snapshot.organizationName} — duruş süresi, arıza trendi ve tahmini bakım maliyet özeti.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/panel/arizalar">Arıza Listesi</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/panel/makineler">Makineler</Link>
          </Button>
        </div>
      </header>

      {/* Tarih Aralığı Filtresi ve Rapor Aksiyonları */}
      <AdminDashboardControls
        preset={range.preset}
        fromDateKey={range.fromDateKey}
        toDateKey={range.toDateKey}
        dayCount={range.dayCount}
        generatedAt={snapshot.generatedAt}
        csvExportUrl={csvExportUrl}
        validationError={range.validationError}
      />

      {/* En Önemli 4 KPI Kartı (İlk Bakışta Durum Özeti) */}
      <section aria-label="Temel performans göstergeleri">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4 print:gap-3">
          {/* KPI 1: Açık Arıza */}
          <div className="dashboard-print-card rounded-xl border border-border bg-surface p-5 shadow-xs">
            <dt className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground-muted">
              <span>Açık Arıza</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-danger/10 text-status-danger">
                <TriangleAlert aria-hidden="true" className="size-5" />
              </span>
            </dt>
            <dd className="mt-3 font-mono text-3xl font-bold tracking-tight text-foreground">
              {kpis.openFaultCount}
            </dd>
            <dd className="mt-2 space-y-0.5 text-xs leading-5 text-foreground-muted">
              <p>
                <strong className="text-foreground">{kpis.stoppedOpenFaultCount}</strong> makine
                duruşta · dönemde toplam{" "}
                <strong className="text-foreground">{kpis.periodFaultCount}</strong> arıza
              </p>
              {kpis.totalOrgOpenFaultCount !== kpis.openFaultCount ? (
                <p>
                  İşletme geneli tüm açık arızalar:{" "}
                  <strong className="text-status-danger">{kpis.totalOrgOpenFaultCount}</strong>
                </p>
              ) : null}
            </dd>
          </div>

          {/* KPI 2: Ortalama Çözüm Süresi */}
          <div className="dashboard-print-card rounded-xl border border-border bg-surface p-5 shadow-xs">
            <dt className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground-muted">
              <span>Ortalama Çözüm Süresi</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-info/10 text-status-info">
                <Timer aria-hidden="true" className="size-5" />
              </span>
            </dt>
            <dd className="mt-3 font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {formatDurationMinutesTr(kpis.avgResolutionMinutes)}
            </dd>
            <dd className="mt-2 text-xs leading-5 text-foreground-muted">
              {kpis.resolvedFaultCount > 0 ? (
                <>
                  Dönemde çözülen{" "}
                  <strong className="text-foreground">{kpis.resolvedFaultCount}</strong> arızanın
                  ortalaması
                </>
              ) : (
                "Seçili dönemde çözülen arıza kaydı bulunmuyor"
              )}
            </dd>
          </div>

          {/* KPI 3: Toplam Duruş Saati */}
          <div className="dashboard-print-card rounded-xl border border-border bg-surface p-5 shadow-xs">
            <dt className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground-muted">
              <span>Toplam Duruş Saati</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-warning/10 text-status-warning">
                <Clock aria-hidden="true" className="size-5" />
              </span>
            </dt>
            <dd className="mt-3 font-mono text-3xl font-bold tracking-tight text-foreground">
              {formatHoursTr(kpis.totalDowntimeHours)}
            </dd>
            <dd className="mt-2 text-xs leading-5 text-foreground-muted">
              <strong className="font-mono text-foreground">{kpis.totalDowntimeMinutes} dk</strong>{" "}
              · {kpis.stoppedFaultCount} makine duruşlu arıza
            </dd>
          </div>

          {/* KPI 4: Tahmini Maliyet */}
          <div className="dashboard-print-card rounded-xl border border-primary/35 bg-primary/5 p-5 shadow-xs">
            <dt className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground-muted">
              <span>Tahmini Maliyet</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Wallet aria-hidden="true" className="size-5" />
              </span>
            </dt>
            <dd className="mt-3 font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {formatCurrencyTry(kpis.totalEstimatedCost)}
            </dd>
            <dd className="mt-2 space-y-0.5 text-xs leading-5 text-foreground-muted">
              <p>
                Duruş kaybı:{" "}
                <strong className="font-mono text-foreground">
                  {formatCurrencyTry(kpis.downtimeCost)}
                </strong>
              </p>
              <p>
                Parça / bakım gideri:{" "}
                <strong className="font-mono text-foreground">
                  {formatCurrencyTry(kpis.partsCost)}
                </strong>
              </p>
            </dd>
          </div>
        </dl>
      </section>

      {/* Maliyet Formülü Açıklaması */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-5 text-foreground-muted shadow-2xs"
      >
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          <strong className="text-foreground">Maliyet hesabı:</strong>{" "}
          <span>Tahmini Maliyet = (Duruş Saati × Saatlik Duruş Maliyeti) + Parça / Bakım Gideri.</span>{" "}
          Makineye özel saatlik duruş maliyeti tanımlı değilse işletme varsayılanı (
          <strong className="font-mono text-foreground">
            {kpis.organizationHourlyDowntimeCost !== null
              ? `${formatCurrencyTry(kpis.organizationHourlyDowntimeCost)}/saat`
              : "tanımlı değil"}
          </strong>
          ) uygulanır. Parça / bakım gideri, arıza onarımı ({formatCurrencyTry(kpis.correctivePartsCost)})
          ve planlı bakım ({formatCurrencyTry(kpis.preventivePartsCost)}) kayıtlarını kapsar.
        </p>
      </div>

      {/* Grafikler (Dinamik Yüklenen Recharts Bileşenleri) */}
      <AdminChartsLoader
        monthlyDowntime={snapshot.monthlyDowntime}
        machineBreakdown={snapshot.machineBreakdown}
        categoryDistribution={snapshot.categoryDistribution}
      />

      {/* Ayrıntı: Makine Bazlı Duruş ve Maliyet Özeti */}
      <Card className="dashboard-print-card">
        <CardHeader>
          <div className="flex items-center gap-2 text-primary">
            <Cog aria-hidden="true" className="size-5 shrink-0" />
            <CardTitle>Makine Bazlı Duruş ve Maliyet Ayrıntısı</CardTitle>
          </div>
          <CardDescription>
            Her makinenin seçili dönemdeki arıza adedi, duruş saati, saatlik maliyeti, parça gideri ve
            toplam tahmini maliyeti
          </CardDescription>
        </CardHeader>
        <CardContent>
          {snapshot.machineBreakdown.length === 0 ? (
            <EmptyState
              icon={Cog}
              title="Kayıtlı makine bulunamadı"
              description="Makine envanterine ekipman eklediğinizde duruş ve maliyet özeti burada listelenir."
              action={
                <Button asChild>
                  <Link href="/panel/makineler/yeni">Yeni Makine Ekle</Link>
                </Button>
              }
            />
          ) : (
            <>
              {/* Masaüstü ve Yazdırma Tablosu */}
              <div className="hidden overflow-x-auto md:block print:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-semibold text-foreground-muted">
                      <th scope="col" className="py-3 pr-4">
                        Makine
                      </th>
                      <th scope="col" className="px-3 py-3">
                        Durum
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Arıza
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Duruş Saati
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Saatlik Maliyet
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Duruş Maliyeti
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Parça / Bakım
                      </th>
                      <th scope="col" className="py-3 pl-3 text-right">
                        Toplam Maliyet
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.machineBreakdown.map((machine) => (
                      <tr
                        key={machine.machineId}
                        className="transition-colors hover:bg-surface-muted/50"
                      >
                        <td className="py-3 pr-4">
                          <Link
                            href={`/panel/makineler/${machine.machineId}`}
                            className="group inline-flex flex-col rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                          >
                            <span className="flex items-center gap-2 font-semibold text-foreground group-hover:text-primary group-hover:underline">
                              <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-xs">
                                {machine.code}
                              </span>
                              <span>{machine.name}</span>
                              {machine.isArchived ? (
                                <Badge variant="neutral">Arşiv</Badge>
                              ) : null}
                            </span>
                            {machine.location ? (
                              <span className="mt-0.5 text-xs text-foreground-muted">
                                {machine.location}
                              </span>
                            ) : null}
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          <MachineStatusBadge status={machine.status} />
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-foreground">
                          {machine.faultCount}
                          {machine.openFaultCount > 0 ? (
                            <span className="block text-[11px] font-normal text-status-danger">
                              {machine.openFaultCount} açık
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-foreground">
                          {formatHoursTr(machine.downtimeHours)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-foreground-muted">
                          {machine.hourlyRate > 0 ? (
                            <>
                              {formatCurrencyTry(machine.hourlyRate)}/sa
                              {machine.usesOrgFallbackRate ? (
                                <span className="block text-[11px]">Varsayılan</span>
                              ) : null}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-foreground">
                          {formatCurrencyTry(machine.downtimeCost)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-foreground">
                          {formatCurrencyTry(machine.partsCost)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono font-bold text-foreground">
                          {formatCurrencyTry(machine.totalCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border bg-surface-muted/60 font-semibold text-foreground">
                      <td colSpan={2} className="py-3 pr-4">
                        Dönem Genel Toplamı ({snapshot.machineBreakdown.length} makine)
                      </td>
                      <td className="px-3 py-3 text-right font-mono">{kpis.periodFaultCount}</td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatHoursTr(kpis.totalDowntimeHours)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-foreground-muted">—</td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatCurrencyTry(kpis.downtimeCost)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatCurrencyTry(kpis.partsCost)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-bold text-primary">
                        {formatCurrencyTry(kpis.totalEstimatedCost)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Mobil Kart Görünümü (360px+ okunaklı) */}
              <div className="space-y-3 md:hidden print:hidden">
                {snapshot.machineBreakdown.map((machine) => (
                  <article
                    key={machine.machineId}
                    className="rounded-xl border border-border bg-surface-muted/40 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/panel/makineler/${machine.machineId}`}
                          className="inline-flex flex-wrap items-center gap-1.5 font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-xs">
                            {machine.code}
                          </span>
                          <span className="truncate">{machine.name}</span>
                        </Link>
                        {machine.location ? (
                          <p className="mt-0.5 text-xs text-foreground-muted">
                            {machine.location}
                          </p>
                        ) : null}
                      </div>
                      <MachineStatusBadge status={machine.status} />
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-3 text-xs">
                      <div>
                        <dt className="text-foreground-muted">Arıza Sayısı</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                          {machine.faultCount}
                          {machine.openFaultCount > 0 ? (
                            <span className="ml-1 text-xs text-status-danger">
                              ({machine.openFaultCount} açık)
                            </span>
                          ) : null}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-foreground-muted">Duruş Saati</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                          {formatHoursTr(machine.downtimeHours)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-foreground-muted">Duruş Maliyeti</dt>
                        <dd className="mt-0.5 font-mono text-sm text-foreground">
                          {formatCurrencyTry(machine.downtimeCost)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-foreground-muted">Parça / Bakım</dt>
                        <dd className="mt-0.5 font-mono text-sm text-foreground">
                          {formatCurrencyTry(machine.partsCost)}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-sm">
                      <span className="font-medium text-foreground-muted">Toplam Maliyet</span>
                      <span className="font-mono font-bold text-primary">
                        {formatCurrencyTry(machine.totalCost)}
                      </span>
                    </div>
                  </article>
                ))}

                {/* Mobil Genel Toplam Özeti */}
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span>Dönem Genel Toplamı</span>
                    <span className="font-mono text-primary">
                      {formatCurrencyTry(kpis.totalEstimatedCost)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-foreground-muted">
                    {kpis.periodFaultCount} arıza · {formatHoursTr(kpis.totalDowntimeHours)} duruş ·
                    Duruş {formatCurrencyTry(kpis.downtimeCost)} + Parça/Bakım{" "}
                    {formatCurrencyTry(kpis.partsCost)}
                  </p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminDashboardPage(props: AdminDashboardPageProps) {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardContent {...props} />
    </Suspense>
  );
}
