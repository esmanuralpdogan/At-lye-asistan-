import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Yetkisiz Erişim",
  description: "Bu sayfaya erişim yetkiniz bulunmuyor.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForbiddenPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-10 sm:px-6 sm:py-16">
      <main className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-status-danger/35 bg-status-danger/10 text-status-danger">
          <ShieldX aria-hidden="true" className="size-7" />
        </div>

        <div className="mt-4 flex justify-center">
          <Badge variant="danger">
            <span>403</span>
            <span aria-hidden="true">•</span>
            <span>Yetkisiz Erişim</span>
          </Badge>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Bu Sayfaya Erişim Yetkiniz Yok
        </h1>

        <p className="mx-auto mt-3 max-w-md text-base leading-7 text-foreground-muted">
          Bu alan yalnızca yetkili roller için erişilebilirdir. Bu sayfayı görüntülemeniz
          gerektiğini düşünüyorsanız işletme yöneticinizden rol yetkinizi güncellemesini
          isteyebilirsiniz.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild size="lg">
            <Link href="/panel">Panele Dön</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">Ana Sayfaya Git</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
