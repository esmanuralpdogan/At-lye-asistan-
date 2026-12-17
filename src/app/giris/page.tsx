import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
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
  const safeNext = sanitizeRedirectPath(params.next);

  if (session) {
    redirect(safeNext);
  }

  return (
    <LoginForm
      nextPath={params.next ? safeNext : undefined}
      resetSuccess={params.reset === "success"}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthShell
      title="Hesabınıza giriş yapın"
      description="Makine arızalarını ve bakım süreçlerini takip etmek için e-posta adresiniz ve parolanızla devam edin."
      footer={
        <p>
          Henüz işletme hesabınız yok mu?{" "}
          <Link href="/kayit" className="font-semibold text-primary hover:underline">
            Kayıt olun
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
