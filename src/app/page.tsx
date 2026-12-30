import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Palette, ShieldCheck, Wrench } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Atölye Asistanı — Bakım ve Arıza Takip Platformu",
  description:
    "Küçük ve orta ölçekli atölyeler için QR kodlu hızlı arıza bildirimi, bakım geçmişi, duruş maliyeti ve yapay zekâ destekli ön analiz platformu.",
};

const showDesignSystemLink = process.env.NODE_ENV !== "production";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-12">
      <a
        href="#ana-icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Ana içeriğe geç
      </a>

      <main id="ana-icerik" tabIndex={-1} className="w-full max-w-xl outline-none">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Wrench aria-hidden="true" className="size-5" />
                </span>
                <span className="text-sm font-semibold text-primary">Atölye Asistanı</span>
              </div>
              <ThemeToggle variant="compact" />
            </div>
            <h1 className="mt-3 font-heading text-2xl leading-snug font-semibold tracking-tight text-card-foreground sm:text-3xl">
              Yapay Zekâ Destekli Bakım ve Arıza Takip Platformu
            </h1>
            <CardDescription className="text-base leading-7">
              Küçük ve orta ölçekli atölyeler için QR kodlu hızlı arıza bildirimi, bakım geçmişi ve
              duruş takibi. Devam etmek için giriş yapın veya işletme ya da teknisyen hesabı
              oluşturun.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <Button asChild size="lg" className="w-full">
              <Link href="/giris">Giriş Yap</Link>
            </Button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link href="/kayit?rol=teknisyen">
                  <Wrench aria-hidden="true" className="size-4" />
                  <span>Teknisyen Hesabı Oluştur</span>
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link href="/kayit">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                  <span>İşletme Hesabı Oluştur</span>
                </Link>
              </Button>
            </div>

            <div className="pt-1 text-center">
              <Link
                href="/kayit?rol=teknisyen&mod=davet"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary hover:underline"
              >
                <KeyRound aria-hidden="true" className="size-4 shrink-0" />
                <span>Davet bağlantınız mı var? Mevcut atölyeye katılın</span>
              </Link>
            </div>
          </CardContent>

          {showDesignSystemLink ? (
            <CardFooter className="justify-between">
              <span className="text-xs text-muted-foreground">
                Açık/koyu tema ve bileşen kütüphanesi
              </span>
              <Button asChild variant="ghost" size="sm">
                <Link href="/tasarim-sistemi">
                  <Palette aria-hidden="true" className="size-4" />
                  <span>Tasarım Sistemi</span>
                </Link>
              </Button>
            </CardFooter>
          ) : null}
        </Card>
      </main>
    </div>
  );
}
