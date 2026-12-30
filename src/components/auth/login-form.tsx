"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { KeyRound, ShieldCheck, UserPlus, UserRound, Wrench } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { type AuthActionState, loginAction } from "@/server/actions/auth";

const initialState: AuthActionState = { status: "idle" };

type RolePortalKey = "OPERATOR" | "TECHNICIAN" | "ADMIN";

const ROLE_PORTAL_META: Record<
  RolePortalKey,
  {
    label: string;
    placeholder: string;
    hint: string;
    submitLabel: string;
    signupPrompt: string;
    primarySignupLabel: string;
    primarySignupHref: string;
    secondarySignupLabel?: string;
    secondarySignupHref?: string;
  }
> = {
  OPERATOR: {
    label: "Operatör",
    placeholder: "operator@isletme.com",
    hint: "Makine QR kodunu okutarak veya panelden hızlı arıza bildirimi oluşturun ve durumunu takip edin.",
    submitLabel: "Giriş Yap",
    signupPrompt: "Yöneticinizden davet bağlantınız mı var?",
    primarySignupLabel: "Davetle Katıl",
    primarySignupHref: "/kayit?rol=teknisyen&mod=davet",
  },
  TECHNICIAN: {
    label: "Teknisyen",
    placeholder: "teknisyen@isletme.com",
    hint: "Giriş yaptığınızda doğrudan Teknisyen İş Kuyruğu açılır: operatörlerin yeni arızalarını ve size atanan işleri anında görüp çözün.",
    submitLabel: "Giriş Yap",
    signupPrompt: "Henüz teknisyen hesabınız yok mu?",
    primarySignupLabel: "Teknisyen Hesabı Oluştur",
    primarySignupHref: "/kayit?rol=teknisyen",
    secondarySignupLabel: "Davetle Katıl",
    secondarySignupHref: "/kayit?rol=teknisyen&mod=davet",
  },
  ADMIN: {
    label: "Yönetici",
    placeholder: "yonetici@isletme.com",
    hint: "Arızaları teknisyenlere atayın, makine envanteri/QR etiketleri, ekip rolleri ve maliyet raporlarını yönetin.",
    submitLabel: "Giriş Yap",
    signupPrompt: "Atölyeniz için yeni kayıt mı açacaksınız?",
    primarySignupLabel: "İşletme Hesabı Oluştur",
    primarySignupHref: "/kayit",
  },
};

type LoginFormProps = {
  nextPath?: string;
  resetSuccess?: boolean;
};

export function LoginForm({ nextPath, resetSuccess }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [selectedPortal, setSelectedPortal] = useState<RolePortalKey>("TECHNICIAN");
  const activeMeta = ROLE_PORTAL_META[selectedPortal];

  return (
    <form action={formAction} noValidate className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {/* Rol Giriş Bilgilendirme Sekmeleri (Yetki her zaman sunucudaki hesaptan belirlenir) */}
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
          Rol Bazlı Giriş
        </p>
        <div
          role="tablist"
          aria-label="Giriş rolü bilgilendirme sekmeleri"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-surface-muted/70 p-1"
        >
          {(
            [
              { key: "OPERATOR", Icon: UserRound },
              { key: "TECHNICIAN", Icon: Wrench },
              { key: "ADMIN", Icon: ShieldCheck },
            ] as const
          ).map(({ key, Icon }) => {
            const isSelected = selectedPortal === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedPortal(key)}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-foreground-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span>{ROLE_PORTAL_META[key].label}</span>
              </button>
            );
          })}
        </div>
        <div className="space-y-2 rounded-lg border border-border bg-surface-muted/50 px-3 py-2.5 text-xs leading-5 text-foreground-muted">
          <p>{activeMeta.hint}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-2">
            <span className="font-medium text-foreground">{activeMeta.signupPrompt}</span>
            <Link
              href={activeMeta.primarySignupHref}
              className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
            >
              <UserPlus aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{activeMeta.primarySignupLabel}</span>
            </Link>
            {activeMeta.secondarySignupHref && activeMeta.secondarySignupLabel ? (
              <Link
                href={activeMeta.secondarySignupHref}
                className="inline-flex min-h-11 items-center gap-1 font-semibold text-foreground hover:text-primary hover:underline"
              >
                <KeyRound aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{activeMeta.secondarySignupLabel}</span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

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
          placeholder={activeMeta.placeholder}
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
        {pending ? "Giriş yapılıyor..." : activeMeta.submitLabel}
      </button>
    </form>
  );
}
