import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-10 sm:px-6 sm:py-16">
      <main className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-status-danger/35 bg-status-danger/10 text-status-danger">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-7 w-7"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 3 4.5 6v5.5c0 4.6 3.2 8.7 7.5 10 4.3-1.3 7.5-5.4 7.5-10V6L12 3Z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 9.5 5 5m0-5-5 5" />
          </svg>
        </div>

        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-status-danger/35 bg-status-danger/10 px-3 py-1 text-xs font-semibold text-status-danger">
          <span>403</span>
          <span aria-hidden="true">•</span>
          <span>Yetkisiz Erişim</span>
        </p>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Bu Sayfaya Erişim Yetkiniz Yok
        </h1>

        <p className="mx-auto mt-3 max-w-md text-base leading-7 text-foreground-muted">
          Bu alan yalnızca yetkili roller için erişilebilirdir. Bu sayfayı görüntülemeniz
          gerektiğini düşünüyorsanız işletme yöneticinizden rol yetkinizi güncellemesini
          isteyebilirsiniz.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/panel"
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Panele Dön
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border bg-surface px-5 py-3 text-base font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            Ana Sayfaya Git
          </Link>
        </div>
      </main>
    </div>
  );
}
