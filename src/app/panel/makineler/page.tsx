import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Plus, Printer } from "lucide-react";
import { MachineFilters } from "@/components/machines/machine-filters";
import { MachineList } from "@/components/machines/machine-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdminRole } from "@/lib/roles";
import { machineListQuerySchema } from "@/lib/validation/machines";
import { getMachineInventoryPageData, MACHINE_PAGE_SIZE } from "@/server/machines";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Makine Envanteri",
  description: "İşletmenizdeki makineleri arayın, filtreleyin ve envanter kartlarını inceleyin.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

type MachinesPageProps = {
  searchParams: Promise<RawSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function buildPaginationHref(
  params: {
    q?: string;
    durum?: string;
    kritiklik?: string;
    arsiv?: string;
    sira?: string;
  },
  page: number
): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.durum) sp.set("durum", params.durum);
  if (params.kritiklik) sp.set("kritiklik", params.kritiklik);
  if (params.arsiv && params.arsiv !== "active") sp.set("arsiv", params.arsiv);
  if (params.sira && params.sira !== "newest") sp.set("sira", params.sira);
  if (page > 1) sp.set("sayfa", String(page));

  const qs = sp.toString();
  return qs ? `/panel/makineler?${qs}` : "/panel/makineler";
}

function MachinesPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}

async function MachinesInventoryContent({ searchParams }: MachinesPageProps) {
  const { session, tenantDb } = await requireTenantSession("/panel/makineler");
  const isAdmin = isAdminRole(session.user.role);

  const rawParams = await searchParams;
  const query = machineListQuerySchema.parse({
    q: firstParam(rawParams.q),
    durum: firstParam(rawParams.durum),
    kritiklik: firstParam(rawParams.kritiklik),
    arsiv: firstParam(rawParams.arsiv),
    sira: firstParam(rawParams.sira),
    sayfa: firstParam(rawParams.sayfa),
  });

  const data = await getMachineInventoryPageData(tenantDb, query, isAdmin);

  const hasFilters = Boolean(
    query.q ||
      query.durum ||
      query.kritiklik ||
      (isAdmin && data.effectiveArchiveFilter !== "active") ||
      data.effectiveSort !== "newest"
  );

  const rangeStart =
    data.totalFilteredCount === 0 ? 0 : (data.currentPage - 1) * MACHINE_PAGE_SIZE + 1;
  const rangeEnd = Math.min(data.currentPage * MACHINE_PAGE_SIZE, data.totalFilteredCount);

  return (
    <div className="space-y-6">
      <header className="space-y-5 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Link
              href="/panel"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Özet Panele Dön</span>
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Makine Envanteri
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              {session.organization.name} — kayıtlı makineler, durumları, kritiklik seviyeleri ve
              saatlik duruş maliyetleri.
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row">
            {data.summary.activeTotal > 0 ? (
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <Link href="/panel/makineler/qr-etiketler">
                  <Printer aria-hidden="true" className="size-4" />
                  <span>QR Etiketleri Yazdır</span>
                </Link>
              </Button>
            ) : null}

            {isAdmin ? (
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/panel/makineler/yeni">
                  <Plus aria-hidden="true" className="size-4" />
                  <span>Yeni Makine Ekle</span>
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-3">
            <dt className="text-xs font-medium text-foreground-muted">Aktif Makine</dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground">
              {data.summary.activeTotal}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-3">
            <dt className="text-xs font-medium text-foreground-muted">Arızalı / Bakımda</dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-status-warning">
              {data.summary.attentionCount}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-3">
            <dt className="text-xs font-medium text-foreground-muted">Kritik Seviye</dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-status-danger">
              {data.summary.criticalCount}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-3">
            <dt className="text-xs font-medium text-foreground-muted">
              {isAdmin ? "Arşivlenmiş" : "Listelenen"}
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground-muted">
              {isAdmin ? data.summary.archivedTotal : data.totalFilteredCount}
            </dd>
          </div>
        </dl>
      </header>

      <MachineFilters
        key={`${query.q ?? ""}|${query.durum ?? ""}|${query.kritiklik ?? ""}|${data.effectiveArchiveFilter}|${data.effectiveSort}`}
        initialQuery={query.q ?? ""}
        initialStatus={query.durum}
        initialCriticality={query.kritiklik}
        initialArchive={data.effectiveArchiveFilter}
        initialSort={data.effectiveSort}
        isAdmin={isAdmin}
        archivedCount={data.summary.archivedTotal}
      />

      {data.totalFilteredCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-foreground-muted">
          <p>
            Toplam <strong className="font-semibold text-foreground">{data.totalFilteredCount}</strong>{" "}
            makineden{" "}
            <strong className="font-mono text-foreground">
              {rangeStart}–{rangeEnd}
            </strong>{" "}
            arası gösteriliyor.
          </p>
          {data.totalPages > 1 ? (
            <p className="font-mono text-xs">
              Sayfa {data.currentPage} / {data.totalPages}
            </p>
          ) : null}
        </div>
      ) : null}

      <MachineList
        machines={data.machines}
        isAdmin={isAdmin}
        hasFilters={hasFilters}
        activeArchiveFilter={data.effectiveArchiveFilter}
        totalActiveInventory={data.summary.activeTotal}
      />

      {data.totalPages > 1 ? (
        <nav
          aria-label="Makine listesi sayfalama"
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-foreground-muted">
            Sayfa <strong className="font-mono text-foreground">{data.currentPage}</strong> /{" "}
            <strong className="font-mono text-foreground">{data.totalPages}</strong>
          </p>
          <div className="flex items-center gap-2">
            {data.currentPage > 1 ? (
              <Button asChild variant="outline" className="flex-1 sm:flex-none">
                <Link
                  href={buildPaginationHref(
                    {
                      q: query.q,
                      durum: query.durum,
                      kritiklik: query.kritiklik,
                      arsiv: data.effectiveArchiveFilter,
                      sira: data.effectiveSort,
                    },
                    data.currentPage - 1
                  )}
                >
                  Önceki
                </Link>
              </Button>
            ) : (
              <Button variant="outline" disabled className="flex-1 sm:flex-none">
                Önceki
              </Button>
            )}
            {data.currentPage < data.totalPages ? (
              <Button asChild variant="outline" className="flex-1 sm:flex-none">
                <Link
                  href={buildPaginationHref(
                    {
                      q: query.q,
                      durum: query.durum,
                      kritiklik: query.kritiklik,
                      arsiv: data.effectiveArchiveFilter,
                      sira: data.effectiveSort,
                    },
                    data.currentPage + 1
                  )}
                >
                  Sonraki
                </Link>
              </Button>
            ) : (
              <Button variant="outline" disabled className="flex-1 sm:flex-none">
                Sonraki
              </Button>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export default function MachinesPage(props: MachinesPageProps) {
  return (
    <Suspense fallback={<MachinesPageSkeleton />}>
      <MachinesInventoryContent {...props} />
    </Suspense>
  );
}
