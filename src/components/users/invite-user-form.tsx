"use client";

import { useActionState, useState } from "react";
import { UserRole } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";
import { USER_ROLE_DESCRIPTIONS, USER_ROLE_LIST } from "@/lib/roles";
import { createInvitationAction, type InviteActionState } from "@/server/actions/users";

const initialState: InviteActionState = {
  status: "idle",
};

export function InviteUserForm() {
  const [state, formAction, isPending] = useActionState(createInvitationAction, initialState);
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.OPERATOR);
  const [copied, setCopied] = useState(false);

  const emailError = state.fieldErrors?.email?.[0];
  const roleError = state.fieldErrors?.role?.[0];

  async function handleCopyInviteUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="invite-user-heading"
      className="rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4">
        <h2 id="invite-user-heading" className="text-lg font-semibold text-foreground">
          Çalışan Davet Et
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Yeni bir çalışan için tek kullanımlık davet bağlantısı oluşturun. Bağlantı 7 gün boyunca
          geçerlidir.
        </p>
      </div>

      {state.status === "error" && state.message ? (
        <div className="mb-4">
          <FormAlert variant="error" message={state.message} />
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <div className="mb-5 space-y-3 rounded-lg border border-status-success/40 bg-status-success/10 p-4">
          <p role="status" aria-live="polite" className="text-sm font-medium text-status-success">
            {state.message}
          </p>
          {state.inviteUrl ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                aria-label="Oluşturulan davet bağlantısı"
                value={state.inviteUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-11 flex-1 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs text-foreground sm:text-sm"
              />
              <button
                type="button"
                onClick={() => handleCopyInviteUrl(state.inviteUrl!)}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                {copied ? "Kopyalandı" : "Bağlantıyı Kopyala"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <form key={state.inviteUrl ?? "invite-form"} action={formAction} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="space-y-1.5 md:col-span-6">
            <label htmlFor="invite-email-input" className="block text-sm font-medium text-foreground">
              Çalışan E-posta Adresi
            </label>
            <input
              id="invite-email-input"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="off"
              required
              defaultValue={state.status === "error" ? (state.values?.email ?? "") : ""}
              placeholder="ornek@isletme.com"
              aria-invalid={emailError ? "true" : "false"}
              aria-describedby={emailError ? "invite-email-error" : undefined}
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {emailError ? (
              <p id="invite-email-error" role="alert" className="text-sm font-medium text-status-danger">
                {emailError}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <label htmlFor="invite-role-select" className="block text-sm font-medium text-foreground">
              Atanacak Rol
            </label>
            <select
              id="invite-role-select"
              name="role"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value as UserRole)}
              aria-invalid={roleError ? "true" : "false"}
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground focus:border-primary"
            >
              {USER_ROLE_LIST.map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
            {roleError ? (
              <p role="alert" className="text-sm font-medium text-status-danger">
                {roleError}
              </p>
            ) : null}
          </div>

          <div className="flex items-end md:col-span-3">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Oluşturuluyor..." : "Davet Oluştur"}
            </button>
          </div>
        </div>

        <p className="text-xs leading-5 text-foreground-muted">
          <span className="font-semibold text-foreground">{USER_ROLE_LABELS[selectedRole]}:</span>{" "}
          {USER_ROLE_DESCRIPTIONS[selectedRole]}
        </p>
      </form>
    </section>
  );
}
