import type { Metadata } from "next";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Tasarım Sistemi",
  description:
    "Atölye Asistanı ortak bileşenleri, aciliyet ve durum rozetleri, açık/koyu tema ve duyarlı yerleşim önizlemesi.",
};

export default function DesignSystemPage() {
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
