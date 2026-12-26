"use client";

import Link from "next/link";
import "./globals.css";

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

export default function GlobalErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest = extractErrorDigest(error);

  return (
    <html lang="tr" className="h-full antialiased">
      <head>
        <title>Sunucu Hatası | Atölye Asistanı</title>
        <meta name="robots" content="noindex" />
      </head>
      <body className="flex min-h-full flex-col items-center justify-center bg-surface-muted px-4 py-10 text-foreground sm:px-6 sm:py-16">
        <main
          role="alert"
          className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8"
        >
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-status-danger/35 bg-status-danger/10 text-status-danger">
            <svg
              aria-hidden="true"
              className="size-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              <line x1="12" x2="12" y1="9" y2="13" />
              <line x1="12" x2="12.01" y1="17" y2="17" />
            </svg>
          </div>

          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-status-danger/35 bg-status-danger/10 px-3 py-1 text-xs font-semibold text-status-danger">
            <span>500</span>
            <span aria-hidden="true">•</span>
            <span>Sunucu Hatası</span>
          </p>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            Uygulama Geçici Olarak Yanıt Veremedi
          </h1>

          <p className="mx-auto mt-3 max-w-md text-base leading-7 text-foreground-muted">
            Beklenmeyen bir teknik aksaklık oluştu. Kayıtlı atölye verileriniz güvendedir. Sayfayı
            yeniden yüklemeyi deneyebilir veya ana sayfaya dönebilirsiniz.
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
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-lg bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Tekrar Dene
            </button>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border bg-surface px-6 text-base font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Ana Sayfaya Git
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
