import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Yeni Parola Belirle",
  description: "Hesabınız için yeni ve güvenli bir parola belirleyin.",
  robots: { index: false, follow: false },
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string; error?: string }>;
};

async function ResetPasswordContent({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const tokenInvalid = Boolean(params.error) || !params.token;

  return <ResetPasswordForm token={params.token} tokenInvalid={tokenInvalid} />;
}

export default function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  return (
    <AuthShell
      title="Yeni parola belirleyin"
      description="Hesabınızın güvenliği için en az 8 karakterli, harf ve rakam içeren yeni bir parola seçin."
      footer={
        <p>
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş sayfasına dönün
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-foreground-muted">Yükleniyor...</p>}>
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
