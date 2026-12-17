"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { type AuthActionState, forgotPasswordAction } from "@/server/actions/auth";

const initialState: AuthActionState = { status: "idle" };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialState);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.status === "error" && state.message ? (
        <FormAlert variant="error" message={state.message} />
      ) : null}

      {state.status === "success" && state.message ? (
        <FormAlert variant="success" message={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="forgot-email" className="block text-sm font-medium text-foreground">
          E-posta adresi
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          placeholder="ornek@isletme.com"
          aria-invalid={state.fieldErrors?.email ? "true" : "false"}
          aria-describedby={state.fieldErrors?.email ? "forgot-email-error" : undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        {state.fieldErrors?.email?.[0] ? (
          <p
            id="forgot-email-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Gönderiliyor..." : "Sıfırlama Bağlantısı Gönder"}
      </button>
    </form>
  );
}
