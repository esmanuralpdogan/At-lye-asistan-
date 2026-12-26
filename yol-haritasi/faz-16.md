# Faz 16: Production hazırlığı

**Amaç:** Sistemi sunucuya yüklenmeye hazır hale getirmek (Aşama E).
**Ön koşul:** faz-15.md tamamlanmış olmalı
**Sonraki faz:** faz-17.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-16.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] `.env.example` tüm değişkenleri açıklamalarıyla içersin
- [x] Ortam değişkenlerini uygulama açılışında Zod ile doğrula
- [x] `npm run lint`, `npx tsc --noEmit` ve `npm run build` hatasız çalışsın
- [x] Temiz bir veritabanında `prisma migrate deploy` dene
- [x] Özel 404 ve 500 sayfaları
- [x] Üretim için log düzeni (hassas veri loglanmaz)
- [x] Yedekleme planı: `pg_dump` ile günlük yedek betiği
- [x] `npm start` ile production modunda yerelde tam deneme

## Dört ilke kontrolü
- [x] **Güvenlik:** Üretimde hata ayrıntısı kullanıcıya gösterilmez; gizli anahtarlar yalnızca ortam değişkeninde durur; geliştirme araçları kapalıdır.
- [x] **Performans ve hız:** Production build boyutu ve ilk yükleme süresi ölçülür.
- [x] **Kullanıcı deneyimi (UX):** Hata sayfaları kullanıcıya ne yapacağını söyler.
- [x] **Front-end tasarım kalitesi:** Favicon, sayfa başlıkları ve açıklama etiketleri tamamlanır.

## Bitiş kriteri
Production build hatasız, temiz veritabanında migration sorunsuz.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `chore: production hazirligi`
