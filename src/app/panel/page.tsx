import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";
import { db } from "@/server/db";
import { requireServerSession } from "@/server/session";

export const metadata: Metadata = {
  title: "Panel",
  description: "Atölye Asistanı korumalı çalışma alanı.",
};

async function ProtectedPanelContent() {
  const session = await requireServerSession("/panel");

  const organization = await db.organization.findUnique({
    where: { id: session.user.organizationId },
    select: {
      name: true,
      sector: true,
    },
  });

  const roleLabel = USER_ROLE_LABELS[session.user.role] ?? session.user.role;

  return (
    <main className="w-full max-w-2xl rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-primary">Atölye Asistanı</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Hoş geldiniz, {session.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Oturumunuz sunucuda güvenli şekilde doğrulandı.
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
            {organization?.name ?? "Belirtilmemiş"}
          </dd>
          {organization?.sector ? (
            <dd className="mt-0.5 text-sm text-foreground-muted">{organization.sector}</dd>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface-muted p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
            Rol ve Hesap
          </dt>
          <dd className="mt-1 text-base font-semibold text-foreground">{roleLabel}</dd>
          <dd className="mt-0.5 text-sm text-foreground-muted">{session.user.email}</dd>
        </div>
      </dl>
    </main>
  );
}

export default function PanelPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-8">
            <p className="text-sm text-foreground-muted">Oturum doğrulanıyor...</p>
          </div>
        }
      >
        <ProtectedPanelContent />
      </Suspense>
    </div>
  );
}
