"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { type AuthActionState, resetPasswordAction } from "@/server/actions/auth";

const initialState: AuthActionState = { status: "idle" };

type ResetPasswordFormProps = {
  token?: string;
  tokenInvalid?: boolean;
};

export function ResetPasswordForm({ token, tokenInvalid }: ResetPasswordFormProps) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);

  if (tokenInvalid || !token) {
    return (
      <div className="space-y-4">
        <FormAlert
          variant="error"
          message="Parola sıfırlama bağlantısı geçersiz veya süresi dolmuş. Yeni bir sıfırlama bağlantısı isteyebilirsiniz."
        />
        <Link
          href="/sifremi-unuttum"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Yeni Bağlantı İste
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && state.message ? (
        <FormAlert variant="error" message={state.message} />
      ) : null}

      <PasswordField
        id="reset-password"
        name="password"
        label="Yeni parola"
        autoComplete="new-password"
        placeholder="En az 8 karakter"
        hint="En az 8 karakter, en az bir harf ve bir rakam içermelidir."
        error={state.fieldErrors?.password?.[0]}
      />

      <PasswordField
        id="reset-confirm-password"
        name="confirmPassword"
        label="Yeni parola tekrarı"
        autoComplete="new-password"
        placeholder="Yeni parolanızı tekrar girin"
        error={state.fieldErrors?.confirmPassword?.[0]}
      />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Güncelleniyor..." : "Parolayı Güncelle"}
      </button>
    </form>
  );
}
