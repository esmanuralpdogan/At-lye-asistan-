"use client";

import { useActionState, useState } from "react";
import { KeyRound, ShieldCheck, Wrench } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import type { RegisterTab, TechnicianRegisterMode } from "@/lib/validation/auth";
import { type AuthActionState, registerAction } from "@/server/actions/auth";
import { acceptInvitationAction } from "@/server/actions/invitations";

const initialState: AuthActionState = { status: "idle" };

type RegisterFormProps = {
  initialTab?: RegisterTab;
  initialTechMode?: TechnicianRegisterMode;
};

export function RegisterForm({
  initialTab = "ADMIN",
  initialTechMode = "NEW_ACCOUNT",
}: RegisterFormProps) {
  const [activeTab, setActiveTab] = useState<RegisterTab>(initialTab);
  const [techMode, setTechMode] = useState<TechnicianRegisterMode>(initialTechMode);
  const [registerState, registerFormAction, registerPending] = useActionState(
    registerAction,
    initialState
  );
  const [inviteState, inviteFormAction, invitePending] = useActionState(
    acceptInvitationAction,
    initialState
  );

  const isTechnicianTab = activeTab === "TECHNICIAN";
  const isInviteJoin = isTechnicianTab && techMode === "INVITE_JOIN";

  return (
    <div className="space-y-4">
      {/* Hesap Türü Sekmeleri */}
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
          Hesap Türü
        </p>
        <div
          role="tablist"
          aria-label="Hesap oluşturma türü"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface-muted/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isTechnicianTab}
            onClick={() => setActiveTab("ADMIN")}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              !isTechnicianTab
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-foreground-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
            <span>İşletme / Yönetici</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isTechnicianTab}
            onClick={() => setActiveTab("TECHNICIAN")}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              isTechnicianTab
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-foreground-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            <Wrench aria-hidden="true" className="size-4 shrink-0" />
            <span>Teknisyen Hesabı</span>
          </button>
        </div>
      </div>

      {/* Teknisyen Alt Modu: Yeni Hesap mı, Mevcut Atölyeye Davetle Katılım mı? */}
      {isTechnicianTab ? (
        <div className="space-y-2 rounded-xl border border-border bg-surface-muted/45 p-3">
          <div
            role="tablist"
            aria-label="Teknisyen kayıt yöntemi"
            className="grid grid-cols-2 gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={techMode === "NEW_ACCOUNT"}
              onClick={() => setTechMode("NEW_ACCOUNT")}
              className={`min-h-11 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                techMode === "NEW_ACCOUNT"
                  ? "border-primary bg-surface text-primary shadow-2xs"
                  : "border-transparent text-foreground-muted hover:text-foreground"
              }`}
            >
              Yeni Teknisyen Hesabı
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={techMode === "INVITE_JOIN"}
              onClick={() => setTechMode("INVITE_JOIN")}
              className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                techMode === "INVITE_JOIN"
                  ? "border-primary bg-surface text-primary shadow-2xs"
                  : "border-transparent text-foreground-muted hover:text-foreground"
              }`}
            >
              <KeyRound aria-hidden="true" className="size-3.5 shrink-0" />
              <span>Davetle Katıl</span>
            </button>
          </div>
          <p className="text-xs leading-5 text-foreground-muted">
            {isInviteJoin
              ? "İşletme yöneticinizin paylaştığı tek kullanımlık davet bağlantısını veya kodunu girerek mevcut atölyeye doğrudan katılın."
              : "Kendi bakım/atölye alanınız için teknisyen hesabı oluşturun; kayıt sonrası doğrudan Teknisyen İş Kuyruğu açılır."}
          </p>
        </div>
      ) : null}

      {isInviteJoin ? (
        <form action={inviteFormAction} noValidate className="space-y-4">
          {inviteState.status === "error" && inviteState.message ? (
            <FormAlert variant="error" message={inviteState.message} />
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="tech-invite-token" className="block text-sm font-medium text-foreground">
              Davet bağlantısı veya kodu
            </label>
            <input
              id="tech-invite-token"
              name="token"
              type="text"
              autoComplete="off"
              required
              defaultValue={inviteState.values?.token ?? ""}
              placeholder="Yöneticinizin paylaştığı /davet/... bağlantısını yapıştırın"
              aria-invalid={inviteState.fieldErrors?.token ? "true" : "false"}
              aria-describedby={
                inviteState.fieldErrors?.token ? "tech-invite-token-error" : undefined
              }
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {inviteState.fieldErrors?.token?.[0] ? (
              <p
                id="tech-invite-token-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {inviteState.fieldErrors.token[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="tech-invite-full-name"
              className="block text-sm font-medium text-foreground"
            >
              Teknisyen ad soyad
            </label>
            <input
              id="tech-invite-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              defaultValue={inviteState.values?.fullName ?? ""}
              placeholder="Örn. Mustafa Kaya"
              aria-invalid={inviteState.fieldErrors?.fullName ? "true" : "false"}
              aria-describedby={
                inviteState.fieldErrors?.fullName ? "tech-invite-full-name-error" : undefined
              }
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {inviteState.fieldErrors?.fullName?.[0] ? (
              <p
                id="tech-invite-full-name-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {inviteState.fieldErrors.fullName[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tech-invite-phone" className="block text-sm font-medium text-foreground">
              Telefon <span className="font-normal text-foreground-muted">(isteğe bağlı)</span>
            </label>
            <input
              id="tech-invite-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={inviteState.values?.phone ?? ""}
              placeholder="Örn. 0532 000 00 00"
              aria-invalid={inviteState.fieldErrors?.phone ? "true" : "false"}
              aria-describedby={
                inviteState.fieldErrors?.phone ? "tech-invite-phone-error" : undefined
              }
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {inviteState.fieldErrors?.phone?.[0] ? (
              <p
                id="tech-invite-phone-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {inviteState.fieldErrors.phone[0]}
              </p>
            ) : null}
          </div>

          <PasswordField
            id="tech-invite-password"
            name="password"
            label="Parola"
            autoComplete="new-password"
            placeholder="En az 8 karakter"
            hint="En az 8 karakter, en az bir harf ve bir rakam içermelidir."
            error={inviteState.fieldErrors?.password?.[0]}
          />

          <PasswordField
            id="tech-invite-confirm-password"
            name="confirmPassword"
            label="Parola tekrarı"
            autoComplete="new-password"
            placeholder="Parolanızı tekrar girin"
            error={inviteState.fieldErrors?.confirmPassword?.[0]}
          />

          <button
            type="submit"
            disabled={invitePending}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {invitePending ? "Hesap oluşturuluyor..." : "Davetle Teknisyen Hesabı Oluştur"}
          </button>
        </form>
      ) : (
        <form action={registerFormAction} noValidate className="space-y-4">
          <input type="hidden" name="accountType" value={activeTab} />

          {registerState.status === "error" && registerState.message ? (
            <FormAlert variant="error" message={registerState.message} />
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="register-org-name" className="block text-sm font-medium text-foreground">
              {isTechnicianTab ? "Atölye / servis adı" : "İşletme adı"}
            </label>
            <input
              id="register-org-name"
              name="organizationName"
              type="text"
              autoComplete="organization"
              required
              defaultValue={registerState.values?.organizationName ?? ""}
              placeholder={
                isTechnicianTab
                  ? "Örn. Kaya Bakım & Teknik Servis"
                  : "Örn. Bartın Metal İşleme Atölyesi"
              }
              aria-invalid={registerState.fieldErrors?.organizationName ? "true" : "false"}
              aria-describedby={
                registerState.fieldErrors?.organizationName ? "register-org-name-error" : undefined
              }
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {registerState.fieldErrors?.organizationName?.[0] ? (
              <p
                id="register-org-name-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {registerState.fieldErrors.organizationName[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-sector" className="block text-sm font-medium text-foreground">
              {isTechnicianTab ? "Uzmanlık alanı" : "Sektör"}{" "}
              <span className="font-normal text-foreground-muted">(isteğe bağlı)</span>
            </label>
            <input
              id="register-sector"
              name="sector"
              type="text"
              defaultValue={registerState.values?.sector ?? ""}
              placeholder={
                isTechnicianTab
                  ? "Örn. CNC, hidrolik, elektrik bakım"
                  : "Örn. Metal işleme, plastik, ahşap"
              }
              aria-invalid={registerState.fieldErrors?.sector ? "true" : "false"}
              aria-describedby={registerState.fieldErrors?.sector ? "register-sector-error" : undefined}
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {registerState.fieldErrors?.sector?.[0] ? (
              <p
                id="register-sector-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {registerState.fieldErrors.sector[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-full-name" className="block text-sm font-medium text-foreground">
              {isTechnicianTab ? "Teknisyen ad soyad" : "Yönetici ad soyad"}
            </label>
            <input
              id="register-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              defaultValue={registerState.values?.fullName ?? ""}
              placeholder={isTechnicianTab ? "Örn. Mustafa Kaya" : "Örn. Ahmet Yılmaz"}
              aria-invalid={registerState.fieldErrors?.fullName ? "true" : "false"}
              aria-describedby={
                registerState.fieldErrors?.fullName ? "register-full-name-error" : undefined
              }
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {registerState.fieldErrors?.fullName?.[0] ? (
              <p
                id="register-full-name-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {registerState.fieldErrors.fullName[0]}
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
              defaultValue={registerState.values?.email ?? ""}
              placeholder={isTechnicianTab ? "teknisyen@isletme.com" : "ornek@isletme.com"}
              aria-invalid={registerState.fieldErrors?.email ? "true" : "false"}
              aria-describedby={registerState.fieldErrors?.email ? "register-email-error" : undefined}
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
            />
            {registerState.fieldErrors?.email?.[0] ? (
              <p
                id="register-email-error"
                role="alert"
                className="text-sm font-medium text-status-danger"
              >
                {registerState.fieldErrors.email[0]}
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
            error={registerState.fieldErrors?.password?.[0]}
          />

          <PasswordField
            id="register-confirm-password"
            name="confirmPassword"
            label="Parola tekrarı"
            autoComplete="new-password"
            placeholder="Parolanızı tekrar girin"
            error={registerState.fieldErrors?.confirmPassword?.[0]}
          />

          <button
            type="submit"
            disabled={registerPending}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {registerPending
              ? "Hesap oluşturuluyor..."
              : isTechnicianTab
                ? "Teknisyen Hesabı Oluştur"
                : "İşletme Hesabı Oluştur"}
          </button>
        </form>
      )}
    </div>
  );
}
