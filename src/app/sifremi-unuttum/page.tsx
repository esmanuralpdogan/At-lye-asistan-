import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Şifremi Unuttum",
  description: "Parolanızı sıfırlamak için e-posta adresinizi girin.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Parolanızı mı unuttunuz?"
      description="Kayıtlı e-posta adresinizi girin. Hesabınız bulunuyorsa parola sıfırlama bağlantısı gönderilecektir."
      footer={
        <p>
          Parolanızı hatırladınız mı?{" "}
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş sayfasına dönün
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
