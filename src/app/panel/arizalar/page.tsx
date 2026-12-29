import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AlertOctagon,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Filter,
  OctagonAlert,
  Plus,
  Search,
  Sparkles,
  TriangleAlert,
  User,
  UserCheck,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FaultPriorityBadge,
  FaultStatusBadge,
  RecurringFaultBadge,
} from "@/components/ui/status-badges";
import { FAULT_PRIORITY_LABELS, FAULT_STATUS_LABELS } from "@/lib/domain-labels";
import { formatDateTimeTr, formatDurationMinutesTr } from "@/lib/format";
import { isTechnicianOrAdmin } from "@/lib/roles";
import {
  FAULT_PRIORITY_LIST,
  FAULT_STATUS_LIST,
  faultListQuerySchema,
} from "@/lib/validation/faults";
import { getFaultListPageData } from "@/server/faults";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Arıza Bildirimleri",
  description: "İşletmedeki açık ve geçmiş arıza bildirimlerini görüntüleyin ve yeni bildirim oluşturun.",
};

type FaultsPageProps = {
  searchParams: Promise<{
    q?: string;
    durum?: string;
    aciliyet?: string;
    makine?: string;
    atama?: string;
    sayfa?: string;
  }>;
};

function FaultsPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <Skeleton className="h-20 w-full rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}

function buildFaultsHref(params: {
  q?: string;
  durum?: string;
  aciliyet?: string;
  makine?: string;
  atama?: string;
  sayfa?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.durum) sp.set("durum", params.durum);
  if (params.aciliyet) sp.set("aciliyet", params.aciliyet);
  if (params.makine) sp.set("makine", params.makine);
  if (params.atama) sp.set("atama", params.atama);
  if (params.sayfa && params.sayfa > 1) sp.set("sayfa", String(params.sayfa));
  const queryString = sp.toString();
  return queryString ? `/panel/arizalar?${queryString}` : "/panel/arizalar";
}

async function FaultsPageContent({ searchParams }: FaultsPageProps) {
  const rawParams = await searchParams;
  const query = faultListQuerySchema.parse({
    q: typeof rawParams.q === "string" ? rawParams.q : undefined,
    durum: typeof rawParams.durum === "string" ? rawParams.durum : undefined,
    aciliyet: typeof rawParams.aciliyet === "string" ? rawParams.aciliyet : undefined,
    makine: typeof rawParams.makine === "string" ? rawParams.makine : undefined,
    atama: typeof rawParams.atama === "string" ? rawParams.atama : undefined,
    sayfa: typeof rawParams.sayfa === "string" ? rawParams.sayfa : undefined,
  });

  const { session, tenantDb } = await requireTenantSession("/panel/arizalar");
  const canManageWorkflow = isTechnicianOrAdmin(session.user.role);
  const data = await getFaultListPageData(tenantDb, query, session.user.id);
  const hasFilters = Boolean(
    query.q || query.durum || query.aciliyet || query.makine || query.atama
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Arıza Bildirimleri
          </h1>
          <p className="text-sm leading-6 text-foreground-muted">
            Operatörlerin bildirdiği arızaları ve eklenen fotoğrafları buradan takip edebilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManageWorkflow ? (
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/panel/islerim">
                <ClipboardCheck aria-hidden="true" className="size-4" />
                <span>Bana Atanan İşler</span>
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="destructive" size="lg" className="w-full sm:w-auto">
            <Link href="/panel/arizalar/yeni">
              <Plus aria-hidden="true" className="size-5" />
              <span>Yeni Arıza Bildir</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Özet Göstergeler */}
      <section aria-label="Arıza özet göstergeleri">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <TriangleAlert aria-hidden="true" className="size-4 text-status-danger" />
              <span>Açık Arıza</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.openCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <Wrench aria-hidden="true" className="size-4 text-status-warning" />
              <span>Müdahalede</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.inProgressCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <OctagonAlert aria-hidden="true" className="size-4 text-status-danger" />
              <span>Duran Makine</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.stoppedOpenCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <AlertOctagon aria-hidden="true" className="size-4 text-status-danger" />
              <span>Kritik Açık</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.criticalOpenCount}
            </dd>
          </div>
        </dl>
      </section>

      {/* Filtre ve Arama Çubuğu */}
      <form
        method="GET"
        action="/panel/arizalar"
        className="rounded-xl border border-border bg-surface p-4 shadow-xs"
      >
        {query.makine ? <input type="hidden" name="makine" value={query.makine} /> : null}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className={canManageWorkflow ? "md:col-span-4" : "md:col-span-5"}>
            <label htmlFor="fault-search" className="sr-only">
              Arıza veya makine ara
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted"
              />
              <Input
                id="fault-search"
                name="q"
                type="search"
                defaultValue={query.q ?? ""}
                placeholder="Başlık, açıklama veya makine ara..."
                className="pl-10"
              />
            </div>
          </div>

          <div className={canManageWorkflow ? "md:col-span-2" : "md:col-span-3"}>
            <label htmlFor="fault-status-filter" className="sr-only">
              Duruma göre filtrele
            </label>
            <select
              id="fault-status-filter"
              name="durum"
              defaultValue={query.durum ?? ""}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
            >
              <option value="">Tüm durumlar</option>
              {FAULT_STATUS_LIST.map((status) => (
                <option key={status} value={status}>
                  {FAULT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="fault-priority-filter" className="sr-only">
              Aciliyete göre filtrele
            </label>
            <select
              id="fault-priority-filter"
              name="aciliyet"
              defaultValue={query.aciliyet ?? ""}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
            >
              <option value="">Tüm aciliyetler</option>
              {FAULT_PRIORITY_LIST.map((priority) => (
                <option key={priority} value={priority}>
                  {FAULT_PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </div>

          {canManageWorkflow ? (
            <div className="md:col-span-2">
              <label htmlFor="fault-assignment-filter" className="sr-only">
                Atamaya göre filtrele
              </label>
              <select
                id="fault-assignment-filter"
                name="atama"
                defaultValue={query.atama ?? ""}
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
              >
                <option value="">Tüm atamalar</option>
                <option value="bana">Bana atananlar</option>
                <option value="atanmamis">Atanmamış</option>
              </select>
            </div>
          ) : null}

          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" variant="secondary" className="w-full">
              <Filter aria-hidden="true" className="size-4" />
              <span>Filtrele</span>
            </Button>
          </div>
        </div>

        {hasFilters ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-foreground-muted">
            <span>
              Filtrelenen sonuç: <strong className="text-foreground">{data.totalFilteredCount}</strong>{" "}
              arıza
            </span>
            <Link
              href="/panel/arizalar"
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-primary/10 hover:underline"
            >
              Filtreleri Temizle
            </Link>
          </div>
        ) : null}
      </form>

      {/* Liste */}
      {data.faults.length === 0 ? (
        <EmptyState
          icon={TriangleAlert}
          title={hasFilters ? "Filtrelere uygun arıza bulunamadı" : "Henüz arıza bildirimi yok"}
          description={
            hasFilters
              ? "Arama veya filtre ölçütlerini değiştirip tekrar deneyebilirsiniz."
              : "Bir makinede sorun oluştuğunda QR kod okutarak veya aşağıdaki butondan hızlıca arıza bildirebilirsiniz."
          }
          action={
            hasFilters ? (
              <Button asChild variant="outline">
                <Link href="/panel/arizalar">Tüm Arızaları Göster</Link>
              </Button>
            ) : (
              <Button asChild variant="destructive" size="lg">
                <Link href="/panel/arizalar/yeni">
                  <Plus aria-hidden="true" className="size-4" />
                  <span>İlk Arıza Bildirimini Oluştur</span>
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {data.faults.map((fault) => (
            <Link
              key={fault.id}
              href={`/panel/arizalar/${fault.id}`}
              className="block rounded-xl border border-border bg-surface p-4 shadow-xs transition-colors hover:border-primary/45 hover:bg-surface-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      {fault.machine.code}
                    </span>
                    <FaultStatusBadge status={fault.status} />
                    <FaultPriorityBadge priority={fault.priority} />
                    {fault.isRecurring ? <RecurringFaultBadge /> : null}
                    {fault.machineStopped ? (
                      <Badge variant="danger">
                        <OctagonAlert aria-hidden="true" />
                        <span>Makine Durdu</span>
                      </Badge>
                    ) : null}
                    {fault.photoCount > 0 ? (
                      <Badge variant="neutral">
                        <Camera aria-hidden="true" />
                        <span>{fault.photoCount} fotoğraf</span>
                      </Badge>
                    ) : null}
                    {fault.aiConfidenceLevel ? (
                      <Badge variant="info">
                        <Sparkles aria-hidden="true" />
                        <span>Yapay Zekâ Analizi</span>
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                      {fault.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-foreground-muted">
                      {fault.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted">
                    <span className="font-medium text-foreground">{fault.machine.name}</span>
                    <span className="inline-flex items-center gap-1">
                      <User aria-hidden="true" className="size-3.5" />
                      <span>{fault.reportedBy.fullName}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck aria-hidden="true" className="size-3.5" />
                      <span>
                        {fault.assignedTo ? fault.assignedTo.fullName : "Atanmadı"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="size-3.5" />
                      <span>Başlangıç: {formatDateTimeTr(fault.startedAt)}</span>
                    </span>
                    {fault.downtimeMinutes !== null ? (
                      <span className="font-semibold text-foreground">
                        Duruş: {formatDurationMinutesTr(fault.downtimeMinutes)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </Link>
          ))}

          {/* Sayfalama */}
          {data.totalPages > 1 ? (
            <nav
              aria-label="Arıza listesi sayfalaması"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
            >
              <p className="text-sm text-foreground-muted">
                Sayfa <strong className="text-foreground">{data.currentPage}</strong> /{" "}
                {data.totalPages} ({data.totalFilteredCount} kayıt)
              </p>

              <div className="flex items-center gap-2">
                {data.currentPage > 1 ? (
                  <Button asChild variant="outline" size="sm">
                    <Link
                      href={buildFaultsHref({
                        q: query.q,
                        durum: query.durum,
                        aciliyet: query.aciliyet,
                        makine: query.makine,
                        atama: query.atama,
                        sayfa: data.currentPage - 1,
                      })}
                    >
                      <ChevronLeft aria-hidden="true" className="size-4" />
                      <span>Önceki</span>
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    <ChevronLeft aria-hidden="true" className="size-4" />
                    <span>Önceki</span>
                  </Button>
                )}

                {data.currentPage < data.totalPages ? (
                  <Button asChild variant="outline" size="sm">
                    <Link
                      href={buildFaultsHref({
                        q: query.q,
                        durum: query.durum,
                        aciliyet: query.aciliyet,
                        makine: query.makine,
                        atama: query.atama,
                        sayfa: data.currentPage + 1,
                      })}
                    >
                      <span>Sonraki</span>
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    <span>Sonraki</span>
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function FaultsPage(props: FaultsPageProps) {
  return (
    <Suspense fallback={<FaultsPageSkeleton />}>
      <FaultsPageContent {...props} />
    </Suspense>
  );
}
