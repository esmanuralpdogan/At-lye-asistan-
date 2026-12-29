"use client";

import { useState, useTransition } from "react";
import type { UserRole } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { RoleBadge } from "@/components/ui/role-badge";
import { revokeInvitationAction, type UserMutationResult } from "@/server/actions/users";

export type PendingInvitationItem = {
  id: string;
  email: string;
  role: UserRole;
  invitedByName: string;
  expiresAt: string;
  createdAt: string;
};

type PendingInvitationsListProps = {
  invitations: PendingInvitationItem[];
};

function formatDateTr(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function RevokeInviteButton({
  invitationId,
  email,
  onResult,
}: {
  invitationId: string;
  email: string;
  onResult: (result: UserMutationResult) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRevoke() {
    startTransition(async () => {
      try {
        const result = await revokeInvitationAction(invitationId);
        setConfirming(false);
        onResult(result);
      } catch {
        setConfirming(false);
        onResult({
          status: "error",
          message: "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.",
        });
      }
    });
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={handleRevoke}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-status-danger bg-status-danger/10 px-3.5 py-2 text-sm font-semibold text-status-danger hover:bg-status-danger/20 disabled:opacity-60"
        >
          {isPending ? "İptal ediliyor..." : "İptali Onayla"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setConfirming(false)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
        >
          Vazgeç
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`${email} davetini iptal et`}
      onClick={() => setConfirming(true)}
      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-status-danger/40 bg-surface px-3.5 py-2 text-sm font-semibold text-status-danger transition-colors hover:bg-status-danger/10"
    >
      İptal Et
    </button>
  );
}

export function PendingInvitationsList({ invitations }: PendingInvitationsListProps) {
  const [feedback, setFeedback] = useState<UserMutationResult | null>(null);

  return (
    <section
      aria-labelledby="pending-invitations-heading"
      className="rounded-xl border border-border bg-surface shadow-sm"
    >
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <h2 id="pending-invitations-heading" className="text-lg font-semibold text-foreground">
          Bekleyen Davetler
        </h2>
        <p className="mt-0.5 text-sm text-foreground-muted">
          Henüz kabul edilmemiş ve süresi dolmamış davet bağlantıları.
        </p>
      </div>

      {feedback ? (
        <div className="border-b border-border px-5 py-3 sm:px-6">
          <FormAlert variant={feedback.status} message={feedback.message} />
        </div>
      ) : null}

      {invitations.length === 0 ? (
        <div className="px-5 py-8 text-center sm:px-6">
          <p className="text-sm text-foreground-muted">Şu anda bekleyen bir davet bulunmuyor.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {invitations.map((invite) => (
            <li
              key={invite.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all text-base font-semibold text-foreground">{invite.email}</span>
                  <RoleBadge role={invite.role} />
                </div>
                <p className="text-xs text-foreground-muted">
                  Davet eden: {invite.invitedByName} • Son geçerlilik:{" "}
                  {formatDateTr(invite.expiresAt)}
                </p>
              </div>

              <RevokeInviteButton
                invitationId={invite.id}
                email={invite.email}
                onResult={setFeedback}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
