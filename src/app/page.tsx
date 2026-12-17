import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-12">
      <main className="w-full max-w-xl rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-primary">Atölye Asistanı</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Yapay Zekâ Destekli Bakım ve Arıza Takip Platformu
        </h1>
        <p className="mt-4 text-base leading-7 text-foreground-muted">
          Küçük ve orta ölçekli atölyeler için hızlı arıza bildirimi, bakım geçmişi ve duruş takibi.
          Devam etmek için giriş yapın veya işletmeniz için yeni bir hesap oluşturun.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/giris"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Giriş Yap
          </Link>
          <Link
            href="/kayit"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg border border-border bg-surface px-5 py-3 text-base font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            İşletme Hesabı Oluştur
          </Link>
        </div>
      </main>
    </div>
  );
}
