"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Loader2, RotateCcw, Search, X } from "lucide-react";
import type { MachineCriticality, MachineStatus } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MACHINE_CRITICALITY_LABELS,
  MACHINE_STATUS_LABELS,
} from "@/lib/domain-labels";
import {
  MACHINE_CRITICALITY_LIST,
  MACHINE_STATUS_LIST,
  type MachineArchiveFilter,
  type MachineSortOption,
} from "@/lib/validation/machines";
import { cn } from "@/lib/utils";

type MachineFiltersProps = {
  initialQuery: string;
  initialStatus?: MachineStatus;
  initialCriticality?: MachineCriticality;
  initialArchive: MachineArchiveFilter;
  initialSort: MachineSortOption;
  isAdmin: boolean;
  archivedCount: number;
};

const SORT_LABELS: Record<MachineSortOption, string> = {
  newest: "En yeni eklenen",
  name_asc: "Ada göre (A-Z)",
  name_desc: "Ada göre (Z-A)",
  criticality_desc: "Kritikliğe göre (Yüksekten düşüğe)",
  cost_desc: "Duruş maliyetine göre (Yüksekten düşüğe)",
};

export function MachineFilters({
  initialQuery,
  initialStatus,
  initialCriticality,
  initialArchive,
  initialSort,
  isAdmin,
  archivedCount,
}: MachineFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchText, setSearchText] = useState(initialQuery);

  const hasActiveFilters = Boolean(
    initialQuery ||
      initialStatus ||
      initialCriticality ||
      (isAdmin && initialArchive !== "active") ||
      initialSort !== "newest"
  );

  function navigateWithParams(overrides: {
    q?: string;
    durum?: string;
    kritiklik?: string;
    arsiv?: MachineArchiveFilter;
    sira?: MachineSortOption;
  }) {
    const params = new URLSearchParams();

    const nextQ = (overrides.q !== undefined ? overrides.q : searchText).trim();
    const nextStatus = overrides.durum !== undefined ? overrides.durum : (initialStatus ?? "");
    const nextCriticality =
      overrides.kritiklik !== undefined ? overrides.kritiklik : (initialCriticality ?? "");
    const nextArchive = overrides.arsiv !== undefined ? overrides.arsiv : initialArchive;
    const nextSort = overrides.sira !== undefined ? overrides.sira : initialSort;

    if (nextQ) {
      params.set("q", nextQ);
    }
    if (nextStatus) {
      params.set("durum", nextStatus);
    }
    if (nextCriticality) {
      params.set("kritiklik", nextCriticality);
    }
    if (isAdmin && nextArchive !== "active") {
      params.set("arsiv", nextArchive);
    }
    if (nextSort !== "newest") {
      params.set("sira", nextSort);
    }

    const queryString = params.toString();
    const targetUrl = queryString ? `/panel/makineler?${queryString}` : "/panel/makineler";

    startTransition(() => {
      router.push(targetUrl);
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateWithParams({ q: searchText });
  }

  function handleClearSearch() {
    setSearchText("");
    navigateWithParams({ q: "" });
  }

  function handleResetAll() {
    setSearchText("");
    startTransition(() => {
      router.push("/panel/makineler");
    });
  }

  return (
    <section
      aria-label="Makine arama ve filtreleme"
      className={cn(
        "space-y-4 rounded-xl border border-border bg-surface p-4 shadow-xs transition-opacity sm:p-5",
        isPending && "opacity-75"
      )}
    >
      {/* Arama çubuğu */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="machine-search-input" className="sr-only">
            Makine ara
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted"
          />
          <Input
            id="machine-search-input"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Ad, kod, seri no, marka veya konum ile ara..."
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

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Search aria-hidden="true" className="size-4" />
          )}
          <span>Ara</span>
        </Button>
      </form>

      {/* Filtreler ve Sıralama */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <label
            htmlFor="filter-machine-status"
            className="block text-xs font-semibold text-foreground-muted"
          >
            Durum
          </label>
          <select
            id="filter-machine-status"
            value={initialStatus ?? ""}
            disabled={isPending}
            onChange={(event) => navigateWithParams({ durum: event.target.value })}
            className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
          >
            <option value="">Tüm durumlar</option>
            {MACHINE_STATUS_LIST.map((status) => (
              <option key={status} value={status}>
                {MACHINE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-machine-criticality"
            className="block text-xs font-semibold text-foreground-muted"
          >
            Kritiklik Seviyesi
          </label>
          <select
            id="filter-machine-criticality"
            value={initialCriticality ?? ""}
            disabled={isPending}
            onChange={(event) => navigateWithParams({ kritiklik: event.target.value })}
            className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
          >
            <option value="">Tüm kritiklikler</option>
            {MACHINE_CRITICALITY_LIST.map((level) => (
              <option key={level} value={level}>
                {MACHINE_CRITICALITY_LABELS[level]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-machine-sort"
            className="block text-xs font-semibold text-foreground-muted"
          >
            Sıralama
          </label>
          <select
            id="filter-machine-sort"
            value={initialSort}
            disabled={isPending}
            onChange={(event) =>
              navigateWithParams({ sira: event.target.value as MachineSortOption })
            }
            className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
          >
            {(Object.keys(SORT_LABELS) as MachineSortOption[]).map((sortKey) => (
              <option key={sortKey} value={sortKey}>
                {SORT_LABELS[sortKey]}
              </option>
            ))}
          </select>
        </div>

        {isAdmin ? (
          <div className="space-y-1">
            <label
              htmlFor="filter-machine-archive"
              className="block text-xs font-semibold text-foreground-muted"
            >
              Envanter Görünümü
            </label>
            <select
              id="filter-machine-archive"
              value={initialArchive}
              disabled={isPending}
              onChange={(event) =>
                navigateWithParams({ arsiv: event.target.value as MachineArchiveFilter })
              }
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm"
            >
              <option value="active">Aktif makineler</option>
              <option value="archived">Arşivlenmiş ({archivedCount})</option>
              <option value="all">Tümü (Aktif + Arşiv)</option>
            </select>
          </div>
        ) : null}
      </div>

      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
            {initialArchive === "archived" ? (
              <>
                <Archive aria-hidden="true" className="size-3.5" />
                <span>Arşivlenmiş makineler görüntüleniyor.</span>
              </>
            ) : (
              <span>Aktif arama veya filtre uygulanıyor.</span>
            )}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={handleResetAll}
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            <span>Filtreleri Temizle</span>
          </Button>
        </div>
      ) : null}
    </section>
  );
}
