import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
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
        <p>
          Hesabınız yok mu?{" "}
          <Link href="/kayit" className="font-semibold text-primary hover:underline">
            İşletme
          </Link>{" "}
          veya{" "}
          <Link
            href="/kayit?rol=teknisyen"
            className="font-semibold text-primary hover:underline"
          >
            teknisyen hesabı oluşturun
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-foreground-muted">Yükleniyor...</p>}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
