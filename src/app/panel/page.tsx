import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Cog,
  Palette,
  Plus,
  ShieldCheck,
  TriangleAlert,
  Users,
} from "lucide-react";
import { FaultStatus } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RoleBadge } from "@/components/ui/role-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdminRole, isTechnicianOrAdmin, USER_ROLE_DESCRIPTIONS } from "@/lib/roles";
import { getMaintenancePlanSummary } from "@/server/maintenance-plans";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Panel",
  description: "Atölye Asistanı korumalı çalışma alanı.",
};

function PanelCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Skeleton className="h-56 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

function PanelPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-xl" />
      <PanelCardsSkeleton />
    </div>
  );
}

async function PanelSummaryMetrics({
  session,
}: {
  session: Awaited<ReturnType<typeof requireTenantSession>>["session"];
}) {
  const { tenantDb } = await requireTenantSession("/panel");
  const canManageUsers = isAdminRole(session.user.role);
  const canManageWorkflow = isTechnicianOrAdmin(session.user.role);

  const [
    machineCount,
    openFaultCount,
    myAssignedActiveCount,
    unassignedActiveCount,
    activeUserCount,
    maintenanceSummary,
  ] = await Promise.all([
    tenantDb.machine.count({ where: { archivedAt: null } }),
    tenantDb.fault.count({
      where: {
        status: {
          in: [FaultStatus.OPEN, FaultStatus.INVESTIGATING, FaultStatus.IN_PROGRESS],
        },
      },
    }),
    canManageWorkflow
      ? tenantDb.fault.count({
          where: {
            assignedToId: session.user.id,
            status: {
              in: [FaultStatus.OPEN, FaultStatus.INVESTIGATING, FaultStatus.IN_PROGRESS],
            },
          },
        })
      : Promise.resolve(null),
    canManageWorkflow
      ? tenantDb.fault.count({
          where: {
            assignedToId: null,
            status: {
              in: [FaultStatus.OPEN, FaultStatus.INVESTIGATING, FaultStatus.IN_PROGRESS],
            },
          },
        })
      : Promise.resolve(null),
    canManageUsers
      ? tenantDb.user.count({ where: { isActive: true } })
      : Promise.resolve(null),
    getMaintenancePlanSummary(tenantDb),
  ]);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Building2 aria-hidden="true" className="size-5" />
              <CardTitle>İşletme Özeti</CardTitle>
            </div>
            <CardDescription>{session.organization.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {session.organization.sector ? (
              <p className="text-sm text-foreground-muted">
                Sektör: <strong className="text-foreground">{session.organization.sector}</strong>
              </p>
            ) : null}
            <p className="text-sm text-foreground-muted">
              Kayıtlı makine sayısı:{" "}
              <strong className="font-mono text-base text-foreground">{machineCount}</strong>
            </p>
            <p className="text-sm text-foreground-muted">
              Açık arıza bildirimi:{" "}
              <strong className="font-mono text-base text-foreground">{openFaultCount}</strong>
            </p>
            {myAssignedActiveCount !== null ? (
              <p className="text-sm text-foreground-muted">
                Üzerinize atanan aktif iş:{" "}
                <strong className="font-mono text-base text-primary">
                  {myAssignedActiveCount}
                </strong>
                {unassignedActiveCount !== null ? (
                  <>
                    {" "}
                    ·{" "}
                    <Link
                      href="/panel/islerim?durum=havuz"
                      className="font-semibold text-status-danger underline-offset-2 hover:underline"
                    >
                      {unassignedActiveCount} atanmamış (havuz)
                    </Link>
                  </>
                ) : null}
              </p>
            ) : null}
            <p className="text-sm text-foreground-muted">
              Periyodik bakım durumu:{" "}
              <strong className="font-mono text-base text-status-danger">
                {maintenanceSummary.overdueCount} geciken
              </strong>{" "}
              ·{" "}
              <strong className="font-mono text-base text-status-warning">
                {maintenanceSummary.upcomingCount} yaklaşan
              </strong>
            </p>
          </CardContent>
          <CardFooter className="flex flex-wrap gap-2">
            <Button asChild variant="destructive">
              <Link href="/panel/arizalar/yeni">
                <TriangleAlert aria-hidden="true" className="size-4" />
                <span>Arıza Bildir</span>
              </Link>
            </Button>
            {canManageWorkflow ? (
              <Button asChild variant="secondary">
                <Link href="/panel/islerim">
                  <ClipboardCheck aria-hidden="true" className="size-4" />
                  <span>Bana Atanan İşler</span>
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/panel/bakim">
                <CalendarClock aria-hidden="true" className="size-4" />
                <span>Periyodik Bakım</span>
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/panel/makineler">
                <Cog aria-hidden="true" className="size-4" />
                <span>Makine Envanteri</span>
              </Link>
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck aria-hidden="true" className="size-5" />
              <CardTitle>Rol ve Hesap</CardTitle>
            </div>
            <CardDescription>{session.user.email}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <RoleBadge role={session.user.role} />
            </div>
            <p className="text-sm leading-6 text-foreground-muted">
              {USER_ROLE_DESCRIPTIONS[session.user.role]}
            </p>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline">
              <Link href="/panel/bildirimler">
                <Bell aria-hidden="true" className="size-4" />
                <span>Bildirimler ve Tercihler</span>
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {canManageUsers ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Users aria-hidden="true" className="size-5" />
              <CardTitle>Yönetici İşlemleri</CardTitle>
            </div>
            <CardDescription>
              İşletmenizde şu anda{" "}
              <strong className="text-foreground">{activeUserCount} aktif kullanıcı</strong>{" "}
              bulunuyor. Yeni çalışan davet edebilir, rolleri ve hesap erişimlerini
              yönetebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-wrap gap-2 bg-transparent">
            <Button asChild size="lg">
              <Link href="/panel/yonetim">
                <BarChart3 aria-hidden="true" className="size-4" />
                <span>Yönetici Paneli</span>
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/panel/makineler/yeni">
                <Plus aria-hidden="true" className="size-4" />
                <span>Yeni Makine Ekle</span>
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/panel/kullanicilar">
                <Users aria-hidden="true" className="size-4" />
                <span>Kullanıcı Yönetimi</span>
              </Link>
            </Button>
            {process.env.NODE_ENV !== "production" ? (
              <Button asChild variant="outline">
                <Link href="/tasarim-sistemi">
                  <Palette aria-hidden="true" className="size-4" />
                  <span>Tasarım Sistemi Önizlemesi</span>
                </Link>
              </Button>
            ) : null}
          </CardFooter>
        </Card>
      ) : process.env.NODE_ENV !== "production" ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Palette aria-hidden="true" className="size-5" />
              <CardTitle>Tasarım Sistemi ve Bileşenler</CardTitle>
            </div>
            <CardDescription>
              Platformun ortak bileşenlerini, durum rozetlerini ve açık/koyu tema görünümünü örnek
              sayfada inceleyebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild variant="outline">
              <Link href="/tasarim-sistemi">
                <Palette aria-hidden="true" className="size-4" />
                <span>Tasarım Sistemini Aç</span>
              </Link>
            </Button>
          </CardFooter>
        </Card>
      ) : null}
    </>
  );
}

async function ProtectedPanelContent() {
  const { session } = await requireTenantSession("/panel");

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-border bg-surface p-6 shadow-xs">
        <p className="text-sm font-semibold text-primary">Atölye Asistanı</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Hoş geldiniz, {session.user.fullName}
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-foreground-muted">
          İşletmenize ait makineleri, arıza bildirimlerini ve bakım planlarını buradan takip
          edebilirsiniz.
        </p>
      </header>

      <Suspense fallback={<PanelCardsSkeleton />}>
        <PanelSummaryMetrics session={session} />
      </Suspense>
    </div>
  );
}

export default function PanelPage() {
  return (
    <Suspense fallback={<PanelPageSkeleton />}>
      <ProtectedPanelContent />
    </Suspense>
  );
}
