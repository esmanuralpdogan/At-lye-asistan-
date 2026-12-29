import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { sanitizeRedirectPath } from "@/lib/validation/auth";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};
import { Bell } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { AppShell } from "@/components/layout/app-shell";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Skeleton } from "@/components/ui/skeleton";
import { getNotificationBellData } from "@/server/notifications";
import { createTenantDb, requireTenantSession } from "@/server/tenant-db";

function NotificationBellSkeleton() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted"
    >
      <Bell className="size-4 opacity-50" />
    </span>
  );
}

async function AsyncNotificationBell({
  organizationId,
  userId,
  popoverSide,
}: {
  organizationId: string;
  userId: string;
  popoverSide: "bottom" | "right";
}) {
  const tenantDb = createTenantDb(organizationId);
  const bellData = await getNotificationBellData(tenantDb, userId, 10);
  return <NotificationBell initialData={bellData} popoverSide={popoverSide} />;
}

function PanelShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface-muted md:flex-row">
      <div className="hidden md:flex md:w-68 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface md:p-4">
        <Skeleton className="h-12 w-full" />
        <div className="mt-6 space-y-2">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
        <div className="mt-auto space-y-3 pt-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-6 md:p-8">
        <Skeleton className="h-28 w-full max-w-5xl rounded-xl" />
        <div className="mt-6 grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

async function AuthenticatedPanelShell({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const nextPath = sanitizeRedirectPath(
    requestHeaders.get("x-atolye-next-path") ?? "/panel"
  );
  const { session } = await requireTenantSession(nextPath);

  return (
    <AppShell
      organizationName={session.organization.name}
      organizationSector={session.organization.sector}
      user={{
        fullName: session.user.fullName,
        email: session.user.email,
        role: session.user.role,
      }}
      notificationSlot={
        <Suspense fallback={<NotificationBellSkeleton />}>
          <AsyncNotificationBell
            organizationId={session.user.organizationId}
            userId={session.user.id}
            popoverSide="bottom"
          />
        </Suspense>
      }
      desktopNotificationSlot={
        <Suspense fallback={<NotificationBellSkeleton />}>
          <AsyncNotificationBell
            organizationId={session.user.organizationId}
            userId={session.user.id}
            popoverSide="right"
          />
        </Suspense>
      }
      headerAction={<LogoutButton compact />}
      sidebarFooterAction={<LogoutButton />}
    >
      {children}
    </AppShell>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PanelShellSkeleton />}>
      <AuthenticatedPanelShell>{children}</AuthenticatedPanelShell>
    </Suspense>
  );
}
