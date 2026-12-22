import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserRole } from "@/generated/prisma/enums";
import { InviteUserForm } from "@/components/users/invite-user-form";
import {
  PendingInvitationsList,
  type PendingInvitationItem,
} from "@/components/users/pending-invitations-list";
import {
  UserManagementList,
  type ManagedUserItem,
} from "@/components/users/user-management-list";
import { requireRoleWithTenantDb } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Kullanıcı Yönetimi",
  description: "İşletme çalışanlarını davet edin, rollerini yönetin ve hesap durumlarını düzenleyin.",
};

const PAGE_SIZE = 20;

type UsersPageProps = {
  searchParams: Promise<{ sayfa?: string }>;
};

function parsePageNumber(rawPage: string | undefined): number {
  if (!rawPage) {
    return 1;
  }
  const parsed = Number.parseInt(rawPage, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return parsed;
}

async function UsersManagementContent({ searchParams }: UsersPageProps) {
  const { session, tenantDb } = await requireRoleWithTenantDb(UserRole.ADMIN, {
    nextPath: "/panel/kullanicilar",
  });

  const resolvedSearchParams = await searchParams;
  const requestedPage = parsePageNumber(resolvedSearchParams.sayfa);
  const now = new Date();

  const [totalUsersCount, activeUsersCount, pendingInvitations] = await Promise.all([
    tenantDb.user.count(),
    tenantDb.user.count({ where: { isActive: true } }),
    tenantDb.invitation.findMany({
      where: {
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        email: true,
        role: true,
        expiresAt: true,
        createdAt: true,
        invitedBy: {
          select: {
            fullName: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalUsersCount / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);

  const users = await tenantDb.user.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  const serializedUsers: ManagedUserItem[] = users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  }));

  const serializedInvitations: PendingInvitationItem[] = pendingInvitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
    invitedByName: inv.invitedBy.fullName,
    expiresAt: inv.expiresAt.toISOString(),
    createdAt: inv.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <Link
            href="/panel"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            <span>Panele Dön</span>
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Kullanıcı Yönetimi
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            {session.organization.name} — çalışan davetleri, roller ve hesap erişimleri.
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-3 sm:min-w-72">
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-center">
            <dt className="text-xs font-medium text-foreground-muted">Toplam</dt>
            <dd className="mt-0.5 text-lg font-semibold text-foreground">{totalUsersCount}</dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-center">
            <dt className="text-xs font-medium text-foreground-muted">Aktif</dt>
            <dd className="mt-0.5 text-lg font-semibold text-status-success">{activeUsersCount}</dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-center">
            <dt className="text-xs font-medium text-foreground-muted">Davet</dt>
            <dd className="mt-0.5 text-lg font-semibold text-primary">
              {serializedInvitations.length}
            </dd>
          </div>
        </dl>
      </header>

      <InviteUserForm />

      <UserManagementList users={serializedUsers} currentUserId={session.user.id} />

      {totalPages > 1 ? (
        <nav
          aria-label="Kullanıcı listesi sayfalama"
          className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 shadow-sm"
        >
          <p className="text-sm text-foreground-muted">
            Sayfa {currentPage} / {totalPages}
          </p>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/panel/kullanicilar?sayfa=${currentPage - 1}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface-muted"
              >
                Önceki
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={`/panel/kullanicilar?sayfa=${currentPage + 1}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface-muted"
              >
                Sonraki
              </Link>
            ) : null}
          </div>
        </nav>
      ) : null}

      <PendingInvitationsList invitations={serializedInvitations} />
    </main>
  );
}

export default function UsersManagementPage(props: UsersPageProps) {
  return (
    <div className="flex flex-1 flex-col bg-surface-muted px-4 py-6 sm:px-6 sm:py-10">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-5xl rounded-xl border border-border bg-surface p-6 shadow-sm">
            <p className="text-sm text-foreground-muted">Kullanıcı bilgileri yükleniyor...</p>
          </div>
        }
      >
        <UsersManagementContent {...props} />
      </Suspense>
    </div>
  );
}
