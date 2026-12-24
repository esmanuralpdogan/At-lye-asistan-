"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Repeat2,
  Settings2,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { toast } from "sonner";
import { NotificationType } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { formatDateTimeTr } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  NotificationBellData,
  SerializedNotification,
} from "@/server/notifications";

type NotificationBellProps = {
  initialData: NotificationBellData;
  /** Masaüstü yan menüde açılır pencerenin hizalanması için. */
  popoverSide?: "bottom" | "right";
};

function NotificationItemIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case NotificationType.MAINTENANCE_OVERDUE:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-danger/12 text-status-danger">
          <AlertOctagon aria-hidden="true" className="size-4" />
        </span>
      );
    case NotificationType.MAINTENANCE_DUE:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-warning/15 text-status-warning">
          <CalendarClock aria-hidden="true" className="size-4" />
        </span>
      );
    case NotificationType.RECURRING_FAULT:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-danger/12 text-status-danger">
          <Repeat2 aria-hidden="true" className="size-4" />
        </span>
      );
    case NotificationType.FAULT_ASSIGNED:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-info/12 text-status-info">
          <Wrench aria-hidden="true" className="size-4" />
        </span>
      );
    case NotificationType.FAULT_CREATED:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-info/12 text-status-info">
          <TriangleAlert aria-hidden="true" className="size-4" />
        </span>
      );
    case NotificationType.FAULT_STATUS_CHANGED:
    default:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground-muted">
          <Bell aria-hidden="true" className="size-4" />
        </span>
      );
  }
}

export function NotificationBell({
  initialData,
  popoverSide = "bottom",
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [override, setOverride] = useState<{
    source: NotificationBellData;
    data: NotificationBellData;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const currentData =
    override && override.source === initialData ? override.data : initialData;
  const unreadCount = currentData.unreadCount;
  const items = currentData.items;

  const updateCurrentData = useCallback(
    (updater: (prev: NotificationBellData) => NotificationBellData) => {
      setOverride((prevOverride) => {
        const base =
          prevOverride && prevOverride.source === initialData
            ? prevOverride.data
            : initialData;
        return {
          source: initialData,
          data: updater(base),
        };
      });
    },
    [initialData]
  );

  const refreshBell = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/notifications?limit=10", {
        method: "GET",
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as NotificationBellData;
      if (typeof data.unreadCount === "number" && Array.isArray(data.items)) {
        updateCurrentData(() => data);
      }
    } catch {
      // Ağ kesintisinde mevcut listeyi koru
    } finally {
      setLoading(false);
    }
  }, [updateCurrentData]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void refreshBell();
    }
  };

  const markSingleRead = async (notification: SerializedNotification) => {
    if (notification.isRead) return;

    updateCurrentData((prev) => ({
      unreadCount: Math.max(0, prev.unreadCount - 1),
      items: prev.items.map((item) =>
        item.id === notification.id ? { ...item, isRead: true } : item
      ),
    }));

    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_read",
          notificationId: notification.id,
        }),
      });
      if (response.ok) {
        const result = (await response.json()) as { unreadCount?: number };
        if (typeof result.unreadCount === "number") {
          const nextCount = result.unreadCount;
          updateCurrentData((prev) => ({
            ...prev,
            unreadCount: nextCount,
          }));
        }
      }
    } catch {
      // İyimser güncelleme korunur; sonraki açılışta eşitlenir
    }
  };

  const handleNotificationClick = (notification: SerializedNotification) => {
    setOpen(false);
    if (!notification.isRead) {
      void markSingleRead(notification);
    }
    router.push(notification.targetHref);
  };

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;

    startTransition(async () => {
      const snapshot = currentData;

      updateCurrentData((prev) => ({
        unreadCount: 0,
        items: prev.items.map((item) => ({ ...item, isRead: true })),
      }));

      try {
        const response = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "mark_all_read" }),
        });
        if (!response.ok) {
          throw new Error("failed");
        }
        toast.success("Tüm bildirimler okundu olarak işaretlendi.");
        router.refresh();
      } catch {
        updateCurrentData(() => snapshot);
        toast.error("Bildirimler güncellenemedi. Lütfen tekrar deneyin.");
      }
    });
  };

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            unreadCount > 0
              ? `Bildirimler (${unreadCount} okunmamış)`
              : "Bildirimler"
          }
          className="relative shrink-0"
        >
          <Bell aria-hidden="true" className="size-5" />
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-status-danger px-1 text-[11px] leading-none font-bold text-destructive-foreground shadow-xs ring-2 ring-surface"
            >
              {badgeText}
            </span>
          ) : null}
        </Button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={popoverSide}
          align={popoverSide === "right" ? "start" : "end"}
          sideOffset={8}
          collisionPadding={12}
          className="z-50 flex max-h-[min(32rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">Bildirimler</h2>
              {unreadCount > 0 ? (
                <span className="inline-flex items-center rounded-full bg-status-danger/15 px-2 py-0.5 text-xs font-semibold text-status-danger">
                  {unreadCount} okunmamış
                </span>
              ) : null}
            </div>

            {unreadCount > 0 ? (
              <button
                type="button"
                disabled={isPending}
                onClick={handleMarkAllRead}
                className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <CheckCheck aria-hidden="true" className="size-3.5" />
                <span>Tümünü okundu yap</span>
              </button>
            ) : null}
          </div>

          <div
            className="flex-1 divide-y divide-border overflow-y-auto"
            aria-busy={loading}
          >
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-full bg-surface-muted text-foreground-muted">
                  <Bell aria-hidden="true" className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-foreground">
                  Henüz bildiriminiz yok
                </p>
                <p className="mt-1 text-xs leading-5 text-foreground-muted">
                  Yaklaşan veya geciken periyodik bakımlar burada görünecek.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "relative flex items-start gap-3 px-4 py-3 transition-colors",
                    item.isRead
                      ? "bg-popover hover:bg-surface-muted/70"
                      : "bg-primary/6 hover:bg-primary/10"
                  )}
                >
                  {!item.isRead ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-4 left-1.5 size-2 rounded-full bg-primary"
                    />
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <NotificationItemIcon type={item.type} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        className={cn(
                          "text-sm leading-snug text-foreground",
                          item.isRead ? "font-medium" : "font-semibold"
                        )}
                      >
                        {item.title}
                      </p>
                      <p className="line-clamp-2 text-xs leading-5 text-foreground-muted">
                        {item.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-foreground-muted">
                        <span>{formatDateTimeTr(item.createdAt)}</span>
                        {item.machineCode ? (
                          <span className="font-mono font-semibold text-primary">
                            {item.machineCode} →
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {!item.isRead ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void markSingleRead(item);
                      }}
                      aria-label="Okundu olarak işaretle"
                      title="Okundu olarak işaretle"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-foreground-muted hover:bg-surface hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Check aria-hidden="true" className="size-4" />
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-muted/60 px-3 py-2">
            <Link
              href="/panel/bildirimler"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 text-xs font-semibold text-primary hover:bg-primary/10"
            >
              Tüm Bildirimler
            </Link>
            <Link
              href="/panel/bildirimler#tercihler"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-foreground-muted hover:bg-surface hover:text-foreground"
            >
              <Settings2 aria-hidden="true" className="size-3.5" />
              <span>Tercihler</span>
            </Link>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
