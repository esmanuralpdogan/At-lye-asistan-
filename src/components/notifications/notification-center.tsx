"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationTypeBadge } from "@/components/ui/status-badges";
import { formatDateTimeTr } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  NotificationCategoryFilter,
  NotificationListFilter,
  NotificationListQuery,
} from "@/lib/validation/notifications";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/actions/notifications";
import type {
  NotificationPageResult,
  SerializedNotification,
} from "@/server/notifications";

type NotificationCenterProps = {
  result: NotificationPageResult;
  query: NotificationListQuery;
};

const READ_FILTER_OPTIONS: ReadonlyArray<{
  value: NotificationListFilter;
  label: string;
}> = [
  { value: "all", label: "Tümü" },
  { value: "unread", label: "Okunmamışlar" },
];

const CATEGORY_FILTER_OPTIONS: ReadonlyArray<{
  value: NotificationCategoryFilter;
  label: string;
}> = [
  { value: "all", label: "Tüm Türler" },
  { value: "maintenance", label: "Periyodik Bakım" },
  { value: "fault", label: "Arıza ve İş Akışı" },
];

export function NotificationCenter({ result, query }: NotificationCenterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const navigateWithParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "all" || value === "1") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleMarkOne = (notification: SerializedNotification) => {
    if (notification.isRead) return;
    setPendingId(notification.id);
    startTransition(async () => {
      try {
        const res = await markNotificationReadAction(notification.id);
        setPendingId(null);
        if (res.status === "success") {
          toast.success(res.message);
          router.refresh();
        } else {
          toast.error(res.message);
        }
      } catch {
        setPendingId(null);
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  };

  const handleOpenNotification = (notification: SerializedNotification) => {
    if (!notification.isRead) {
      void markNotificationReadAction(notification.id).catch(() => {});
    }
    router.push(notification.targetHref);
  };

  const handleMarkAll = () => {
    if (result.unreadCount === 0) return;
    startTransition(async () => {
      try {
        const res = await markAllNotificationsReadAction();
        if (res.status === "success") {
          toast.success(res.message);
          router.refresh();
        } else {
          toast.error(res.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  };

  return (
    <section aria-label="Bildirim listesi" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-surface-muted/70 p-1">
            {READ_FILTER_OPTIONS.map((opt) => {
              const active = query.durum === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    navigateWithParams({ durum: opt.value, sayfa: undefined })
                  }
                  className={cn(
                    "min-h-11 rounded-md px-3 text-sm font-semibold transition-colors",
                    active
                      ? "bg-surface text-primary shadow-2xs"
                      : "text-foreground-muted hover:text-foreground"
                  )}
                >
                  {opt.label}
                  {opt.value === "unread" && result.unreadCount > 0
                    ? ` (${result.unreadCount})`
                    : ""}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Bildirim kategorisi"
            value={query.kategori}
            onChange={(event) =>
              navigateWithParams({
                kategori: event.target.value,
                sayfa: undefined,
              })
            }
            className="min-h-11 rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
          >
            {CATEGORY_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isPending || result.unreadCount === 0}
          onClick={handleMarkAll}
        >
          <CheckCheck aria-hidden="true" className="size-4" />
          <span>Tümünü Okundu İşaretle</span>
        </Button>
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={
            query.durum === "unread"
              ? "Okunmamış bildiriminiz kalmadı"
              : "Henüz bildirim bulunmuyor"
          }
          description={
            query.durum === "unread"
              ? "Tüm bildirimlerinizi incelediniz. Geçmiş bildirimleri görmek için Tümü filtresini seçebilirsiniz."
              : "Yaklaşan veya geciken bakım hatırlatmaları geldiğinde burada listelenecektir."
          }
          action={
            query.durum !== "all" || query.kategori !== "all" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(pathname)}
              >
                Tüm Bildirimleri Göster
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-2.5">
          {result.items.map((item) => (
            <article
              key={item.id}
              className={cn(
                "relative rounded-xl border p-4 shadow-xs transition-colors",
                item.isRead
                  ? "border-border bg-surface"
                  : "border-primary/40 bg-primary/5"
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isRead ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground"
                      >
                        Yeni
                      </span>
                    ) : null}
                    <NotificationTypeBadge type={item.type} />
                    {item.machineCode ? (
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                        {item.machineCode}
                      </span>
                    ) : null}
                    <span className="text-xs text-foreground-muted">
                      {formatDateTimeTr(item.createdAt)}
                    </span>
                  </div>

                  <h3
                    className={cn(
                      "text-base text-foreground",
                      item.isRead ? "font-medium" : "font-semibold"
                    )}
                  >
                    {item.title}
                  </h3>

                  <p className="max-w-prose text-sm leading-6 text-foreground-muted">
                    {item.message}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={item.isRead ? "outline" : "default"}
                    onClick={() => handleOpenNotification(item)}
                  >
                    <span>
                      {item.machineCode ? "Makineye Git" : "Detayı Aç"}
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>

                  {!item.isRead ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isPending && pendingId === item.id}
                      onClick={() => handleMarkOne(item)}
                    >
                      <Check aria-hidden="true" className="size-4" />
                      <span>Okundu</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {result.totalPages > 1 ? (
        <nav
          aria-label="Bildirimler sayfalama"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
        >
          <p className="text-xs text-foreground-muted sm:text-sm">
            Toplam <strong className="text-foreground">{result.totalCount}</strong>{" "}
            bildirim · Sayfa <strong className="text-foreground">{result.page}</strong> /{" "}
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
    </section>
  );
}
