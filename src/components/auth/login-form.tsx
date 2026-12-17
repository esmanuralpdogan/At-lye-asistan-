"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { type AuthActionState, loginAction } from "@/server/actions/auth";

const initialState: AuthActionState = { status: "idle" };

type LoginFormProps = {
  nextPath?: string;
  resetSuccess?: boolean;
};

export function LoginForm({ nextPath, resetSuccess }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {resetSuccess && state.status === "idle" ? (
        <FormAlert
          variant="success"
          message="Parolanız başarıyla güncellendi. Yeni parolanızla giriş yapabilirsiniz."
        />
      ) : null}

      {state.status === "error" && state.message ? (
        <FormAlert variant="error" message={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="login-email" className="block text-sm font-medium text-foreground">
          E-posta adresi
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          placeholder="ornek@isletme.com"
          aria-invalid={state.fieldErrors?.email ? "true" : "false"}
          aria-describedby={state.fieldErrors?.email ? "login-email-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.email?.[0] ? (
          <p id="login-email-error" role="alert" className="text-sm font-medium text-status-danger">
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <PasswordField
        id="login-password"
        name="password"
        label="Parola"
        autoComplete="current-password"
        placeholder="Parolanızı girin"
        error={state.fieldErrors?.password?.[0]}
      />

      <div className="flex justify-end">
        <Link
          href="/sifremi-unuttum"
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Şifremi unuttum
        </Link>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>
    </form>
  );
}
