import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getServerSession } from "@/server/session";

export const metadata: Metadata = {
  title: "İşletme Kaydı",
  description: "İşletmeniz ve yönetici hesabınız için yeni bir Atölye Asistanı hesabı oluşturun.",
};

async function RegisterContent() {
  const session = await getServerSession();
  if (session) {
    redirect("/panel");
  }
  return <RegisterForm />;
}

export default function RegisterPage() {
  return (
    <AuthShell
      title="İşletme hesabı oluşturun"
      description="İşletmenizi kaydedin ve ilk yönetici hesabınızla hemen kullanmaya başlayın."
      footer={
        <p>
          Zaten hesabınız var mı?{" "}
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş yapın
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-foreground-muted">Yükleniyor...</p>}>
        <RegisterContent />
      </Suspense>
    </AuthShell>
  );
}
