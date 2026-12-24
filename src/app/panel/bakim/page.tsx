import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AlertOctagon,
  Bell,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { MaintenancePlanList } from "@/components/maintenance/maintenance-plan-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isTechnicianOrAdmin } from "@/lib/roles";
import { maintenancePlanFilterSchema } from "@/lib/validation/maintenance-plans";
import {
  listActiveMachineOptionsForMaintenance,
  listMaintenancePlans,
} from "@/server/maintenance-plans";
import { getEffectiveNotificationPreferences } from "@/server/notifications";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Periyodik Bakım",
  description:
    "Makine bazlı periyodik bakım planları, yaklaşan ve geciken bakım takibi.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

type MaintenancePageProps = {
  searchParams: Promise<RawSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function MaintenancePageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

async function MaintenancePageContent({ searchParams }: MaintenancePageProps) {
  const [rawParams, { session, tenantDb }] = await Promise.all([
    searchParams,
    requireTenantSession("/panel/bakim"),
  ]);

  const canManage = isTechnicianOrAdmin(session.user.role);
  const filter = maintenancePlanFilterSchema.parse({
    q: firstParam(rawParams.q),
    durum: firstParam(rawParams.durum),
    makine: firstParam(rawParams.makine),
    sayfa: firstParam(rawParams.sayfa),
  });

  const preferences = await getEffectiveNotificationPreferences(
    tenantDb,
    session.user.id,
    session.user.role
  );

  const [result, machines] = await Promise.all([
    listMaintenancePlans(tenantDb, filter, preferences.reminderDaysBefore),
    listActiveMachineOptionsForMaintenance(tenantDb),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-primary">Planlı Bakım Takibi</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Periyodik Bakım Planları
          </h1>
          <p className="max-w-prose text-sm leading-6 text-foreground-muted">
            Yaklaşan ({result.summary.upcomingThresholdDays} gün içinde) ve geciken
            bakımları izleyin, tamamlanan bakımları tek dokunuşla geçmişe işleyin.
          </p>
        </div>

        <Button asChild variant="outline" className="shrink-0">
          <Link href="/panel/bildirimler#tercihler">
            <Bell aria-hidden="true" className="size-4" />
            <span>Hatırlatma Tercihleri</span>
          </Link>
        </Button>
      </header>

      {/* Özet Göstergeler */}
      <section aria-label="Periyodik bakım özet sayaçları">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-status-danger/35 bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <AlertOctagon aria-hidden="true" className="size-4 text-status-danger" />
              <span>Geciken Bakımlar</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-status-danger">
              {result.summary.overdueCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Acil müdahale gerektiren planlar
            </p>
          </div>

          <div className="rounded-xl border border-status-warning/35 bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <CalendarClock aria-hidden="true" className="size-4 text-status-warning" />
              <span>Yaklaşan Bakımlar</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-status-warning">
              {result.summary.upcomingCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Önümüzdeki {result.summary.upcomingThresholdDays} gün içinde
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <CalendarCheck2 aria-hidden="true" className="size-4 text-status-info" />
              <span>Aktif Planlar</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {result.summary.activeCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Takip edilen toplam planlı bakım
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
              <CheckCircle2 aria-hidden="true" className="size-4 text-status-success" />
              <span>Bu Ay Tamamlanan</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-status-success">
              {result.summary.completedThisMonthCount}
            </dd>
            <p className="mt-1 text-xs text-foreground-muted">
              Gerçekleşen periyodik bakım kaydı
            </p>
          </div>
        </dl>
      </section>

      <MaintenancePlanList
        result={result}
        filter={filter}
        machines={machines}
        canManage={canManage}
      />
    </div>
  );
}

export default function MaintenancePage(props: MaintenancePageProps) {
  return (
    <Suspense fallback={<MaintenancePageSkeleton />}>
      <MaintenancePageContent {...props} />
    </Suspense>
  );
}
