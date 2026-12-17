export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-12">
      <main className="w-full max-w-xl rounded-xl border border-border bg-surface p-6 sm:p-8">
        <p className="text-sm font-medium text-primary">Atölye Asistanı</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Yapay Zekâ Destekli Bakım ve Arıza Takip Platformu
        </h1>
        <p className="mt-4 text-base leading-7 text-foreground-muted">
          Proje iskeleti ve geliştirme ortamı hazırlandı. Sonraki fazlarda veritabanı, kimlik
          doğrulama ve atölye modülleri eklenecektir.
        </p>
      </main>
    </div>
  );
}
