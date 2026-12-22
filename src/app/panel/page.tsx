import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { RoleBadge } from "@/components/ui/role-badge";
import { isAdminRole, USER_ROLE_DESCRIPTIONS } from "@/lib/roles";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Panel",
  description: "Atölye Asistanı korumalı çalışma alanı.",
};

async function ProtectedPanelContent() {
  const { session, tenantDb } = await requireTenantSession("/panel");
  const canManageUsers = isAdminRole(session.user.role);

  const [machineCount, activeUserCount] = await Promise.all([
    tenantDb.machine.count({ where: { archivedAt: null } }),
    canManageUsers ? tenantDb.user.count({ where: { isActive: true } }) : Promise.resolve(null),
  ]);

  return (
    <main className="w-full max-w-3xl rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-primary">Atölye Asistanı</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Hoş geldiniz, {session.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Oturumunuz ve işletme erişiminiz sunucuda doğrulandı.
          </p>
        </div>
        <LogoutButton />
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface-muted p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
            İşletme
          </dt>
          <dd className="mt-1 text-base font-semibold text-foreground">
            {session.organization.name}
          </dd>
          {session.organization.sector ? (
            <dd className="mt-0.5 text-sm text-foreground-muted">{session.organization.sector}</dd>
          ) : null}
          <dd className="mt-2 text-xs text-foreground-muted">
            Kayıtlı makine sayısı: <strong className="text-foreground">{machineCount}</strong>
          </dd>
        </div>

        <div className="rounded-lg border border-border bg-surface-muted p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
            Rol ve Hesap
          </dt>
          <dd className="mt-1.5">
            <RoleBadge role={session.user.role} />
          </dd>
          <dd className="mt-2 text-sm text-foreground-muted">{session.user.email}</dd>
          <dd className="mt-1 text-xs leading-5 text-foreground-muted">
            {USER_ROLE_DESCRIPTIONS[session.user.role]}
          </dd>
        </div>
      </dl>

      {canManageUsers ? (
        <section
          aria-labelledby="admin-actions-heading"
          className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="admin-actions-heading" className="text-base font-semibold text-foreground">
                Yönetici İşlemleri
              </h2>
              <p className="mt-1 text-sm text-foreground-muted">
                İşletmenizde şu anda{" "}
                <strong className="text-foreground">{activeUserCount} aktif kullanıcı</strong>{" "}
                bulunuyor. Yeni çalışan davet edebilir, rolleri güncelleyebilirsiniz.
              </p>
            </div>
            <Link
              href="/panel/kullanicilar"
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Kullanıcı Yönetimi
            </Link>
          </div>
        </section>
      ) : null}
    </main>
  );
}

export default function PanelPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-3xl rounded-xl border border-border bg-surface p-6 sm:p-8">
            <p className="text-sm text-foreground-muted">Oturum doğrulanıyor...</p>
          </div>
        }
      >
        <ProtectedPanelContent />
      </Suspense>
    </div>
  );
}
