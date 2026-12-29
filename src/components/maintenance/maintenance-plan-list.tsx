"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CompleteMaintenanceDialog } from "@/components/maintenance/complete-maintenance-dialog";
import { MaintenancePlanFormDialog } from "@/components/maintenance/maintenance-plan-form-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { MaintenancePlanDueBadge } from "@/components/ui/status-badges";
import { formatDateTr } from "@/lib/format";
import { formatMaintenancePeriodTr } from "@/lib/maintenance-schedule";
import type {
  MaintenanceListFilter,
  MaintenancePlanFilterInput,
} from "@/lib/validation/maintenance-plans";
import { toggleMaintenancePlanActiveAction } from "@/server/actions/maintenance-plans";
import type {
  MaintenanceMachineOption,
  MaintenancePlanListItem,
  MaintenancePlanListResult,
} from "@/server/maintenance-plans";

type MaintenancePlanListProps = {
  result: MaintenancePlanListResult;
  filter: MaintenancePlanFilterInput;
  machines: MaintenanceMachineOption[];
  canManage: boolean;
};

const FILTER_TABS: ReadonlyArray<{
  value: MaintenanceListFilter;
  label: string;
}> = [
  { value: "all", label: "Tümü" },
  { value: "overdue", label: "Gecikenler" },
  { value: "upcoming", label: "Yaklaşanlar" },
  { value: "scheduled", label: "İleri Tarihli" },
  { value: "inactive", label: "Pasif Planlar" },
];

export function MaintenancePlanList({
  result,
  filter,
  machines,
  canManage,
}: MaintenancePlanListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchText, setSearchText] = useState(filter.q ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MaintenancePlanListItem | null>(null);
  const [completingPlan, setCompletingPlan] = useState<MaintenancePlanListItem | null>(
    null
  );
  const [toggleTarget, setToggleTarget] = useState<MaintenancePlanListItem | null>(null);

  const navigateWithParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (
        !value ||
        (key === "durum" && value === "all") ||
        (key === "sayfa" && value === "1")
      ) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithParams({
      q: searchText.trim() || undefined,
      sayfa: undefined,
    });
  };

  const handleConfirmToggle = () => {
    if (!toggleTarget) return;
    const plan = toggleTarget;
    const nextActive = !plan.isActive;

    startTransition(async () => {
      try {
        const res = await toggleMaintenancePlanActiveAction(plan.id, nextActive);
        if (res.status === "success") {
          toast.success(res.message);
          setToggleTarget(null);
          router.refresh();
        } else {
          toast.error(res.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  };

  const hasActiveFilter = Boolean(
    filter.q || filter.makine || filter.durum !== "all"
  );

  return (
    <div className="space-y-5">
      {/* Üst Filtre Çubuğu */}
      <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Bakım planı durum filtreleri"
            className="flex flex-wrap gap-1.5"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter.durum === tab.value;
              const badgeCount =
                tab.value === "overdue"
                  ? result.summary.overdueCount
                  : tab.value === "upcoming"
                    ? result.summary.upcomingCount
                    : null;

              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    navigateWithParams({ durum: tab.value, sayfa: undefined })
                  }
                  className={
                    active
                      ? "inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-2xs"
                      : "inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-muted/70 px-3.5 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
                  }
                >
                  <span>{tab.label}</span>
                  {badgeCount !== null && badgeCount > 0 ? (
                    <span
                      className={
                        active
                          ? "rounded-full bg-primary-foreground/20 px-1.5 py-0.5 font-mono text-xs"
                          : tab.value === "overdue"
                            ? "rounded-full bg-status-danger/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-status-danger"
                            : "rounded-full bg-status-warning/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-status-warning"
                      }
                    >
                      {badgeCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {canManage ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={machines.length === 0}
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>Yeni Bakım Planı</span>
            </Button>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-border pt-3 md:grid-cols-12">
          <form
            onSubmit={handleSearchSubmit}
            className="flex gap-2 md:col-span-7"
          >
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Plan başlığı, makine adı veya kodu ara..."
                aria-label="Bakım planlarında ara"
                className="pl-10"
              />
            </div>
            <Button type="submit" variant="secondary">
              Ara
            </Button>
          </form>

          <div className="flex gap-2 md:col-span-5">
            <select
              aria-label="Makineye göre filtrele"
              value={filter.makine ?? ""}
              onChange={(event) =>
                navigateWithParams({
                  makine: event.target.value || undefined,
                  sayfa: undefined,
                })
              }
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
            >
              <option value="">Tüm makineler</option>
              {machines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.code} — {machine.name}
                </option>
              ))}
            </select>

            {hasActiveFilter ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchText("");
                  router.push(pathname);
                }}
                aria-label="Filtreleri temizle"
              >
                <X aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">Temizle</span>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Plan Listesi */}
      {result.items.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={
            hasActiveFilter
              ? "Filtreye uygun bakım planı bulunamadı"
              : "Henüz periyodik bakım planı oluşturulmadı"
          }
          description={
            hasActiveFilter
              ? "Arama kriterlerinizi temizleyerek tüm planları görüntüleyebilirsiniz."
              : "Makineleriniz için düzenli bakım periyotları tanımlayarak planlı bakımları zamanında hatırlatın."
          }
          action={
            hasActiveFilter ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchText("");
                  router.push(pathname);
                }}
              >
                Filtreleri Temizle
              </Button>
            ) : canManage && machines.length > 0 ? (
              <Button type="button" onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden="true" className="size-4" />
                <span>İlk Bakım Planını Ekle</span>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {result.items.map((plan) => {
            const isOverdue = plan.dueStatus === "OVERDUE";
            const isUrgent =
              plan.dueStatus === "DUE_TODAY" || plan.dueStatus === "UPCOMING";

            return (
              <article
                key={plan.id}
                className={
                  isOverdue
                    ? "rounded-xl border border-status-danger/45 bg-surface p-4 shadow-xs sm:p-5"
                    : isUrgent
                      ? "rounded-xl border border-status-warning/45 bg-surface p-4 shadow-xs sm:p-5"
                      : "rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5"
                }
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <MaintenancePlanDueBadge
                        status={plan.dueStatus}
                        daysUntilDue={plan.daysUntilDue}
                        overdueDays={plan.overdueDays}
                      />
                      <Link
                        href={`/panel/makineler/${plan.machineId}#periyodik-bakim`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary hover:text-primary"
                      >
                        <span className="font-mono">{plan.machineCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-52 sm:max-w-none">
                          {plan.machineName}
                        </span>
                      </Link>
                    </div>

                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                      {plan.title}
                    </h2>

                    {plan.description ? (
                      <p className="max-w-prose text-sm leading-6 text-foreground-muted">
                        {plan.description}
                      </p>
                    ) : null}

                    <dl className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-3 sm:gap-4 sm:text-sm">
                      <div className="rounded-lg bg-surface-muted/60 px-3 py-2">
                        <dt className="text-xs text-foreground-muted">Periyot</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {formatMaintenancePeriodTr(plan.intervalDays)}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-surface-muted/60 px-3 py-2">
                        <dt className="text-xs text-foreground-muted">Son Bakım</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-foreground">
                          {plan.lastCompletedAt
                            ? formatDateTr(plan.lastCompletedAt)
                            : "Henüz yapılmadı"}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-surface-muted/60 px-3 py-2">
                        <dt className="text-xs text-foreground-muted">Sonraki Bakım</dt>
                        <dd
                          className={
                            isOverdue
                              ? "mt-0.5 font-mono font-semibold text-status-danger"
                              : isUrgent
                                ? "mt-0.5 font-mono font-semibold text-status-warning"
                                : "mt-0.5 font-mono font-semibold text-foreground"
                          }
                        >
                          {formatDateTr(plan.nextDueAt)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-col lg:items-stretch">
                    {canManage && plan.isActive && !plan.machineArchived ? (
                      <Button
                        type="button"
                        onClick={() => setCompletingPlan(plan)}
                      >
                        <CheckCircle2 aria-hidden="true" className="size-4" />
                        <span>Bakımı Tamamla</span>
                      </Button>
                    ) : null}

                    <Button asChild variant="outline" size="sm">
                      <Link
                        href={`/panel/makineler/${plan.machineId}#periyodik-bakim`}
                      >
                        <Wrench aria-hidden="true" className="size-4" />
                        <span>Makine Kartı</span>
                      </Link>
                    </Button>

                    {canManage ? (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => setEditingPlan(plan)}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                          <span>Düzenle</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setToggleTarget(plan)}
                          aria-label={
                            plan.isActive ? "Planı pasife al" : "Planı aktifleştir"
                          }
                        >
                          {plan.isActive ? (
                            <>
                              <PauseCircle aria-hidden="true" className="size-4" />
                              <span>Pasife Al</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle aria-hidden="true" className="size-4" />
                              <span>Aktifleştir</span>
                            </>
                          )}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sayfalama */}
      {result.totalPages > 1 ? (
        <nav
          aria-label="Bakım planları sayfalama"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
        >
          <p className="text-xs text-foreground-muted sm:text-sm">
            Toplam <strong className="text-foreground">{result.totalCount}</strong> plan ·
            Sayfa <strong className="text-foreground">{result.page}</strong> /{" "}
            {result.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.page <= 1}
              onClick={() =>
                navigateWithParams({ sayfa: String(result.page - 1) })
              }
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              <span>Önceki</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.page >= result.totalPages}
              onClick={() =>
                navigateWithParams({ sayfa: String(result.page + 1) })
              }
            >
              <span>Sonraki</span>
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </nav>
      ) : null}

      {/* Yeni Plan Modalı */}
      {createOpen ? (
        <MaintenancePlanFormDialog
          key="create-plan"
          open={createOpen}
          onOpenChange={setCreateOpen}
          machines={machines}
          defaultMachineId={filter.makine}
        />
      ) : null}

      {/* Düzenleme Modalı */}
      {editingPlan ? (
        <MaintenancePlanFormDialog
          key={`edit-${editingPlan.id}`}
          open={Boolean(editingPlan)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setEditingPlan(null);
          }}
          machines={machines}
          plan={editingPlan}
        />
      ) : null}

      {/* Bakım Tamamlama Modalı */}
      {completingPlan ? (
        <CompleteMaintenanceDialog
          key={`complete-${completingPlan.id}`}
          open={Boolean(completingPlan)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setCompletingPlan(null);
          }}
          plan={completingPlan}
        />
      ) : null}

      {/* Pasife Al / Aktifleştir Onay Diyaloğu */}
      <Dialog
        open={Boolean(toggleTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setToggleTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {toggleTarget?.isActive
                ? "Bakım Planını Pasife Al"
                : "Bakım Planını Yeniden Aktifleştir"}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget?.isActive
                ? `"${toggleTarget.title}" planı pasife alındığında geçmiş kayıtlar korunur ancak hatırlatma bildirimi gönderilmez.`
                : `"${toggleTarget?.title}" planı yeniden aktif edildiğinde sonraki bakım tarihine göre hatırlatmalar devam eder.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setToggleTarget(null)}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              variant={toggleTarget?.isActive ? "destructive" : "default"}
              disabled={isPending}
              onClick={handleConfirmToggle}
            >
              {toggleTarget?.isActive ? "Pasife Al" : "Aktifleştir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
