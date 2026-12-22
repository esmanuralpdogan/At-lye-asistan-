"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import type { AuthActionState } from "@/server/actions/auth";
import { acceptInvitationAction } from "@/server/actions/invitations";

type AcceptInvitationFormProps = {
  token: string;
  email: string;
};

const initialState: AuthActionState = {
  status: "idle",
};

export function AcceptInvitationForm({ token, email }: AcceptInvitationFormProps) {
  const [state, formAction, isPending] = useActionState(acceptInvitationAction, initialState);

  const fullNameError = state.fieldErrors?.fullName?.[0];
  const phoneError = state.fieldErrors?.phone?.[0];
  const passwordError = state.fieldErrors?.password?.[0];
  const confirmPasswordError = state.fieldErrors?.confirmPassword?.[0];

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && state.message ? (
        <FormAlert variant="error" message={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="invite-email" className="block text-sm font-medium text-foreground">
          Davet Edilen E-posta
        </label>
        <input
          id="invite-email"
          type="email"
          value={email}
          readOnly
          aria-readonly="true"
          className="min-h-12 w-full rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-base text-foreground-muted"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="invite-full-name" className="block text-sm font-medium text-foreground">
          Ad Soyad
        </label>
        <input
          id="invite-full-name"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          defaultValue={state.values?.fullName ?? ""}
          placeholder="Örn. Hasan Çelik"
          aria-invalid={fullNameError ? "true" : "false"}
          aria-describedby={fullNameError ? "invite-full-name-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {fullNameError ? (
          <p id="invite-full-name-error" role="alert" className="text-sm font-medium text-status-danger">
            {fullNameError}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="invite-phone" className="block text-sm font-medium text-foreground">
          Telefon <span className="font-normal text-foreground-muted">(isteğe bağlı)</span>
        </label>
        <input
          id="invite-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={state.values?.phone ?? ""}
          placeholder="Örn. 0532 000 00 00"
          aria-invalid={phoneError ? "true" : "false"}
          aria-describedby={phoneError ? "invite-phone-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {phoneError ? (
          <p id="invite-phone-error" role="alert" className="text-sm font-medium text-status-danger">
            {phoneError}
          </p>
        ) : null}
      </div>

      <PasswordField
        id="invite-password"
        name="password"
        label="Parola"
        autoComplete="new-password"
        placeholder="En az 8 karakter"
        hint="En az 8 karakter, bir harf ve bir rakam içermelidir."
        error={passwordError}
      />

      <PasswordField
        id="invite-confirm-password"
        name="confirmPassword"
        label="Parola Tekrarı"
        autoComplete="new-password"
        placeholder="Parolanızı tekrar girin"
        error={confirmPasswordError}
      />

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Hesabınız oluşturuluyor..." : "Daveti Kabul Et ve Katıl"}
      </button>
    </form>
  );
}
