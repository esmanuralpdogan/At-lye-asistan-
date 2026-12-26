"use client";

import Link from "next/link";
import { RotateCcw, ServerCrash } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function extractErrorDigest(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
  ) {
    const digest = (error as { digest: string }).digest.trim();
    if (digest.length > 0 && digest.length <= 64) {
      return digest;
    }
  }
  return null;
}

export default function RootErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest = extractErrorDigest(error);

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-10 sm:px-6 sm:py-16">
      <main
        role="alert"
        className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-status-danger/35 bg-status-danger/10 text-status-danger">
          <ServerCrash aria-hidden="true" className="size-7" />
        </div>

        <div className="mt-4 flex justify-center">
          <Badge variant="danger">
            <span>500</span>
            <span aria-hidden="true">•</span>
            <span>Sunucu Hatası</span>
          </Badge>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Beklenmeyen Bir Hata Oluştu
        </h1>

        <p className="mx-auto mt-3 max-w-md text-base leading-7 text-foreground-muted">
          İşleminiz sırasında geçici bir sorun yaşandı; kayıtlı verileriniz güvendedir. Lütfen
          önce işlemi tekrar deneyin. Sorun sürerse panele dönün veya işletme yöneticinize haber
          verin.
        </p>

        {digest ? (
          <p className="mt-4 text-xs text-foreground-muted">
            Hata referans kodu:{" "}
            <code className="rounded bg-surface-muted px-2 py-0.5 font-mono text-foreground">
              {digest}
            </code>
          </p>
        ) : null}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button type="button" size="lg" onClick={() => retry()}>
            <RotateCcw aria-hidden="true" className="size-4" />
            <span>Tekrar Dene</span>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/panel">Panele Dön</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
