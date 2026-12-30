import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KeyRound, ShieldCheck, Wrench } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { LoginForm } from "@/components/auth/login-form";
import { sanitizeRedirectPath } from "@/lib/validation/auth";
import { getServerSession } from "@/server/session";

export const metadata: Metadata = {
  title: "Giriş Yap",
  description: "Atölye Asistanı hesabınıza güvenli şekilde giriş yapın.",
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; reset?: string }>;
};

async function LoginContent({ searchParams }: LoginPageProps) {
  const session = await getServerSession();
  const params = await searchParams;
  const hasExplicitNext = Boolean(params.next?.trim());
  const safeNext = sanitizeRedirectPath(params.next);

  if (session) {
    const defaultTarget =
      session.user.role === UserRole.TECHNICIAN ? "/panel/islerim" : "/panel";
    redirect(hasExplicitNext ? safeNext : defaultTarget);
  }

  const isFromMachineQr = safeNext.startsWith("/m/");

  return (
    <div className="space-y-4">
      {isFromMachineQr ? (
        <FormAlert
          variant="info"
          message="Giriş yaptıktan sonra okuttuğunuz makine sayfasına otomatik olarak yönlendirileceksiniz."
        />
      ) : null}
      <LoginForm
        nextPath={params.next ? safeNext : undefined}
        resetSuccess={params.reset === "success"}
      />
    </div>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthShell
      title="Hesabınıza giriş yapın"
      description="Makine arızalarını ve bakım süreçlerini takip etmek için e-posta adresiniz ve parolanızla devam edin."
      footer={
        <div className="space-y-3 text-left">
          <p className="text-center text-xs font-semibold tracking-wide text-foreground-muted uppercase">
            Hesabınız yok mu? Yeni hesap oluşturun
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link
              href="/kayit?rol=teknisyen"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/40 bg-primary/8 px-3 py-2.5 text-sm font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/15"
            >
              <Wrench aria-hidden="true" className="size-4 shrink-0" />
              <span>Teknisyen Hesabı</span>
            </Link>
            <Link
              href="/kayit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface-muted/60 px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-surface"
            >
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
              <span>İşletme Hesabı</span>
            </Link>
          </div>
          <div className="text-center">
            <Link
              href="/kayit?rol=teknisyen&mod=davet"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary hover:underline"
            >
              <KeyRound aria-hidden="true" className="size-4 shrink-0" />
              <span>Davet bağlantısı veya koduyla katıl</span>
            </Link>
          </div>
        </div>
      }
    >
      <Suspense fallback={<p className="text-sm text-foreground-muted">Yükleniyor...</p>}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
