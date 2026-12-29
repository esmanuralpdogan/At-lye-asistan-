"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  History,
  Loader2,
  OctagonAlert,
  Package,
  Repeat2,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  Tag,
  TriangleAlert,
  User,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { FaultCategory } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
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
import { Input } from "@/components/ui/input";
import {
  FaultPriorityBadge,
  FaultStatusBadge,
  MaintenanceTypeBadge,
  RecurringFaultBadge,
} from "@/components/ui/status-badges";
import { FAULT_CATEGORY_LABELS } from "@/lib/domain-labels";
import {
  formatCurrencyTry,
  formatDurationMinutesTr,
  formatTimeTr,
  formatTimelineDateGroupTr,
  getIstanbulDateKey,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  FAULT_CATEGORY_LIST,
  MACHINE_HISTORY_EVENT_TYPES,
  MACHINE_HISTORY_EVENT_TYPE_LABELS,
  MACHINE_HISTORY_PERIODS,
  MACHINE_HISTORY_PERIOD_LABELS,
  type MachineHistoryEventTypeFilter,
  type MachineHistoryFilterQuery,
  type MachineHistoryPeriodFilter,
} from "@/lib/validation/machine-history";
import type {
  MachineTimelinePageResult,
  SerializedTimelineItem,
} from "@/server/machine-history";

type MachineHistoryTimelineProps = {
  machineId: string;
  machineCode: string;
  isArchived: boolean;
  canExportCsv: boolean;
  hasRecurringPatterns: boolean;
  initialFilter: MachineHistoryFilterQuery;
  initialPage: MachineTimelinePageResult;
};

type TimelineDateGroup = {
  dateKey: string;
  label: string;
  items: SerializedTimelineItem[];
};

function buildHistorySearchParams(filter: {
  q?: string;
  tur: MachineHistoryEventTypeFilter;
  kategori?: FaultCategory | "";
  donem: MachineHistoryPeriodFilter;
  tekrar: boolean;
}): URLSearchParams {
  const params = new URLSearchParams();
  const trimmedQ = filter.q?.trim();
  if (trimmedQ) params.set("q", trimmedQ);
  if (filter.tur && filter.tur !== "tumu") params.set("tur", filter.tur);
  if (filter.kategori) params.set("kategori", filter.kategori);
  if (filter.donem && filter.donem !== "tumu") params.set("donem", filter.donem);
  if (filter.tekrar) params.set("tekrar", "1");
  return params;
}

function getTimelineNodeMeta(kind: SerializedTimelineItem["kind"]) {
  switch (kind) {
    case "FAULT":
      return {
        Icon: TriangleAlert,
        label: "Arıza Bildirimi",
        nodeClass:
          "border-status-danger/45 bg-status-danger/15 text-status-danger",
        badgeVariant: "danger" as const,
      };
    case "RESOLUTION":
      return {
        Icon: CheckCircle2,
        label: "Çözüm / Onarım",
        nodeClass:
          "border-status-success/45 bg-status-success/15 text-status-success",
        badgeVariant: "success" as const,
      };
    case "MAINTENANCE":
    default:
      return {
        Icon: Wrench,
        label: "Bakım / Kontrol",
        nodeClass:
          "border-status-info/45 bg-status-info/15 text-status-info",
        badgeVariant: "info" as const,
      };
  }
}

export function MachineHistoryTimeline({
  machineId,
  machineCode,
  isArchived,
  canExportCsv,
  hasRecurringPatterns,
  initialFilter,
  initialPage,
}: MachineHistoryTimelineProps) {
  const router = useRouter();
  const [isNavigating, startTransition] = useTransition();

  const [searchText, setSearchText] = useState(initialFilter.q ?? "");
  const [items, setItems] = useState<SerializedTimelineItem[]>(initialPage.items);
  const [totalCount, setTotalCount] = useState(initialPage.totalCount);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [nextFaultOffset, setNextFaultOffset] = useState(
    initialPage.nextFaultOffset
  );
  const [nextLogOffset, setNextLogOffset] = useState(initialPage.nextLogOffset);

  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  const hasActiveFilters = Boolean(
    initialFilter.q ||
      initialFilter.tur !== "tumu" ||
      initialFilter.kategori ||
      initialFilter.donem !== "tumu" ||
      initialFilter.tekrar
  );

  const groupedTimeline = useMemo<TimelineDateGroup[]>(() => {
    const groups: TimelineDateGroup[] = [];
    const groupMap = new Map<string, TimelineDateGroup>();
    const now = new Date();

    for (const item of items) {
      const dateKey = getIstanbulDateKey(item.occurredAt);
      let group = groupMap.get(dateKey);
      if (!group) {
        group = {
          dateKey,
          label: formatTimelineDateGroupTr(dateKey, now),
          items: [],
        };
        groupMap.set(dateKey, group);
        groups.push(group);
      }
      group.items.push(item);
    }

    return groups;
  }, [items]);

  function navigateWithFilter(overrides: {
    q?: string;
    tur?: MachineHistoryEventTypeFilter;
    kategori?: FaultCategory | "";
    donem?: MachineHistoryPeriodFilter;
    tekrar?: boolean;
  }) {
    const nextFilter = {
      q: overrides.q !== undefined ? overrides.q : searchText,
      tur: overrides.tur !== undefined ? overrides.tur : initialFilter.tur,
      kategori:
        overrides.kategori !== undefined
          ? overrides.kategori
          : (initialFilter.kategori ?? ""),
      donem: overrides.donem !== undefined ? overrides.donem : initialFilter.donem,
      tekrar: overrides.tekrar !== undefined ? overrides.tekrar : initialFilter.tekrar,
    };

    const sp = buildHistorySearchParams(nextFilter);
    const qs = sp.toString();
    const targetUrl = qs
      ? `/panel/makineler/${encodeURIComponent(machineId)}?${qs}#bakim-gecmisi`
      : `/panel/makineler/${encodeURIComponent(machineId)}#bakim-gecmisi`;

    startTransition(() => {
      router.push(targetUrl, { scroll: false });
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateWithFilter({ q: searchText });
  }

  function handleClearSearch() {
    setSearchText("");
    navigateWithFilter({ q: "" });
  }

  function handleResetFilters() {
    setSearchText("");
    startTransition(() => {
      router.push(`/panel/makineler/${encodeURIComponent(machineId)}#bakim-gecmisi`, {
        scroll: false,
      });
    });
  }

  async function handleLoadMore() {
    if (isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const sp = buildHistorySearchParams({
        q: initialFilter.q,
        tur: initialFilter.tur,
        kategori: initialFilter.kategori ?? "",
        donem: initialFilter.donem,
        tekrar: initialFilter.tekrar,
      });
      sp.set("faultOffset", String(nextFaultOffset));
      sp.set("logOffset", String(nextLogOffset));

      const response = await fetch(
        `/api/machines/${encodeURIComponent(machineId)}/history?${sp.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      if (!response.ok) {
        let message = "Geçmiş kayıtları yüklenirken bir hata oluştu.";
        try {
          const body = (await response.json()) as { error?: string };
          if (body.error) {
            message = body.error;
          }
        } catch {
          // Varsayılan mesajı koru
        }
        setLoadMoreError(message);
        toast.error(message);
        return;
      }

      const nextPage = (await response.json()) as MachineTimelinePageResult;
      setItems((prev) => {
        const seen = new Set(prev.map((entry) => entry.id));
        const uniqueIncoming = nextPage.items.filter((entry) => !seen.has(entry.id));
        return [...prev, ...uniqueIncoming];
      });
      setTotalCount(nextPage.totalCount);
      setHasMore(nextPage.hasMore);
      setNextFaultOffset(nextPage.nextFaultOffset);
      setNextLogOffset(nextPage.nextLogOffset);
    } catch {
      const message =
        "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyebilirsiniz.";
      setLoadMoreError(message);
      toast.error(message);
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function handleCsvExport() {
    if (!canExportCsv || isExportingCsv) {
      return;
    }

    setIsExportingCsv(true);
    try {
      const sp = buildHistorySearchParams({
        q: initialFilter.q,
        tur: initialFilter.tur,
        kategori: initialFilter.kategori ?? "",
        donem: initialFilter.donem,
        tekrar: initialFilter.tekrar,
      });
      const qs = sp.toString();
      const exportUrl = qs
        ? `/api/machines/${encodeURIComponent(machineId)}/history/export?${qs}`
        : `/api/machines/${encodeURIComponent(machineId)}/history/export`;

      const response = await fetch(exportUrl, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        let message = "CSV dosyası dışa aktarılamadı.";
        try {
          const body = (await response.json()) as { error?: string };
          if (body.error) {
            message = body.error;
          }
        } catch {
          // Varsayılan mesajı koru
        }
        toast.error(message);
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename =
        filenameMatch?.[1] ?? `bakim-gecmisi-${machineCode.toLowerCase()}.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      const exportedRowCount = response.headers.get("x-export-row-count");
      const truncated = response.headers.get("x-export-truncated") === "true";
      if (truncated) {
        toast.success(
          `CSV dosyası indirildi (ilk ${exportedRowCount ?? "2000"} kayıt dahil edildi).`
        );
      } else {
        toast.success(
          `Bakım geçmişi CSV olarak indirildi (${exportedRowCount ?? items.length} kayıt).`
        );
      }
    } catch {
      toast.error("CSV indirilirken bağlantı hatası oluştu. Lütfen tekrar deneyin.");
    } finally {
      setIsExportingCsv(false);
    }
  }

  return (
    <Card id="bakim-gecmisi" className="scroll-mt-20">
      <CardHeader className="border-b border-border">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary">
              <History aria-hidden="true" className="size-5" />
              <CardTitle>Bakım ve Arıza Zaman Çizelgesi</CardTitle>
            </div>
            <CardDescription>
              Bu makineye ait tüm arıza bildirimleri, çözüm onarımları ve periyodik
              bakım kayıtları tarih sırasıyla gruplanır.
            </CardDescription>
          </div>

          {canExportCsv ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleCsvExport}
              disabled={isExportingCsv || totalCount === 0}
              className="w-full sm:w-auto"
            >
              {isExportingCsv ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <Download aria-hidden="true" className="size-4" />
              )}
              <span>{isExportingCsv ? "Hazırlanıyor..." : "CSV Olarak Dışa Aktar"}</span>
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* Arama ve Filtreleme Çubuğu */}
        <section
          aria-label="Geçmişte arama ve filtreleme"
          className={cn(
            "space-y-3.5 rounded-xl border border-border bg-surface-muted/40 p-4 transition-opacity",
            isNavigating && "opacity-75"
          )}
        >
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="history-search-input" className="sr-only">
                Bakım ve arıza geçmişinde ara
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted"
              />
              <Input
                id="history-search-input"
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Başlık, yapılan işlem, değişen parça veya kişi ara..."
                maxLength={100}
                className="pr-11 pl-10"
              />
              {searchText ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Arama metnini temizle"
                  className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              ) : null}
            </div>

            <Button type="submit" disabled={isNavigating} className="w-full sm:w-auto">
              {isNavigating ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <Search aria-hidden="true" className="size-4" />
              )}
              <span>Ara</span>
            </Button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label
                htmlFor="history-filter-type"
                className="block text-xs font-semibold text-foreground-muted"
              >
                Kayıt Türü
              </label>
              <select
                id="history-filter-type"
                value={initialFilter.tur}
                disabled={isNavigating}
                onChange={(event) =>
                  navigateWithFilter({
                    tur: event.target.value as MachineHistoryEventTypeFilter,
                    tekrar:
                      event.target.value === "cozum" || event.target.value === "bakim"
                        ? false
                        : initialFilter.tekrar,
                  })
                }
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
              >
                {MACHINE_HISTORY_EVENT_TYPES.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {MACHINE_HISTORY_EVENT_TYPE_LABELS[typeKey]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="history-filter-category"
                className="block text-xs font-semibold text-foreground-muted"
              >
                Arıza Kategorisi
              </label>
              <select
                id="history-filter-category"
                value={initialFilter.kategori ?? ""}
                disabled={isNavigating}
                onChange={(event) =>
                  navigateWithFilter({
                    kategori: event.target.value as FaultCategory | "",
                  })
                }
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
              >
                <option value="">Tüm kategoriler</option>
                {FAULT_CATEGORY_LIST.map((category) => (
                  <option key={category} value={category}>
                    {FAULT_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="history-filter-period"
                className="block text-xs font-semibold text-foreground-muted"
              >
                Tarih Aralığı
              </label>
              <select
                id="history-filter-period"
                value={initialFilter.donem}
                disabled={isNavigating}
                onChange={(event) =>
                  navigateWithFilter({
                    donem: event.target.value as MachineHistoryPeriodFilter,
                  })
                }
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
              >
                {MACHINE_HISTORY_PERIODS.map((periodKey) => (
                  <option key={periodKey} value={periodKey}>
                    {MACHINE_HISTORY_PERIOD_LABELS[periodKey]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                aria-pressed={initialFilter.tekrar}
                disabled={isNavigating}
                onClick={() =>
                  navigateWithFilter({
                    tekrar: !initialFilter.tekrar,
                    tur: !initialFilter.tekrar ? "ariza" : initialFilter.tur,
                  })
                }
                className={cn(
                  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60",
                  initialFilter.tekrar
                    ? "border-status-danger bg-status-danger/15 text-status-danger"
                    : hasRecurringPatterns
                      ? "border-status-danger/40 bg-surface text-foreground hover:bg-status-danger/10"
                      : "border-input bg-surface text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                )}
              >
                <Repeat2 aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">Tekrar Eden Arızalar</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-foreground-muted">
            <p>
              Toplam <strong className="font-mono text-foreground">{totalCount}</strong>{" "}
              kayıttan{" "}
              <strong className="font-mono text-foreground">{items.length}</strong>{" "}
              tanesi gösteriliyor.
            </p>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isNavigating}
                onClick={handleResetFilters}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Filtreleri Temizle</span>
              </Button>
            ) : null}
          </div>
        </section>

        {/* Zaman Çizelgesi */}
        {items.length === 0 ? (
          hasActiveFilters ? (
            <EmptyState
              icon={SearchX}
              title="Filtrelere uygun geçmiş kaydı bulunamadı"
              description="Arama kelimesini değiştirebilir veya seçili tür, kategori ve tarih aralığı filtrelerini temizleyebilirsiniz."
              action={
                <Button type="button" variant="outline" onClick={handleResetFilters}>
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>Filtreleri Temizle</span>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={History}
              title="Henüz arıza veya bakım kaydı yok"
              description="Bu makine için bildirilen arızalar, yapılan onarımlar ve periyodik bakımlar tarih sırasıyla burada görünecektir."
              action={
                !isArchived ? (
                  <Button asChild variant="destructive">
                    <Link
                      href={`/panel/arizalar/yeni?makine=${encodeURIComponent(machineId)}`}
                    >
                      <TriangleAlert aria-hidden="true" className="size-4" />
                      <span>Arıza Bildir</span>
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <div className="space-y-7" aria-label="Tarih gruplamalı bakım zaman çizelgesi">
            {groupedTimeline.map((group) => (
              <section
                key={group.dateKey}
                aria-labelledby={`timeline-date-${group.dateKey}`}
                className="space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    id={`timeline-date-${group.dateKey}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-semibold text-foreground"
                  >
                    <Calendar aria-hidden="true" className="size-3.5 text-primary" />
                    <span>{group.label}</span>
                  </div>
                  <div className="h-px flex-1 bg-border" aria-hidden="true" />
                  <span className="font-mono text-xs text-foreground-muted">
                    {group.items.length} kayıt
                  </span>
                </div>

                <ol className="relative ml-4 space-y-4 border-l-2 border-border pl-6 sm:ml-5 sm:pl-7">
                  {group.items.map((item) => {
                    const meta = getTimelineNodeMeta(item.kind);
                    const NodeIcon = meta.Icon;

                    if (item.kind === "FAULT") {
                      return (
                        <li key={item.id} className="relative">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute top-4 -left-[2.2rem] flex size-8 items-center justify-center rounded-full border-2 shadow-2xs sm:-left-[2.45rem]",
                              meta.nodeClass
                            )}
                          >
                            <NodeIcon className="size-4" />
                          </span>

                          <article className="rounded-xl border border-border bg-surface p-4 shadow-2xs transition-colors hover:border-primary/40">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={meta.badgeVariant}>
                                  <NodeIcon aria-hidden="true" />
                                  <span>{meta.label}</span>
                                </Badge>
                                <FaultStatusBadge status={item.status} />
                                <FaultPriorityBadge priority={item.priority} />
                                <Badge variant="neutral">
                                  <Tag aria-hidden="true" />
                                  <span>{FAULT_CATEGORY_LABELS[item.category]}</span>
                                </Badge>
                                {item.isRecurring ? <RecurringFaultBadge /> : null}
                                {item.machineStopped ? (
                                  <Badge variant="danger">
                                    <OctagonAlert aria-hidden="true" />
                                    <span>Makine Durdu</span>
                                  </Badge>
                                ) : null}
                              </div>

                              <time
                                dateTime={item.occurredAt}
                                className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground-muted"
                              >
                                <Clock aria-hidden="true" className="size-3.5" />
                                <span>{formatTimeTr(item.occurredAt)}</span>
                              </time>
                            </div>

                            <h3 className="mt-2.5 text-base font-semibold text-foreground">
                              <Link
                                href={`/panel/arizalar/${item.faultId}`}
                                className="hover:text-primary hover:underline"
                              >
                                {item.title}
                              </Link>
                            </h3>

                            <p className="mt-1 line-clamp-2 max-w-prose text-sm leading-6 text-foreground-muted">
                              {item.description}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs text-foreground-muted">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                                <span className="inline-flex items-center gap-1">
                                  <User aria-hidden="true" className="size-3.5" />
                                  <span>Bildiren: {item.reportedByName}</span>
                                </span>
                                {item.assignedToName ? (
                                  <span>Teknisyen: {item.assignedToName}</span>
                                ) : null}
                                {item.downtimeMinutes !== null ? (
                                  <span className="font-semibold text-foreground">
                                    Duruş: {formatDurationMinutesTr(item.downtimeMinutes)}
                                  </span>
                                ) : null}
                                {item.estimatedCost !== null ? (
                                  <span className="font-mono font-semibold text-foreground">
                                    Tahmini kayıp: {formatCurrencyTry(item.estimatedCost)}
                                  </span>
                                ) : null}
                                {item.photoCount > 0 ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Camera aria-hidden="true" className="size-3.5" />
                                    <span>{item.photoCount} fotoğraf</span>
                                  </span>
                                ) : null}
                                {item.aiConfidenceLevel ? (
                                  <span className="inline-flex items-center gap-1 text-status-info">
                                    <Sparkles aria-hidden="true" className="size-3.5" />
                                    <span>Yapay zekâ analizi var</span>
                                  </span>
                                ) : null}
                              </div>

                              <Link
                                href={`/panel/arizalar/${item.faultId}`}
                                className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
                              >
                                <span>Arıza Detayı</span>
                                <ArrowRight aria-hidden="true" className="size-3.5" />
                              </Link>
                            </div>
                          </article>
                        </li>
                      );
                    }

                    // RESOLUTION veya MAINTENANCE
                    return (
                      <li key={item.id} className="relative">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute top-4 -left-[2.2rem] flex size-8 items-center justify-center rounded-full border-2 shadow-2xs sm:-left-[2.45rem]",
                            meta.nodeClass
                          )}
                        >
                          <NodeIcon className="size-4" />
                        </span>

                        <article className="rounded-xl border border-border bg-surface p-4 shadow-2xs transition-colors hover:border-primary/40">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <MaintenanceTypeBadge type={item.maintenanceType} />
                              {item.faultCategory ? (
                                <Badge variant="neutral">
                                  <Tag aria-hidden="true" />
                                  <span>{FAULT_CATEGORY_LABELS[item.faultCategory]}</span>
                                </Badge>
                              ) : null}
                              {item.planTitle ? (
                                <Badge variant="info">
                                  <span>Plan: {item.planTitle}</span>
                                </Badge>
                              ) : null}
                            </div>

                            <time
                              dateTime={item.occurredAt}
                              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground-muted"
                            >
                              <Clock aria-hidden="true" className="size-3.5" />
                              <span>{formatTimeTr(item.occurredAt)}</span>
                            </time>
                          </div>

                          <h3 className="mt-2.5 text-base font-semibold text-foreground">
                            {item.summary}
                          </h3>

                          {item.faultTitle ? (
                            <p className="mt-1 text-xs font-medium text-foreground-muted">
                              İlgili arıza:{" "}
                              {item.faultId ? (
                                <Link
                                  href={`/panel/arizalar/${item.faultId}`}
                                  className="text-primary hover:underline"
                                >
                                  {item.faultTitle}
                                </Link>
                              ) : (
                                <span className="text-foreground">{item.faultTitle}</span>
                              )}
                            </p>
                          ) : null}

                          {item.details ? (
                            <p className="mt-1.5 max-w-prose whitespace-pre-line text-sm leading-6 text-foreground-muted">
                              {item.details}
                            </p>
                          ) : null}

                          {item.replacedParts ? (
                            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-border bg-surface-muted/60 px-3 py-2 text-xs">
                              <Package
                                aria-hidden="true"
                                className="mt-0.5 size-4 shrink-0 text-primary"
                              />
                              <div>
                                <span className="font-semibold text-foreground">
                                  Değişen parçalar:{" "}
                                </span>
                                <span className="text-foreground-muted">
                                  {item.replacedParts}
                                </span>
                              </div>
                            </div>
                          ) : null}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs text-foreground-muted">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                              <span className="inline-flex items-center gap-1">
                                <User aria-hidden="true" className="size-3.5" />
                                <span>Yapan: {item.performedByName}</span>
                              </span>
                              <span className="font-semibold text-foreground">
                                İşçilik: {formatDurationMinutesTr(item.durationMinutes)}
                              </span>
                              {item.cost !== null && item.cost > 0 ? (
                                <span className="font-mono font-semibold text-foreground">
                                  Maliyet: {formatCurrencyTry(item.cost)}
                                </span>
                              ) : null}
                            </div>

                            {item.faultId ? (
                              <Link
                                href={`/panel/arizalar/${item.faultId}`}
                                className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
                              >
                                <span>İlgili Arıza</span>
                                <ArrowRight aria-hidden="true" className="size-3.5" />
                              </Link>
                            ) : null}
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}

            {loadMoreError ? (
              <FormAlert variant="error" message={loadMoreError} />
            ) : null}

            {/* Sayfalama / Daha Fazla Yükle */}
            {hasMore ? (
              <div className="flex flex-col items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="w-full sm:w-auto sm:min-w-64"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        className="size-4 motion-safe:animate-spin"
                      />
                      <span>Kayıtlar yükleniyor...</span>
                    </>
                  ) : (
                    <span>
                      Daha Fazla Kayıt Yükle ({totalCount - items.length} kaldı)
                    </span>
                  )}
                </Button>
              </div>
            ) : totalCount > 0 ? (
              <p className="pt-2 text-center text-xs text-foreground-muted">
                Tüm eşleşen geçmiş kayıtları gösterildi ({items.length} / {totalCount}).
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
