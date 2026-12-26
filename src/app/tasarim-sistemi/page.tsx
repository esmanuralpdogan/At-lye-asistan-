import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogIn } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

export function generateMetadata(): Metadata {
  if (process.env.NODE_ENV === "production") {
    return {
      title: "Sayfa Bulunamadı",
      description: "Aradığınız sayfa Atölye Asistanı platformunda bulunamadı.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: "Tasarım Sistemi",
    description:
      "Atölye Asistanı ortak bileşenleri, aciliyet ve durum rozetleri, açık/koyu tema ve duyarlı yerleşim önizlemesi.",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return (
    <AppShell
      organizationName="Örnek Metal İşleme Atölyesi"
      organizationSector="CNC ve Talaşlı İmalat"
      user={{
        fullName: "Örnek Yönetici",
        email: "ornek@atolye.local",
        role: UserRole.ADMIN,
      }}
      headerAction={
        <Button asChild variant="outline" size="icon" aria-label="Giriş sayfasına git">
          <Link href="/giris">
            <LogIn aria-hidden="true" className="size-4" />
          </Link>
        </Button>
      }
      sidebarFooterAction={
        <Button asChild variant="outline" className="w-full">
          <Link href="/giris">
            <LogIn aria-hidden="true" className="size-4" />
            <span>Giriş Sayfası</span>
          </Link>
        </Button>
      }
    >
      <DesignSystemShowcase />
    </AppShell>
  );
}
