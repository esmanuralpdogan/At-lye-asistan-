import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { NotificationPreferencesForm } from "@/components/notifications/notification-preferences-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { notificationListQuerySchema } from "@/lib/validation/notifications";
import {
  getEffectiveNotificationPreferences,
  listUserNotifications,
} from "@/server/notifications";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Bildirimler ve Tercihler",
  description:
    "Uygulama içi bakım ve arıza bildirimleri ile kişisel bildirim tercihleri.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

type NotificationsPageProps = {
  searchParams: Promise<RawSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function NotificationsPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}

async function NotificationsPageContent({ searchParams }: NotificationsPageProps) {
  const [rawParams, { session, tenantDb }] = await Promise.all([
    searchParams,
    requireTenantSession("/panel/bildirimler"),
  ]);

  const query = notificationListQuerySchema.parse({
    durum: firstParam(rawParams.durum),
    kategori: firstParam(rawParams.kategori),
    sayfa: firstParam(rawParams.sayfa),
    limit: "20",
  });

  const [notificationsResult, preferences] = await Promise.all([
    listUserNotifications(tenantDb, session.user.id, query),
    getEffectiveNotificationPreferences(tenantDb, session.user.id, session.user.role),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-primary">Bildirim Merkezi</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Bildirimler ve Tercihler
          </h1>
          <p className="max-w-prose text-sm leading-6 text-foreground-muted">
            Yaklaşan ve geciken periyodik bakımları tek dokunuşla ilgili makinede açın,
            bildirim kanallarınızı ihtiyacınıza göre düzenleyin.
          </p>
        </div>

        <Button asChild variant="outline" className="shrink-0">
          <Link href="/panel/bakim">
            <CalendarClock aria-hidden="true" className="size-4" />
            <span>Periyodik Bakım Planları</span>
          </Link>
        </Button>
      </header>

      <NotificationCenter result={notificationsResult} query={query} />

      <NotificationPreferencesForm
        initialPreferences={preferences}
        userEmail={session.user.email}
      />
    </div>
  );
}

export default function NotificationsPage(props: NotificationsPageProps) {
  return (
    <Suspense fallback={<NotificationsPageSkeleton />}>
      <NotificationsPageContent {...props} />
    </Suspense>
  );
}
