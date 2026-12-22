import Link from "next/link";
import { Palette, Wrench } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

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
            <CardTitle className="mt-3 text-2xl sm:text-3xl">
              Yapay Zekâ Destekli Bakım ve Arıza Takip Platformu
            </CardTitle>
            <CardDescription className="text-base leading-7">
              Küçük ve orta ölçekli atölyeler için hızlı arıza bildirimi, bakım geçmişi ve duruş
              takibi. Devam etmek için giriş yapın veya işletmeniz için yeni bir hesap oluşturun.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="flex-1">
              <Link href="/giris">Giriş Yap</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="flex-1">
              <Link href="/kayit">İşletme Hesabı Oluştur</Link>
            </Button>
          </CardContent>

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
        </Card>
      </main>
    </div>
  );
}
