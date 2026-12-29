import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Archive,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Filter,
  OctagonAlert,
  Search,
  Sparkles,
  TriangleAlert,
  User,
  Wrench,
} from "lucide-react";
import { FaultStatus, UserRole } from "@/generated/prisma/enums";
import { ClaimFaultButton } from "@/components/faults/claim-fault-button";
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
import {
  assignedFaultsQuerySchema,
  FAULT_PRIORITY_LIST,
  type AssignedFaultsStatusFilter,
} from "@/lib/validation/faults";
import { getAssignedFaultsPageData } from "@/server/faults";
import { requireRoleWithTenantDb } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Bana Atanan İşler",
  description: "Teknisyen olarak üzerinize atanan açık, devam eden ve tamamlanan arıza işleri.",
};

type MyJobsPageProps = {
  searchParams: Promise<{
    q?: string;
    durum?: string;
    aciliyet?: string;
    sayfa?: string;
  }>;
};

const STATUS_TABS: ReadonlyArray<{
  value: AssignedFaultsStatusFilter;
  label: string;
}> = [
  { value: "aktif", label: "Bana Atananlar" },
  { value: "havuz", label: "Gelen Yeni Arızalar (Havuz)" },
  { value: FaultStatus.OPEN, label: FAULT_STATUS_LABELS[FaultStatus.OPEN] },
  { value: FaultStatus.INVESTIGATING, label: FAULT_STATUS_LABELS[FaultStatus.INVESTIGATING] },
  { value: FaultStatus.IN_PROGRESS, label: FAULT_STATUS_LABELS[FaultStatus.IN_PROGRESS] },
  { value: FaultStatus.RESOLVED, label: FAULT_STATUS_LABELS[FaultStatus.RESOLVED] },
  { value: FaultStatus.CLOSED, label: FAULT_STATUS_LABELS[FaultStatus.CLOSED] },
  { value: "tumu", label: "Tümü" },
];

function MyJobsPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}

function buildMyJobsHref(params: {
  q?: string;
  durum?: AssignedFaultsStatusFilter;
  aciliyet?: string;
  sayfa?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.durum && params.durum !== "aktif") sp.set("durum", params.durum);
  if (params.aciliyet) sp.set("aciliyet", params.aciliyet);
  if (params.sayfa && params.sayfa > 1) sp.set("sayfa", String(params.sayfa));
  const queryString = sp.toString();
  return queryString ? `/panel/islerim?${queryString}` : "/panel/islerim";
}

async function MyJobsContent({ searchParams }: MyJobsPageProps) {
  const rawParams = await searchParams;
  const query = assignedFaultsQuerySchema.parse({
    q: typeof rawParams.q === "string" ? rawParams.q : undefined,
    durum: typeof rawParams.durum === "string" ? rawParams.durum : undefined,
    aciliyet: typeof rawParams.aciliyet === "string" ? rawParams.aciliyet : undefined,
    sayfa: typeof rawParams.sayfa === "string" ? rawParams.sayfa : undefined,
  });

  const { session, tenantDb } = await requireRoleWithTenantDb(
    [UserRole.TECHNICIAN, UserRole.ADMIN],
    { nextPath: "/panel/islerim" }
  );

  const data = await getAssignedFaultsPageData(tenantDb, session.user.id, query);
  const isPoolView = query.durum === "havuz";
  const hasSecondaryFilters = Boolean(query.q || query.aciliyet || query.durum !== "aktif");

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <ClipboardCheck aria-hidden="true" className="size-5" />
            <span className="text-xs font-semibold tracking-wide uppercase">
              Teknisyen İş Kuyruğu
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {isPoolView ? "Gelen Yeni Arızalar (Havuz)" : "Bana Atanan İşler"}
          </h1>
          <p className="text-sm leading-6 text-foreground-muted">
            {isPoolView
              ? "Operatörlerin bildirdiği ve henüz teknisyen atanmamış açık arızalar buraya düşer; tek dokunuşla üzerinize alabilirsiniz."
              : "Üzerinize atanan arızaları duruma göre takip edin, yeni gelen arızaları havuz sekmesinden üzerinize alın."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            variant={isPoolView ? "default" : "outline"}
            size="lg"
            className="w-full sm:w-auto"
          >
            <Link href="/panel/islerim?durum=havuz">
              <TriangleAlert aria-hidden="true" className="size-4" />
              <span>Gelen Arıza Havuzu ({data.summary.unassignedOpenCount})</span>
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
            <Link href="/panel/arizalar">
              <span>Tüm Arızalar</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Özet Göstergeler */}
      <section aria-label="Teknisyen iş özeti">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Link
            href="/panel/islerim?durum=havuz"
            className={`block rounded-xl border p-4 shadow-xs transition-colors ${
              data.summary.unassignedOpenCount > 0
                ? "border-status-danger/40 bg-status-danger-subtle/35 hover:border-status-danger"
                : "border-border bg-surface hover:border-primary/40"
            }`}
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <TriangleAlert aria-hidden="true" className="size-4 text-status-danger" />
              <span>Gelen Yeni (Havuz)</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.unassignedOpenCount}
            </dd>
          </Link>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <Search aria-hidden="true" className="size-4 text-status-info" />
              <span>Açık / İnceleniyor</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.openAndInvestigatingCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <Wrench aria-hidden="true" className="size-4 text-status-warning" />
              <span>Çözülüyor</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.inProgressCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <CheckCircle2 aria-hidden="true" className="size-4 text-status-success" />
              <span>Çözüldü</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.resolvedCount}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              <Archive aria-hidden="true" className="size-4 text-foreground-muted" />
              <span>Kapalı</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-semibold text-foreground">
              {data.summary.closedCount}
            </dd>
          </div>
        </dl>
      </section>

      {/* Hızlı Durum Sekmeleri */}
      <nav aria-label="Duruma göre iş filtresi" className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const isActive = query.durum === tab.value;
          const badgeCount =
            tab.value === "havuz"
              ? data.summary.unassignedOpenCount
              : tab.value === "aktif"
                ? data.summary.activeCount
                : null;
          return (
            <Link
              key={tab.value}
              href={buildMyJobsHref({
                q: query.q,
                durum: tab.value,
                aciliyet: query.aciliyet,
              })}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                  : "border-border bg-surface text-foreground-muted hover:border-primary/40 hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              {badgeCount !== null ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-xs font-bold ${
                    isActive
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : tab.value === "havuz" && badgeCount > 0
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-surface-muted text-foreground"
                  }`}
                >
                  {badgeCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Arama ve Aciliyet Filtresi */}
      <form
        method="GET"
        action="/panel/islerim"
        className="rounded-xl border border-border bg-surface p-4 shadow-xs"
      >
        {query.durum !== "aktif" ? (
          <input type="hidden" name="durum" value={query.durum} />
        ) : null}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label htmlFor="my-jobs-search" className="sr-only">
              Atanan işlerde ara
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted"
              />
              <Input
                id="my-jobs-search"
                name="q"
                type="search"
                defaultValue={query.q ?? ""}
                placeholder="Arıza başlığı, açıklama veya makine ara..."
                className="pl-10"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="my-jobs-priority" className="sr-only">
              Aciliyete göre filtrele
            </label>
            <select
              id="my-jobs-priority"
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

          <div className="md:col-span-2">
            <Button type="submit" variant="secondary" className="w-full">
              <Filter aria-hidden="true" className="size-4" />
              <span>Filtrele</span>
            </Button>
          </div>
        </div>

        {hasSecondaryFilters ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-foreground-muted">
            <span>
              Gösterilen kayıt:{" "}
              <strong className="text-foreground">{data.totalFilteredCount}</strong> iş
            </span>
            <Link
              href="/panel/islerim"
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-primary/10 hover:underline"
            >
              Aktif İşlerime Dön
            </Link>
          </div>
        ) : null}
      </form>

      {/* İş Listesi */}
      {data.faults.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={
            isPoolView
              ? "Havuzda bekleyen atanmamış arıza yok"
              : query.durum === "aktif" && !query.q && !query.aciliyet
                ? "Üzerinize atanmış aktif iş bulunmuyor"
                : "Bu filtrede iş bulunamadı"
          }
          description={
            isPoolView
              ? "Operatörler yeni bir arıza bildirdiğinde bu sekmeye ve bildirim ziline anında düşer."
              : query.durum === "aktif" && !query.q && !query.aciliyet
                ? "Gelen yeni arızalar havuzundan açık bir kaydı tek dokunuşla üzerinize alabilirsiniz."
                : "Farklı bir durum sekmesi seçebilir veya tüm atanmış işlerinizi görüntüleyebilirsiniz."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              {!isPoolView ? (
                <Button asChild size="lg">
                  <Link href="/panel/islerim?durum=havuz">
                    <TriangleAlert aria-hidden="true" className="size-4" />
                    <span>Gelen Yeni Arızalar ({data.summary.unassignedOpenCount})</span>
                  </Link>
                </Button>
              ) : (
                <Button asChild size="lg">
                  <Link href="/panel/islerim">Bana Atanan İşlere Dön</Link>
                </Button>
              )}
              {query.durum !== "tumu" ? (
                <Button asChild variant="outline" size="lg">
                  <Link href="/panel/islerim?durum=tumu">Tüm İşlerimi Göster</Link>
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {data.faults.map((fault) => (
            <article
              key={fault.id}
              className="rounded-xl border border-border bg-surface p-4 shadow-xs transition-colors hover:border-primary/45 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <Link
                  href={`/panel/arizalar/${fault.id}`}
                  className="block min-w-0 flex-1 space-y-2 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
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
                        <span>Yapay Zekâ Önerisi</span>
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-foreground hover:text-primary sm:text-lg">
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
                      <span>Bildiren: {fault.reportedBy.fullName}</span>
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
                </Link>

                {isPoolView ? (
                  <div className="flex flex-col gap-2 sm:items-end">
                    <ClaimFaultButton
                      faultId={fault.id}
                      currentUserId={session.user.id}
                    />
                    <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
                      <Link href={`/panel/arizalar/${fault.id}`}>Detayı İncele</Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}

          {/* Sayfalama */}
          {data.totalPages > 1 ? (
            <nav
              aria-label="Atanan işler sayfalaması"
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
                      href={buildMyJobsHref({
                        q: query.q,
                        durum: query.durum,
                        aciliyet: query.aciliyet,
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
                      href={buildMyJobsHref({
                        q: query.q,
                        durum: query.durum,
                        aciliyet: query.aciliyet,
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

export default function MyJobsPage(props: MyJobsPageProps) {
  return (
    <Suspense fallback={<MyJobsPageSkeleton />}>
      <MyJobsContent {...props} />
    </Suspense>
  );
}
