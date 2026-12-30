import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UserRole } from "@/generated/prisma/enums";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { resolveRegisterQueryState } from "@/lib/validation/auth";
import { getServerSession } from "@/server/session";

export const metadata: Metadata = {
  title: "Hesap Oluştur",
  description:
    "İşletme yöneticisi veya teknisyen hesabı oluşturarak Atölye Asistanı'nı hemen kullanmaya başlayın.",
};

type RegisterPageProps = {
  searchParams: Promise<{ rol?: string; mod?: string }>;
};

async function RegisterContent({ searchParams }: RegisterPageProps) {
  const session = await getServerSession();
  if (session) {
    redirect(session.user.role === UserRole.TECHNICIAN ? "/panel/islerim" : "/panel");
  }

  const params = await searchParams;
  const { initialTab, initialTechMode } = resolveRegisterQueryState(params);

  return <RegisterForm initialTab={initialTab} initialTechMode={initialTechMode} />;
}

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <AuthShell
      title="Hesap oluşturun"
      description="İşletme yöneticisi veya teknisyen hesabı açarak makine arızalarını ve bakım süreçlerini takip etmeye başlayın."
      footer={
        <p>
          Zaten hesabınız var mı?{" "}
          <Link
            href="/giris"
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          >
            Giriş yapın
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-foreground-muted">Yükleniyor...</p>}>
        <RegisterContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
