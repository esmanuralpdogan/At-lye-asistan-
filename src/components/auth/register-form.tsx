"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { type AuthActionState, registerAction } from "@/server/actions/auth";

const initialState: AuthActionState = { status: "idle" };

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.status === "error" && state.message ? (
        <FormAlert variant="error" message={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="register-org-name" className="block text-sm font-medium text-foreground">
          İşletme adı
        </label>
        <input
          id="register-org-name"
          name="organizationName"
          type="text"
          autoComplete="organization"
          required
          defaultValue={state.values?.organizationName ?? ""}
          placeholder="Örn. Bartın Metal İşleme Atölyesi"
          aria-invalid={state.fieldErrors?.organizationName ? "true" : "false"}
          aria-describedby={
            state.fieldErrors?.organizationName ? "register-org-name-error" : undefined
          }
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.organizationName?.[0] ? (
          <p
            id="register-org-name-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {state.fieldErrors.organizationName[0]}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-sector" className="block text-sm font-medium text-foreground">
          Sektör <span className="font-normal text-foreground-muted">(isteğe bağlı)</span>
        </label>
        <input
          id="register-sector"
          name="sector"
          type="text"
          defaultValue={state.values?.sector ?? ""}
          placeholder="Örn. Metal işleme, plastik, ahşap"
          aria-invalid={state.fieldErrors?.sector ? "true" : "false"}
          aria-describedby={state.fieldErrors?.sector ? "register-sector-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.sector?.[0] ? (
          <p
            id="register-sector-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {state.fieldErrors.sector[0]}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-full-name" className="block text-sm font-medium text-foreground">
          Yönetici ad soyad
        </label>
        <input
          id="register-full-name"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          defaultValue={state.values?.fullName ?? ""}
          placeholder="Örn. Ahmet Yılmaz"
          aria-invalid={state.fieldErrors?.fullName ? "true" : "false"}
          aria-describedby={state.fieldErrors?.fullName ? "register-full-name-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.fullName?.[0] ? (
          <p
            id="register-full-name-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {state.fieldErrors.fullName[0]}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-email" className="block text-sm font-medium text-foreground">
          E-posta adresi
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          placeholder="ornek@isletme.com"
          aria-invalid={state.fieldErrors?.email ? "true" : "false"}
          aria-describedby={state.fieldErrors?.email ? "register-email-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.email?.[0] ? (
          <p
            id="register-email-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <PasswordField
        id="register-password"
        name="password"
        label="Parola"
        autoComplete="new-password"
        placeholder="En az 8 karakter"
        hint="En az 8 karakter, en az bir harf ve bir rakam içermelidir."
        error={state.fieldErrors?.password?.[0]}
      />

      <PasswordField
        id="register-confirm-password"
        name="confirmPassword"
        label="Parola tekrarı"
        autoComplete="new-password"
        placeholder="Parolanızı tekrar girin"
        error={state.fieldErrors?.confirmPassword?.[0]}
      />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Hesap oluşturuluyor..." : "İşletme Hesabı Oluştur"}
      </button>
    </form>
  );
}
